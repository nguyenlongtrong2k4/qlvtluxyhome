import type { PoolConnection } from "mysql2/promise";

export async function writeAuditLog(
  conn: PoolConnection,
  params: {
    actorId?: number | null;
    action: "CREATE" | "UPDATE" | "SOFT_DELETE" | "ISSUE_MATERIAL";
    entityType: string;
    entityId: string | number;
    oldData?: unknown;
    newData?: unknown;
  }
) {
  await conn.execute(
    `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, old_data, new_data)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      params.actorId ?? null,
      params.action,
      params.entityType,
      String(params.entityId),
      params.oldData !== undefined ? JSON.stringify(params.oldData) : null,
      params.newData !== undefined ? JSON.stringify(params.newData) : null,
    ]
  );
}
