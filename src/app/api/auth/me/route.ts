import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({ user });
}

export async function DELETE() {
  const res = NextResponse.json({ message: "Đã đăng xuất" });
  res.cookies.set("mm_session", "", { path: "/", maxAge: 0 });
  return res;
}
