import mysql from "mysql2/promise";
declare global {
  var __mysqlPool: mysql.Pool | undefined;
  var __dbInitialized: boolean | undefined;
}
const useSsl = process.env.DB_SSL === "true";
export const db =
  global.__mysqlPool ??
  mysql.createPool({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "material_management",
    waitForConnections: true,
    connectionLimit: 10,
    decimalNumbers: true,
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  });
if (process.env.NODE_ENV !== "production") {
  global.__mysqlPool = db;
}
export async function ensureDatabaseReady() {
  if (global.__dbInitialized) return;
  const dbName = process.env.DB_NAME || "material_management";
  const bootstrapConn = await mysql.createConnection({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  });
  try {
    await bootstrapConn.query(
      `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await bootstrapConn.query(`USE \`${dbName}\``);
    await bootstrapConn.query(`
      CREATE TABLE IF NOT EXISTS users (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        full_name VARCHAR(120) NOT NULL,
        email VARCHAR(150) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        role ENUM('admin', 'giamdoc', 'chihuy', 'thukho', 'ketoan') NOT NULL DEFAULT 'thukho',
        status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
        is_active TINYINT(1) NOT NULL DEFAULT 0,
        approved_by BIGINT UNSIGNED NULL,
        approved_at DATETIME NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_user_status (status)
      )
    `);
    await bootstrapConn.query(`
      CREATE TABLE IF NOT EXISTS admin_notifications (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        type VARCHAR(50) NOT NULL DEFAULT 'USER_REGISTRATION',
        title VARCHAR(180) NOT NULL,
        message VARCHAR(500) NOT NULL,
        target_user_id BIGINT UNSIGNED NULL,
        is_read TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_notif_target_user FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE CASCADE,
        INDEX idx_notif_unread (is_read, created_at)
      )
    `);
    await bootstrapConn.query(`
      CREATE TABLE IF NOT EXISTS recipients (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        full_name VARCHAR(120) NOT NULL,
        phone VARCHAR(30) NULL,
        department_or_team VARCHAR(120) NULL,
        note VARCHAR(255) NULL,
        is_deleted TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_recipient_name (full_name)
      )
    `);
    await bootstrapConn.query(`
      CREATE TABLE IF NOT EXISTS materials (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        code VARCHAR(50) NOT NULL UNIQUE,
        name VARCHAR(180) NOT NULL,
        unit VARCHAR(30) NOT NULL,
        stock_quantity DECIMAL(14, 3) NOT NULL DEFAULT 0.000,
        min_stock DECIMAL(14, 3) NOT NULL DEFAULT 0.000,
        unit_price DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        is_deleted TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_material_deleted (is_deleted),
        INDEX idx_material_name (name)
      )
    `);
    await bootstrapConn.query(`
      CREATE TABLE IF NOT EXISTS team_assigned_materials (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        recipient_id BIGINT UNSIGNED NOT NULL,
        material_id BIGINT UNSIGNED NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_team_material (recipient_id, material_id),
        CONSTRAINT fk_tam_recipient FOREIGN KEY (recipient_id) REFERENCES recipients(id) ON DELETE CASCADE,
        CONSTRAINT fk_tam_material FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE CASCADE
      )
    `);
    await bootstrapConn.query(`
      CREATE TABLE IF NOT EXISTS issuances (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        code VARCHAR(60) NOT NULL UNIQUE,
        recipient_id BIGINT UNSIGNED NOT NULL,
        purpose VARCHAR(255) NULL,
        work_location VARCHAR(255) NULL,
        issue_type ENUM('CONSUMABLE', 'LOAN') NOT NULL DEFAULT 'CONSUMABLE',
        issued_by BIGINT UNSIGNED NOT NULL,
        issued_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_issuance_recipient FOREIGN KEY (recipient_id) REFERENCES recipients(id),
        CONSTRAINT fk_issuance_user FOREIGN KEY (issued_by) REFERENCES users(id),
        INDEX idx_issuance_recipient (recipient_id),
        INDEX idx_issuance_date (issued_at)
      )
    `);
    await bootstrapConn.query(
      `ALTER TABLE issuances ADD COLUMN IF NOT EXISTS work_location VARCHAR(255) NULL AFTER purpose`
    ).catch(() => {});
    await bootstrapConn.query(`
      CREATE TABLE IF NOT EXISTS issuance_items (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        issuance_id BIGINT UNSIGNED NOT NULL,
        material_id BIGINT UNSIGNED NOT NULL,
        quantity DECIMAL(14, 3) NOT NULL,
        unit_price DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
        CONSTRAINT fk_item_issuance FOREIGN KEY (issuance_id) REFERENCES issuances(id) ON DELETE CASCADE,
        CONSTRAINT fk_item_material FOREIGN KEY (material_id) REFERENCES materials(id)
      )
    `);
    await bootstrapConn.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        actor_id BIGINT UNSIGNED NULL,
        action ENUM('CREATE', 'UPDATE', 'SOFT_DELETE', 'ISSUE_MATERIAL') NOT NULL,
        entity_type VARCHAR(50) NOT NULL,
        entity_id VARCHAR(50) NOT NULL,
        old_data JSON NULL,
        new_data JSON NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id),
        INDEX idx_audit_time (created_at)
      )
    `);
    global.__dbInitialized = true;
  } finally {
    await bootstrapConn.end();
  }
}