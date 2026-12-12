import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { sendAccountApprovedEmail } from "@/lib/mailer";
import type { RowDataPacket } from "mysql2";

const ALLOWED_ROLES = new Set(["admin", "giamdoc", "chihuy", "thukho", "ketoan"]);

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const me = await getCurrentUser();
  if (!me || me.role !== "admin") {
    return NextResponse.json({ error: "Chỉ Admin tổng mới có quyền duyệt" }, { status: 403 });
  }

  const { id } = await context.params;
  const targetUserId = Number(id);
  const body = await req.json();
  const decision: "APPROVE" | "REJECT" = body.decision === "REJECT" ? "REJECT" : "APPROVE";
  const assignedRole =
    body.role && ALLOWED_ROLES.has(String(body.role)) ? String(body.role) : "thukho";

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.execute<RowDataPacket[]>(
      `SELECT id, full_name, email, password_hash, role, status, is_active
       FROM users
       WHERE id = ?
       FOR UPDATE`,
      [targetUserId]
    );

    if (rows.length === 0) {
      await conn.rollback();
      return NextResponse.json({ error: "Không tìm thấy tài khoản" }, { status: 404 });
    }

    const oldData = rows[0];
    const nextStatus = decision === "APPROVE" ? "APPROVED" : "REJECTED";
    const nextActive = decision === "APPROVE" ? 1 : 0;

    let issuedPlainPassword: string | undefined;
    let nextPasswordHash = String(oldData.password_hash);

    if (decision === "APPROVE") {
      const randomDigits = crypto.randomInt(100000, 999999);
      issuedPlainPassword = `VT@${randomDigits}`;
      nextPasswordHash = await bcrypt.hash(issuedPlainPassword, 10);
    }

    await conn.execute(
      `UPDATE users
       SET status = ?, is_active = ?, role = ?, password_hash = ?, approved_by = ?, approved_at = NOW()
       WHERE id = ?`,
      [nextStatus, nextActive, assignedRole, nextPasswordHash, me.uid, targetUserId]
    );

    await conn.execute(
      `UPDATE admin_notifications SET is_read = 1 WHERE target_user_id = ?`,
      [targetUserId]
    );

    await writeAuditLog(conn, {
      actorId: me.uid,
      action: "UPDATE",
      entityType: "users",
      entityId: targetUserId,
      oldData: { status: oldData.status, role: oldData.role },
      newData: { status: nextStatus, role: assignedRole },
    });

    await conn.commit();

    let emailSent = true;
    if (decision === "APPROVE") {
      try {
        await sendAccountApprovedEmail({
          to: String(oldData.email),
          fullName: String(oldData.full_name),
          role: assignedRole,
          plainPassword: issuedPlainPassword,
        });
      } catch {
        emailSent = false;
      }
    }

    return NextResponse.json({
      message:
        decision === "APPROVE"
          ? emailSent
            ? `Đã duyệt & gửi mật khẩu (${issuedPlainPassword}) về email công ty`
            : `Đã duyệt (mật khẩu tạm: ${issuedPlainPassword} - chưa gửi được email)`
          : "Đã từ chối tài khoản",
    });
  } catch {
    await conn.rollback();
    return NextResponse.json({ error: "Lỗi xử lý duyệt tài khoản" }, { status: 500 });
  } finally {
    conn.release();
  }
}
