import { NextRequest, NextResponse } from "next/server";
import { db, ensureDatabaseReady } from "@/lib/db";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";
export async function GET() {
  try {
    await ensureDatabaseReady();
    const [teams] = await db.query<RowDataPacket[]>(`
      SELECT id, full_name, phone, department_or_team, note, created_at
      FROM recipients
      WHERE is_deleted = 0
      ORDER BY id DESC
    `);
    if (!teams.length) {
      return NextResponse.json({ teams: [] });
    }
    const teamIds = teams.map((t) => Number(t.id));
    const [assignedRows] = await db.query<RowDataPacket[]>(
      `
      SELECT
        tam.id,
        tam.recipient_id,
        tam.material_id,
        m.code AS material_code,
        m.name AS material_name,
        m.unit,
        m.stock_quantity
      FROM team_assigned_materials tam
      JOIN materials m ON m.id = tam.material_id
      WHERE tam.recipient_id IN (?) AND m.is_deleted = 0
      ORDER BY m.name ASC
      `,
      [teamIds]
    );
    const map = new Map<number, RowDataPacket[]>();
    for (const row of assignedRows) {
      const k = Number(row.recipient_id);
      const list = map.get(k) ?? [];
      list.push(row);
      map.set(k, list);
    }
    const data = teams.map((t) => ({
      ...t,
      assigned_materials: map.get(Number(t.id)) ?? [],
    }));
    return NextResponse.json({ teams: data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Lỗi tải danh sách tổ đội";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
export async function POST(req: NextRequest) {
  await ensureDatabaseReady();
  const conn = await db.getConnection();
  try {
    const body = await req.json();
    const teamName = String(body.team_name || "").trim();
    const packageName = String(body.package_name || "").trim();
    const defaultLocation = String(body.default_location || "").trim();
    const phone = String(body.phone || "").trim();
    const materialIds = Array.isArray(body.material_ids)
      ? body.material_ids.map((id: unknown) => Number(id)).filter((id: number) => Number.isFinite(id) && id > 0)
      : [];
    if (!teamName) {
      return NextResponse.json({ error: "Vui lòng nhập tên tổ đội thi công." }, { status: 400 });
    }
    await conn.beginTransaction();
    const [res] = await conn.query<ResultSetHeader>(
      `INSERT INTO recipients (full_name, phone, department_or_team, note) VALUES (?, ?, ?, ?)`,
      [teamName, phone || null, packageName || null, defaultLocation || null]
    );
    const recipientId = Number(res.insertId);
    for (const matId of Array.from(new Set(materialIds))) {
      await conn.query(
        `INSERT IGNORE INTO team_assigned_materials (recipient_id, material_id) VALUES (?, ?)`,
        [recipientId, matId]
      );
    }
    await conn.commit();
    return NextResponse.json({ id: recipientId, message: "Đã tạo tổ đội và gán vật tư thành công." }, { status: 201 });
  } catch (error) {
    await conn.rollback();
    const message = error instanceof Error ? error.message : "Lỗi tạo tổ đội";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    conn.release();
  }
}
export async function PUT(req: NextRequest) {
  await ensureDatabaseReady();
  const conn = await db.getConnection();
  try {
    const body = await req.json();
    const recipientId = Number(body.recipient_id || 0);
    const materialIds = Array.isArray(body.material_ids)
      ? body.material_ids.map((id: unknown) => Number(id)).filter((id: number) => Number.isFinite(id) && id > 0)
      : [];
    if (!recipientId) {
      return NextResponse.json({ error: "Thiếu thông tin tổ đội." }, { status: 400 });
    }
    await conn.beginTransaction();
    await conn.query(`DELETE FROM team_assigned_materials WHERE recipient_id = ?`, [recipientId]);
    for (const matId of Array.from(new Set(materialIds))) {
      await conn.query(
        `INSERT INTO team_assigned_materials (recipient_id, material_id) VALUES (?, ?)`,
        [recipientId, matId]
      );
    }
    await conn.commit();
    return NextResponse.json({ message: "Đã cập nhật danh mục vật tư dùng cho tổ đội." });
  } catch (error) {
    await conn.rollback();
    const message = error instanceof Error ? error.message : "Lỗi cập nhật vật tư tổ đội";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    conn.release();
  }
}