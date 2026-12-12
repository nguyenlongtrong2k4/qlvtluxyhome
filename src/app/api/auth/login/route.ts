import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db, ensureDatabaseReady } from "@/lib/db";
import { signSession } from "@/lib/auth";
import type { RowDataPacket } from "mysql2";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");

  if (!email || !password) {
    return NextResponse.json({ error: "Vui lòng nhập email và mật khẩu" }, { status: 400 });
  }

  try {
    await ensureDatabaseReady();
  } catch (e: unknown) {
    return NextResponse.json(
      { error: `Không kết nối được MySQL (${(e as Error).message}). Hãy kiểm tra dịch vụ MySQL và file .env.` },
      { status: 500 }
    );
  }

  const conn = await db.getConnection();
  try {
    const adminEmail = (process.env.ADMIN_DEFAULT_EMAIL || "admin@congty.vn").toLowerCase();
    const adminPass = process.env.ADMIN_DEFAULT_PASSWORD || "Admin@123456";

    if (email === adminEmail) {
      const [admins] = await conn.execute<RowDataPacket[]>(
        `SELECT id FROM users WHERE email = ?`,
        [adminEmail]
      );
      if (admins.length === 0) {
        const hash = await bcrypt.hash(adminPass, 10);
        await conn.execute(
          `INSERT INTO users (full_name, email, password_hash, role, status, is_active)
           VALUES ('Admin Tổng', ?, ?, 'admin', 'APPROVED', 1)`,
          [adminEmail, hash]
        );
      }
    }

    const [rows] = await conn.execute<RowDataPacket[]>(
      `SELECT id, full_name, email, password_hash, role, status, is_active
       FROM users
       WHERE email = ?`,
      [email]
    );

    if (rows.length === 0) {
      return NextResponse.json({ error: "Sai email hoặc mật khẩu" }, { status: 401 });
    }

    const user = rows[0];
    const matched = await bcrypt.compare(password, String(user.password_hash));
    if (!matched) {
      return NextResponse.json({ error: "Sai email hoặc mật khẩu" }, { status: 401 });
    }

    if (user.status === "PENDING") {
      return NextResponse.json(
        { error: "Tài khoản đang chờ Admin tổng duyệt, vui lòng đợi email xác nhận" },
        { status: 403 }
      );
    }

    if (user.status === "REJECTED" || Number(user.is_active) === 0) {
      return NextResponse.json(
        { error: "Tài khoản đã bị từ chối hoặc tạm khóa" },
        { status: 403 }
      );
    }

    const sessionUser = {
      uid: Number(user.id),
      full_name: String(user.full_name),
      email: String(user.email),
      role: String(user.role),
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    };

    const token = signSession(sessionUser);
    const res = NextResponse.json({ user: sessionUser });

    res.cookies.set("mm_session", token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } finally {
    conn.release();
  }
}
