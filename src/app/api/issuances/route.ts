import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

export async function GET(req: NextRequest) {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const recipientSearch = req.nextUrl.searchParams.get("recipient")?.trim() || "";
  const conn = await db.getConnection();
  try {
    let sql = `
      SELECT
        i.id, i.code, i.purpose, i.issue_type, i.issued_at,
        r.id AS recipient_id, r.full_name AS recipient_name, r.phone AS recipient_phone, r.department_or_team,
        u.full_name AS issued_by_name
      FROM issuances i
      JOIN recipients r ON r.id = i.recipient_id
      LEFT JOIN users u ON u.id = i.issued_by
      WHERE 1 = 1
    `;
    const params: string[] = [];
    if (recipientSearch) {
      sql += ` AND (r.full_name LIKE ? OR r.department_or_team LIKE ?)`;
      params.push(`%${recipientSearch}%`, `%${recipientSearch}%`);
    }
    sql += ` ORDER BY i.issued_at DESC, i.id DESC LIMIT 100`;

    const [issuances] = await conn.execute<RowDataPacket[]>(sql, params);
    const [recipients] = await conn.execute<RowDataPacket[]>(
      `SELECT id, full_name, phone, department_or_team FROM recipients WHERE is_deleted = 0 ORDER BY full_name ASC`
    );

    if (issuances.length === 0) {
      return NextResponse.json({ data: [], recipients });
    }

    const ids = issuances.map((x) => Number(x.id));
    const placeholders = ids.map(() => "?").join(",");
    const [items] = await conn.execute<RowDataPacket[]>(
      `SELECT ii.issuance_id, ii.material_id, m.code AS material_code, m.name AS material_name, m.unit, ii.quantity
       FROM issuance_items ii
       JOIN materials m ON m.id = ii.material_id
       WHERE ii.issuance_id IN (${placeholders})`,
      ids
    );

    const grouped = issuances.map((row) => ({
      ...row,
      items: items.filter((it) => Number(it.issuance_id) === Number(row.id)),
    }));

    return NextResponse.json({ data: grouped, recipients });
  } finally {
    conn.release();
  }
}

export async function POST(req: NextRequest) {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const body = await req.json();
  const purpose = body.purpose ? String(body.purpose).trim() : null;
  const issueType: "CONSUMABLE" | "LOAN" = body.issue_type === "LOAN" ? "LOAN" : "CONSUMABLE";
  const materialId = Number(body.material_id);
  const quantity = Number(body.quantity);

  if (!materialId || quantity <= 0) {
    return NextResponse.json({ error: "Chọn vật tư và số lượng xuất lớn hơn 0" }, { status: 400 });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    let recipientId = body.recipient_id ? Number(body.recipient_id) : 0;

    if (!recipientId) {
      const fullName = String(body.recipient_name || "").trim();
      const phone = body.recipient_phone ? String(body.recipient_phone).trim() : null;
      const dept = body.department_or_team ? String(body.department_or_team).trim() : null;

      if (!fullName) {
        await conn.rollback();
        return NextResponse.json({ error: "Nhập tên người nhận vật tư" }, { status: 400 });
      }

      const [recRes] = await conn.execute<ResultSetHeader>(
        `INSERT INTO recipients (full_name, phone, department_or_team) VALUES (?, ?, ?)`,
        [fullName, phone, dept]
      );
      recipientId = recRes.insertId;
    }

    const [matRows] = await conn.execute<RowDataPacket[]>(
      `SELECT id, name, stock_quantity, unit_price FROM materials WHERE id = ? AND is_deleted = 0 FOR UPDATE`,
      [materialId]
    );

    if (matRows.length === 0) {
      await conn.rollback();
      return NextResponse.json({ error: "Vật tư không tồn tại" }, { status: 404 });
    }

    const currentStock = Number(matRows[0].stock_quantity);
    if (currentStock < quantity) {
      await conn.rollback();
      return NextResponse.json(
        { error: `Tồn kho chỉ còn ${currentStock}, không đủ xuất ${quantity}` },
        { status: 409 }
      );
    }

    const nextStock = Number((currentStock - quantity).toFixed(3));
    await conn.execute(`UPDATE materials SET stock_quantity = ? WHERE id = ?`, [
      nextStock,
      materialId,
    ]);

    const code = `PX-${Date.now()}`;
    const [issRes] = await conn.execute<ResultSetHeader>(
      `INSERT INTO issuances (code, recipient_id, purpose, issue_type, issued_by)
       VALUES (?, ?, ?, ?, ?)`,
      [code, recipientId, purpose, issueType, me.uid]
    );

    await conn.execute(
      `INSERT INTO issuance_items (issuance_id, material_id, quantity, unit_price)
       VALUES (?, ?, ?, ?)`,
      [issRes.insertId, materialId, quantity, matRows[0].unit_price]
    );

    await writeAuditLog(conn, {
      actorId: me.uid,
      action: "ISSUE_MATERIAL",
      entityType: "issuances",
      entityId: issRes.insertId,
      newData: {
        code,
        recipient_id: recipientId,
        material: matRows[0].name,
        quantity,
        issue_type: issueType,
        purpose,
      },
    });

    await conn.commit();
    return NextResponse.json({ message: "Đã xuất cấp vật tư thành công", code }, { status: 201 });
  } catch {
    await conn.rollback();
    return NextResponse.json({ error: "Lỗi khi xuất cấp vật tư" }, { status: 500 });
  } finally {
    conn.release();
  }
}
