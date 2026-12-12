import nodemailer from "nodemailer";
import type { PoolConnection } from "mysql2/promise";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",
  port: Number(process.env.SMTP_PORT || 465),
  secure: process.env.SMTP_SECURE !== "false",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const ROLE_LABELS: Record<string, string> = {
  admin: "Admin tổng",
  giamdoc: "Giám đốc",
  chihuy: "Chỉ huy trưởng",
  thukho: "Thủ kho",
  ketoan: "Kế toán",
};

export async function notifySuperAdmins(
  conn: PoolConnection,
  params: {
    type: string;
    title: string;
    message: string;
    targetUserId?: number | null;
  }
) {
  await conn.execute(
    `INSERT INTO admin_notifications (type, title, message, target_user_id, is_read)
     VALUES (?, ?, ?, ?, 0)`,
    [params.type, params.title, params.message, params.targetUserId ?? null]
  );

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.ADMIN_TELEGRAM_CHAT_ID;
  if (token && chatId) {
    try {
      await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: `${params.title}\n${params.message}`,
        }),
      });
    } catch {
      return;
    }
  }
}

export async function sendAccountApprovedEmail(params: {
  to: string;
  fullName: string;
  role: string;
  plainPassword?: string;
}) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return;

  const loginUrl = `${process.env.APP_URL || "http://localhost:3000"}`;
  const roleName = ROLE_LABELS[params.role] || params.role;
  const passwordRow = params.plainPassword
    ? `<li><strong>Mật khẩu đăng nhập:</strong> <code style="background:#f3f4f6;padding:2px 6px;border-radius:4px;font-size:15px;">${params.plainPassword}</code></li>`
    : `<li><strong>Mật khẩu:</strong> Mật khẩu bạn đã đặt khi đăng ký</li>`;

  await transporter.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to: params.to,
    subject: "[Quản Lý Vật Tư] Tài khoản của bạn đã được kích hoạt",
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937; max-width: 560px; border: 1px solid #e5e7eb; border-radius: 8px; padding: 24px;">
        <h2 style="color: #0f766e; margin-top: 0;">Kích hoạt tài khoản thành công</h2>
        <p>Xin chào <strong>${params.fullName}</strong>,</p>
        <p>Tài khoản truy cập hệ thống <strong>Quản lý Vật tư</strong> của bạn đã được Admin tổng phê duyệt.</p>
        <div style="background: #f9fafb; border-left: 4px solid #0f766e; padding: 12px 16px; margin: 16px 0;">
          <p style="margin: 0 0 8px 0; font-weight: bold;">Thông tin đăng nhập của bạn:</p>
          <ul style="margin: 0; padding-left: 18px;">
            <li><strong>Tài khoản (Email):</strong> ${params.to}</li>
            ${passwordRow}
            <li><strong>Vai trò được cấp:</strong> ${roleName}</li>
          </ul>
        </div>
        <p style="margin-top: 20px;">
          <a href="${loginUrl}" style="display:inline-block;padding:10px 20px;background:#0f766e;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:bold;">
            Đăng nhập hệ thống ngay
          </a>
        </p>
      </div>
    `,
  });
}
