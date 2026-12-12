import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import type { RowDataPacket } from "mysql2";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const { id } = await context.params;
  const materialId = Number(id);
  const body = await req.json();

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.execute<RowDataPacket[]>(
      `SELECT id, code, name, unit, stock_quantity, min_stock, unit_price
       FROM materials WHERE id = ? AND is_deleted = 0 FOR UPDATE`,
      [materialId]
    );

    if (rows.length === 0) {
      await conn.rollback();
      return NextResponse.json({ error: "Không tìm thấy vật tư" }, { status: 404 });
    }

    const oldData = rows[0];
    const nextName = body.name !== undefined ? String(body.name).trim() : String(oldData.name);
    const nextUnit = body.unit !== undefined ? String(body.unit).trim() : String(oldData.unit);
    const nextStock =
      body.stock_quantity !== undefined ? Number(body.stock_quantity) : Number(oldData.stock_quantity);
    const nextMin =
      body.min_stock !== undefined ? Number(body.min_stock) : Number(oldData.min_stock);
    const nextPrice =
      body.unit_price !== undefined ? Number(body.unit_price) : Number(oldData.unit_price);

    await conn.execute(
      `UPDATE materials
       SET name = ?, unit = ?, stock_quantity = ?, min_stock = ?, unit_price = ?
       WHERE id = ?`,
      [nextName, nextUnit, nextStock, nextMin, nextPrice, materialId]
    );

    const newData = {
      ...oldData,
      name: nextName,
      unit: nextUnit,
      stock_quantity: nextStock,
      min_stock: nextMin,
      unit_price: nextPrice,
    };

    await writeAuditLog(conn, {
      actorId: me.uid,
      action: "UPDATE",
      entityType: "materials",
      entityId: materialId,
      oldData,
      newData,
    });

    await conn.commit();
    return NextResponse.json({ data: newData });
  } catch {
    await conn.rollback();
    return NextResponse.json({ error: "Lỗi cập nhật vật tư" }, { status: 500 });
  } finally {
    conn.release();
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });

  const { id } = await context.params;
  const materialId = Number(id);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.execute<RowDataPacket[]>(
      `SELECT id, code, name, unit, stock_quantity FROM materials WHERE id = ? AND is_deleted = 0 FOR UPDATE`,
      [materialId]
    );
    if (rows.length === 0) {
      await conn.rollback();
      return NextResponse.json({ error: "Không tìm thấy vật tư" }, { status: 404 });
    }

    await conn.execute(`UPDATE materials SET is_deleted = 1 WHERE id = ?`, [materialId]);

    await writeAuditLog(conn, {
      actorId: me.uid,
      action: "SOFT_DELETE",
      entityType: "materials",
      entityId: materialId,
      oldData: rows[0],
      newData: { ...rows[0], is_deleted: 1 },
    });

    await conn.commit();
    return NextResponse.json({ message: "Đã xóa vật tư" });
  } catch {
    await conn.rollback();
    return NextResponse.json({ error: "Lỗi xóa vật tư" }, { status: 500 });
  } finally {
    conn.release();
  }
}
