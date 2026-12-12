import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});
export const metadata: Metadata = {
  title: "Quản Lý Vật Tư | Hệ thống kho & cấp phát nội bộ",
  description: "Nền tảng quản lý kho vật tư, phiếu cấp phát và kiểm soát nhật ký vận hành.",
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={jakarta.variable}>
      <body className="font-sans bg-slate-50 text-slate-900 antialiased selection:bg-emerald-600 selection:text-white">
        {children}
      </body>
    </html>
  );
}
