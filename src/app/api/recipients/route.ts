import { NextRequest, NextResponse } from "next/server";
import { db, ensureDatabaseReady } from "@/lib/db";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";
export async function GET() {
  try {
    await ensureDatabaseReady();
    const [rows] = await db.query<RowDataPacket[]>(`
      SELECT id, full_name, phone, department_or_team, note, created_at
      FROM recipients
      WHERE is_deleted = 0
      ORDER BY id DESC
    `);
    return NextResponse.json({ recipients: rows });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Lỗi tải danh sách người được cấp";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseReady();
    const body = await req.json();
    const fullName = String(body.full_name || "").trim();
    const phone = String(body.phone || "").trim();
    const departmentOrTeam = String(body.department_or_team || "").trim();
    const note = String(body.note || "").trim();
    if (!fullName) {
      return NextResponse.json({ error: "Vui lòng nhập tên người được cấp." }, { status: 400 });
    }
    const [res] = await db.query<ResultSetHeader>(
      `INSERT INTO recipients (full_name, phone, department_or_team, note) VALUES (?, ?, ?, ?)`,
      [fullName, phone || null, departmentOrTeam || null, note || null]
    );
    return NextResponse.json(
      {
        id: Number(res.insertId),
        recipient: {
          id: Number(res.insertId),
          full_name: fullName,
          phone: phone || null,
          department_or_team: departmentOrTeam || null,
          note: note || null,
        },
        message: "Đã thêm người được cấp.",
      },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Lỗi thêm người được cấp";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}