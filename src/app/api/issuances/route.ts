import { NextRequest, NextResponse } from "next/server";
import { db, ensureDatabaseReady } from "@/lib/db";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";
interface IssuancePayloadItem {
  material_id: number;
  quantity: number;
}
export async function GET() {
  try {
    await ensureDatabaseReady();
    const [rows] = await db.query<RowDataPacket[]>(`
      SELECT
        i.id,
        i.code,
        i.recipient_id,
        r.full_name AS recipient_name,
        r.department_or_team,
        r.phone AS recipient_phone,
        i.purpose,
        i.work_location,
        i.issue_type,
        i.issued_by,
        u.full_name AS issued_by_name,
        i.issued_at
      FROM issuances i
      LEFT JOIN recipients r ON r.id = i.recipient_id
      LEFT JOIN users u ON u.id = i.issued_by
      ORDER BY i.issued_at DESC, i.id DESC
      LIMIT 100
    `);
    if (!rows.length) {
      return NextResponse.json({ issuances: [] });
    }
    const issuanceIds = rows.map((r) => Number(r.id));
    const [itemRows] = await db.query<RowDataPacket[]>(
      `
      SELECT
        ii.id,
        ii.issuance_id,
        ii.material_id,
        m.code AS material_code,
        m.name AS material_name,
        m.unit,
        ii.quantity,
        ii.unit_price
      FROM issuance_items ii
      JOIN materials m ON m.id = ii.material_id
      WHERE ii.issuance_id IN (?)
      ORDER BY ii.id ASC
      `,
      [issuanceIds]
    );
    const itemsMap = new Map<number, RowDataPacket[]>();
    for (const item of itemRows) {
      const key = Number(item.issuance_id);
      const list = itemsMap.get(key) ?? [];
      list.push(item);
      itemsMap.set(key, list);
    }
    const data = rows.map((row) => ({
      ...row,
      items: itemsMap.get(Number(row.id)) ?? [],
    }));
    return NextResponse.json({ issuances: data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Lỗi tải lịch sử cấp vật tư";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
export async function POST(req: NextRequest) {
  await ensureDatabaseReady();
  const conn = await db.getConnection();
  try {
    const body = await req.json();
    let recipientId = Number(body.recipient_id || 0);
    const recipientName = String(body.recipient_name || "").trim();
    const teamName = String(body.department_or_team || "").trim();
    const purpose = String(body.purpose || "").trim();
    const workLocation = String(body.work_location || "").trim();
    const issueType = body.issue_type === "LOAN" ? "LOAN" : "CONSUMABLE";
    const issuedBy = Number(body.issued_by || 1);
    const issuedDateRaw = String(body.issued_date || "").trim();
    const items = Array.isArray(body.items) ? (body.items as IssuancePayloadItem[]) : [];
    if (!items.length) {
      return NextResponse.json({ error: "Vui lòng chọn ít nhất một vật tư để cấp." }, { status: 400 });
    }
    const validItems = items
      .map((it) => ({
        material_id: Number(it.material_id),
        quantity: Number(it.quantity),
      }))
      .filter(
        (it) =>
          Number.isFinite(it.material_id) &&
          it.material_id > 0 &&
          Number.isFinite(it.quantity) &&
          it.quantity > 0
      );
    if (!validItems.length) {
      return NextResponse.json({ error: "Số lượng vật tư lấy phải lớn hơn 0." }, { status: 400 });
    }
    let issuedAtDate = new Date();
    if (issuedDateRaw) {
      const parsed = new Date(
        issuedDateRaw.length === 10
          ? `${issuedDateRaw}T${new Date().toTimeString().slice(0, 8)}`
          : issuedDateRaw
      );
      if (!Number.isNaN(parsed.getTime())) {
        issuedAtDate = parsed;
      }
    }
    await conn.beginTransaction();
    if (!recipientId) {
      if (!recipientName) {
        await conn.rollback();
        return NextResponse.json({ error: "Vui lòng chọn hoặc nhập tên tổ đội/người nhận." }, { status: 400 });
      }
      const [existingRec] = await conn.query<RowDataPacket[]>(
        `SELECT id FROM recipients WHERE full_name = ? AND is_deleted = 0 LIMIT 1`,
        [recipientName]
      );
      if (existingRec.length) {
        recipientId = Number(existingRec[0].id);
      } else {
        const [recInsert] = await conn.query<ResultSetHeader>(
          `INSERT INTO recipients (full_name, department_or_team, note) VALUES (?, ?, ?)`,
          [recipientName, teamName || recipientName, purpose || null]
        );
        recipientId = Number(recInsert.insertId);
      }
    }
    const materialIds = validItems.map((i) => i.material_id);
    const [dbMaterials] = await conn.query<RowDataPacket[]>(
      `
      SELECT id, code, name, unit, stock_quantity, unit_price
      FROM materials
      WHERE id IN (?) AND is_deleted = 0
      FOR UPDATE
      `,
      [materialIds]
    );
    const materialMap = new Map<number, RowDataPacket>();
    for (const m of dbMaterials) {
      materialMap.set(Number(m.id), m);
    }
    const mergedQuantities = new Map<number, number>();
    for (const item of validItems) {
      mergedQuantities.set(item.material_id, (mergedQuantities.get(item.material_id) ?? 0) + item.quantity);
    }
    for (const [matId, qty] of mergedQuantities.entries()) {
      const mat = materialMap.get(matId);
      if (!mat) {
        await conn.rollback();
        return NextResponse.json({ error: `Không tìm thấy vật tư ID ${matId}.` }, { status: 404 });
      }
      const currentStock = Number(mat.stock_quantity);
      if (currentStock < qty) {
        await conn.rollback();
        return NextResponse.json(
          {
            error: `Vật tư "${mat.name}" chỉ còn ${currentStock} ${mat.unit}, không đủ để cấp ${qty} ${mat.unit}.`,
          },
          { status: 400 }
        );
      }
    }
    const code = `PX-${Date.now().toString().slice(-8)}`;
    const [issuanceRes] = await conn.query<ResultSetHeader>(
      `
      INSERT INTO issuances (code, recipient_id, purpose, work_location, issue_type, issued_by, issued_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      `,
      [code, recipientId, purpose || null, workLocation || null, issueType, issuedBy, issuedAtDate]
    );
    const issuanceId = Number(issuanceRes.insertId);
    const deductedSummary: Array<Record<string, unknown>> = [];
    for (const [matId, qty] of mergedQuantities.entries()) {
      const mat = materialMap.get(matId)!;
      const beforeStock = Number(mat.stock_quantity);
      const afterStock = Number((beforeStock - qty).toFixed(3));
      const unitPrice = Number(mat.unit_price || 0);
      await conn.query(
        `INSERT INTO issuance_items (issuance_id, material_id, quantity, unit_price) VALUES (?, ?, ?, ?)`,
        [issuanceId, matId, qty, unitPrice]
      );
      await conn.query(`UPDATE materials SET stock_quantity = ? WHERE id = ?`, [afterStock, matId]);
      deductedSummary.push({
        material_id: matId,
        code: mat.code,
        name: mat.name,
        unit: mat.unit,
        taken_quantity: qty,
        before_stock: beforeStock,
        after_stock: afterStock,
      });
    }
    await conn.query(
      `
      INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, new_data)
      VALUES (?, 'ISSUE_MATERIAL', 'issuance', ?, ?)
      `,
      [
        issuedBy,
        String(issuanceId),
        JSON.stringify({
          code,
          recipient_id: recipientId,
          recipient_name: recipientName || undefined,
          purpose,
          work_location: workLocation,
          issued_at: issuedAtDate.toISOString(),
          items: deductedSummary,
        }),
      ]
    );
    await conn.commit();
    return NextResponse.json(
      {
        id: issuanceId,
        code,
        message: "Đã cấp vật tư, trừ tồn kho tổng và lưu lịch sử thành công.",
      },
      { status: 201 }
    );
  } catch (error) {
    await conn.rollback();
    const message = error instanceof Error ? error.message : "Lỗi khi cấp vật tư";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    conn.release();
  }
}