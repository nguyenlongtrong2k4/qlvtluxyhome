import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db, ensureDatabaseReady } from "@/lib/db";
import { writeAuditLog } from "@/lib/audit";
import { notifySuperAdmins } from "@/lib/mailer";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const fullName = String(body.full_name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");

  if (!fullName || !email || password.length < 6) {
    return NextResponse.json(
      { error: "Nhập đủ họ tên, email công ty và mật khẩu tối thiểu 6 ký tự" },
      { status: 400 }
    );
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
    await conn.beginTransaction();

    const [existing] = await conn.execute<RowDataPacket[]>(
      `SELECT id FROM users WHERE email = ?`,
      [email]
    );
    if (existing.length > 0) {
      await conn.rollback();
      return NextResponse.json({ error: "Email này đã tồn tại trên hệ thống" }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await conn.execute<ResultSetHeader>(
      `INSERT INTO users (full_name, email, password_hash, role, status, is_active)
       VALUES (?, ?, ?, 'thukho', 'PENDING', 0)`,
      [fullName, email, passwordHash]
    );

    const newUserId = result.insertId;

    await notifySuperAdmins(conn, {
      type: "USER_REGISTRATION",
      title: "Yêu cầu duyệt tài khoản mới",
      message: `${fullName} (${email}) vừa đăng ký và đang chờ Admin tổng duyệt.`,
      targetUserId: newUserId,
    });

    await writeAuditLog(conn, {
      actorId: null,
      action: "CREATE",
      entityType: "users",
      entityId: newUserId,
      newData: { id: newUserId, full_name: fullName, email, status: "PENDING" },
    });

    await conn.commit();
    return NextResponse.json(
      { message: "Đăng ký thành công. Tài khoản đang chờ Admin tổng duyệt." },
      { status: 201 }
    );
  } catch {
    await conn.rollback();
    return NextResponse.json({ error: "Lỗi xử lý đăng ký" }, { status: 500 });
  } finally {
    conn.release();
  }
}
