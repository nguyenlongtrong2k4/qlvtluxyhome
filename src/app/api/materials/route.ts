import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import type { ResultSetHeader, RowDataPacket } from "mysql2";

export async function GET(req: NextRequest) {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const conn = await db.getConnection();
  try {
    const sql = q
      ? `SELECT id, code, name, unit, stock_quantity, min_stock, unit_price, updated_at
         FROM materials
         WHERE is_deleted = 0 AND (code LIKE ? OR name LIKE ?)
         ORDER BY id DESC`
      : `SELECT id, code, name, unit, stock_quantity, min_stock, unit_price, updated_at
         FROM materials
         WHERE is_deleted = 0
         ORDER BY id DESC`;

    const [rows] = await conn.execute<RowDataPacket[]>(sql, q ? [`%${q}%`, `%${q}%`] : []);
    return NextResponse.json({ data: rows });
  } finally {
    conn.release();
  }
}

export async function POST(req: NextRequest) {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const body = await req.json();
  const code = String(body.code || "").trim();
  const name = String(body.name || "").trim();
  const unit = String(body.unit || "").trim();
  const stockQuantity = Number(body.stock_quantity ?? 0);
  const minStock = Number(body.min_stock ?? 0);
  const unitPrice = Number(body.unit_price ?? 0);

  if (!code || !name || !unit || stockQuantity < 0 || minStock < 0 || unitPrice < 0) {
    return NextResponse.json({ error: "Thông tin vật tư không hợp lệ" }, { status: 400 });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [result] = await conn.execute<ResultSetHeader>(
      `INSERT INTO materials (code, name, unit, stock_quantity, min_stock, unit_price, is_deleted)
       VALUES (?, ?, ?, ?, ?, ?, 0)`,
      [code, name, unit, stockQuantity, minStock, unitPrice]
    );

    const created = {
      id: result.insertId,
      code,
      name,
      unit,
      stock_quantity: stockQuantity,
      min_stock: minStock,
      unit_price: unitPrice,
    };

    await writeAuditLog(conn, {
      actorId: me.uid,
      action: "CREATE",
      entityType: "materials",
      entityId: result.insertId,
      newData: created,
    });

    await conn.commit();
    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err: unknown) {
    await conn.rollback();
    if ((err as { code?: string }).code === "ER_DUP_ENTRY") {
      return NextResponse.json({ error: "Mã vật tư đã tồn tại" }, { status: 409 });
    }
    return NextResponse.json({ error: "Lỗi thêm vật tư" }, { status: 500 });
  } finally {
    conn.release();
  }
}
