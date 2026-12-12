import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import type { RowDataPacket } from "mysql2";

export async function GET() {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const conn = await db.getConnection();
  try {
    const [rows] = await conn.execute<RowDataPacket[]>(
      `SELECT al.id, al.action, al.entity_type, al.entity_id, al.old_data, al.new_data, al.created_at,
              u.full_name AS actor_name
       FROM audit_logs al
       LEFT JOIN users u ON u.id = al.actor_id
       ORDER BY al.created_at DESC, al.id DESC
       LIMIT 100`
    );
    return NextResponse.json({ data: rows });
  } finally {
    conn.release();
  }
}
