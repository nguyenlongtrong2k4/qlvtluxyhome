import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import type { RowDataPacket } from "mysql2";

export async function GET() {
  const me = await getCurrentUser();
  if (!me || me.role !== "admin") {
    return NextResponse.json({ error: "Không có quyền truy cập" }, { status: 403 });
  }

  const conn = await db.getConnection();
  try {
    const [pendingUsers] = await conn.execute<RowDataPacket[]>(
      `SELECT id, full_name, email, role, status, created_at
       FROM users
       WHERE status = 'PENDING'
       ORDER BY created_at DESC`
    );

    const [notifications] = await conn.execute<RowDataPacket[]>(
      `SELECT id, type, title, message, target_user_id, is_read, created_at
       FROM admin_notifications
       ORDER BY created_at DESC
       LIMIT 30`
    );

    return NextResponse.json({ pending_users: pendingUsers, notifications });
  } finally {
    conn.release();
  }
}
