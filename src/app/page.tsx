"use client";
import React, { useEffect, useState, useMemo } from "react";
import {
  Boxes,
  LayoutDashboard,
  Package,
  ClipboardCheck,
  Users,
  History,
  Bell,
  LogOut,
  Search,
  Plus,
  Menu,
  X,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  ArrowUpRight,
  Lock,
  Mail,
  UserPlus,
  Building2,
  RefreshCw,
} from "lucide-react";
type Role = "admin" | "manager" | "staff" | string;
interface UserProfile {
  id?: number | string;
  name?: string;
  fullName?: string;
  email: string;
  role?: Role;
  department?: string;
  status?: string;
}
interface MaterialItem {
  id: number | string;
  code?: string;
  name: string;
  category?: string;
  unit: string;
  quantity: number;
  minQuantity?: number;
  price?: number;
  location?: string;
}
interface IssuanceItem {
  id: number | string;
  code?: string;
  recipientName?: string;
  recipient?: string;
  department?: string;
  materialName?: string;
  quantity?: number;
  status?: string;
  createdAt?: string;
  note?: string;
}
interface AuditLogItem {
  id: number | string;
  action: string;
  actor?: string;
  detail?: string;
  createdAt?: string;
}
interface NotificationItem {
  id: number | string;
  title?: string;
  message?: string;
  createdAt?: string;
}
type NavTab = "overview" | "materials" | "issuances" | "users" | "audit";
export default function HomePage() {
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [email, setEmail] = useState("admin@congty.vn");
  const [password, setPassword] = useState("Admin@123456");
  const [fullName, setFullName] = useState("");
  const [department, setDepartment] = useState("");
  const [authError, setAuthError] = useState("");
  const [authSuccess, setAuthSuccess] = useState("");
  const [submittingAuth, setSubmittingAuth] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [issuances, setIssuances] = useState<IssuanceItem[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotiPanel, setShowNotiPanel] = useState(false);
  const [showMaterialModal, setShowMaterialModal] = useState(false);
  const [newMat, setNewMat] = useState({
    code: "",
    name: "",
    category: "Vật tư chung",
    unit: "Cái",
    quantity: "10",
    minQuantity: "5",
    price: "0",
    location: "Kho chính",
  });
  const [showIssuanceModal, setShowIssuanceModal] = useState(false);
  const [newIssuance, setNewIssuance] = useState({
    recipientName: "",
    department: "",
    materialId: "",
    quantity: "1",
    note: "",
  });
  const [toastMsg, setToastMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const notify = (type: "ok" | "err", text: string) => {
    setToastMsg({ type, text });
    setTimeout(() => setToastMsg(null), 3500);
  };
  const fetchAllData = async () => {
    setRefreshing(true);
    try {
      const [matRes, issRes, logRes, usrRes, notiRes] = await Promise.allSettled([
        fetch("/api/materials", { cache: "no-store" }),
        fetch("/api/issuances", { cache: "no-store" }),
        fetch("/api/audit-logs", { cache: "no-store" }),
        fetch("/api/admin/users", { cache: "no-store" }),
        fetch("/api/admin/notifications", { cache: "no-store" }),
      ]);
      if (matRes.status === "fulfilled" && matRes.value.ok) {
        const d = await matRes.value.json();
        setMaterials(Array.isArray(d) ? d : d.materials || d.data || []);
      }
      if (issRes.status === "fulfilled" && issRes.value.ok) {
        const d = await issRes.value.json();
        setIssuances(Array.isArray(d) ? d : d.issuances || d.data || []);
      }
      if (logRes.status === "fulfilled" && logRes.value.ok) {
        const d = await logRes.value.json();
        setAuditLogs(Array.isArray(d) ? d : d.logs || d.auditLogs || d.data || []);
      }
      if (usrRes.status === "fulfilled" && usrRes.value.ok) {
        const d = await usrRes.value.json();
        setUsers(Array.isArray(d) ? d : d.users || d.data || []);
      }
      if (notiRes.status === "fulfilled" && notiRes.value.ok) {
        const d = await notiRes.value.json();
        setNotifications(Array.isArray(d) ? d : d.notifications || d.data || []);
      }
    } finally {
      setRefreshing(false);
    }
  };
  useEffect(() => {
    const init = async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          const currentUser = data.user || data.data || (data.email ? data : null);
          if (currentUser) {
            setUser(currentUser);
            await fetchAllData();
          }
        }
      } catch {
      } finally {
        setLoadingSession(false);
      }
    };
    init();
  }, []);
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthSuccess("");
    setSubmittingAuth(true);
    try {
      const endpoint = authMode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        authMode === "login"
          ? { email, password }
          : { name: fullName, fullName, email, password, department };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || data.message || "Không thể xử lý yêu cầu. Vui lòng thử lại.");
        return;
      }
      if (authMode === "register") {
        setAuthSuccess(
          data.message || "Đăng ký tài khoản thành công. Chờ quản trị viên duyệt hoặc đăng nhập."
        );
        setAuthMode("login");
        setPassword("");
        return;
      }
      const loggedUser = data.user || data.data || { email, name: fullName || email, role: "admin" };
      setUser(loggedUser);
      await fetchAllData();
      notify("ok", "Đăng nhập hệ thống thành công.");
    } catch {
      setAuthError("Lỗi kết nối tới máy chủ ứng dụng.");
    } finally {
      setSubmittingAuth(false);
    }
  };
  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {}
    setUser(null);
    setActiveTab("overview");
  };
  const handleCreateMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newMat.code || `VT-${Date.now().toString().slice(-5)}`,
          name: newMat.name,
          category: newMat.category,
          unit: newMat.unit,
          quantity: Number(newMat.quantity) || 0,
          minQuantity: Number(newMat.minQuantity) || 0,
          price: Number(newMat.price) || 0,
          location: newMat.location,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("err", data.error || data.message || "Thêm vật tư thất bại.");
        return;
      }
      setShowMaterialModal(false);
      setNewMat({
        code: "",
        name: "",
        category: "Vật tư chung",
        unit: "Cái",
        quantity: "10",
        minQuantity: "5",
        price: "0",
        location: "Kho chính",
      });
      await fetchAllData();
      notify("ok", "Đã thêm vật tư mới vào kho.");
    } catch {
      notify("err", "Không thể kết nối khi thêm vật tư.");
    }
  };
  const handleCreateIssuance = async (e: React.FormEvent) => {
    e.preventDefault();
    const selectedMat = materials.find((m) => String(m.id) === String(newIssuance.materialId));
    try {
      const res = await fetch("/api/issuances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: `PX-${Date.now().toString().slice(-5)}`,
          recipientName: newIssuance.recipientName,
          department: newIssuance.department,
          materialId: newIssuance.materialId || selectedMat?.id,
          materialName: selectedMat?.name || "",
          quantity: Number(newIssuance.quantity) || 1,
          note: newIssuance.note,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify("err", data.error || data.message || "Tạo phiếu cấp phát thất bại.");
        return;
      }
      setShowIssuanceModal(false);
      setNewIssuance({
        recipientName: "",
        department: "",
        materialId: "",
        quantity: "1",
        note: "",
      });
      await fetchAllData();
      notify("ok", "Đã tạo phiếu cấp phát vật tư.");
    } catch {
      notify("err", "Không thể tạo phiếu cấp phát.");
    }
  };
  const handleIssuanceAction = async (id: number | string, status: "approved" | "rejected") => {
    try {
      const res = await fetch(`/api/issuances/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        notify("err", d.error || d.message || "Cập nhật trạng thái thất bại.");
        return;
      }
      await fetchAllData();
      notify("ok", status === "approved" ? "Đã duyệt phiếu cấp phát." : "Đã từ chối phiếu cấp phát.");
    } catch {
      notify("err", "Lỗi khi cập nhật phiếu cấp phát.");
    }
  };
  const handleApproveUser = async (id: number | string) => {
    try {
      const res = await fetch(`/api/admin/users/${id}/approve`, { method: "POST" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        notify("err", d.error || d.message || "Duyệt tài khoản thất bại.");
        return;
      }
      await fetchAllData();
      notify("ok", "Đã kích hoạt tài khoản người dùng.");
    } catch {
      notify("err", "Lỗi khi duyệt tài khoản.");
    }
  };
  const stats = useMemo(() => {
    const totalMaterials = materials.length;
    const lowStock = materials.filter(
      (m) => Number(m.quantity) <= Number(m.minQuantity ?? 5)
    ).length;
    const totalValue = materials.reduce(
      (acc, m) => acc + Number(m.quantity || 0) * Number(m.price || 0),
      0
    );
    const pendingIssuances = issuances.filter((i) =>
      ["pending", "cho_duyet", "chờ duyệt"].includes(String(i.status || "").toLowerCase())
    ).length;
    return { totalMaterials, lowStock, totalValue, pendingIssuances };
  }, [materials, issuances]);
  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return materials;
    return materials.filter(
      (m) =>
        String(m.name || "").toLowerCase().includes(q) ||
        String(m.code || "").toLowerCase().includes(q) ||
        String(m.category || "").toLowerCase().includes(q) ||
        String(m.location || "").toLowerCase().includes(q)
    );
  }, [materials, searchQuery]);
  const filteredIssuances = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return issuances;
    return issuances.filter(
      (i) =>
        String(i.code || "").toLowerCase().includes(q) ||
        String(i.recipientName || i.recipient || "").toLowerCase().includes(q) ||
        String(i.materialName || "").toLowerCase().includes(q) ||
        String(i.department || "").toLowerCase().includes(q)
    );
  }, [issuances, searchQuery]);
  const formatMoney = (val?: number) =>
    new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(val || 0));
  const renderStatusBadge = (status?: string) => {
    const s = String(status || "pending").toLowerCase();
    if (["approved", "da_duyet", "đã duyệt", "active"].includes(s)) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Đã duyệt
        </span>
      );
    }
    if (["rejected", "tu_choi", "từ chối"].includes(s)) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle className="w-3.5 h-3.5" />
          Từ chối
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
        <RefreshCw className="w-3.5 h-3.5" />
        Chờ duyệt
      </span>
    );
  };
  if (loadingSession) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <div className="w-10 h-10 rounded-2xl bg-emerald-600 flex items-center justify-center text-white shadow-lg shadow-emerald-600/20 animate-pulse">
            <Boxes className="w-5 h-5" />
          </div>
          <p className="text-sm font-medium">Đang khởi tạo phiên làm việc...</p>
        </div>
      </div>
    );
  }
  if (!user) {
    return (
      <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-emerald-50 via-slate-50 to-slate-100 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 bg-white rounded-3xl shadow-xl shadow-slate-200/70 border border-slate-200/80 overflow-hidden">
          <div className="hidden lg:flex lg:col-span-6 flex-col justify-between p-10 bg-slate-900 text-white relative overflow-hidden">
            <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-emerald-500/20 blur-3xl" />
            <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-teal-400/15 blur-3xl" />
            <div className="relative z-10 flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500 flex items-center justify-center text-slate-950 shadow-lg shadow-emerald-500/30">
                <Boxes className="w-6 h-6 stroke-[2.2]" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight">Quản Lý Vật Tư</h1>
                <p className="text-xs text-slate-400">Enterprise Inventory & Issuance</p>
              </div>
            </div>
            <div className="relative z-10 space-y-5 my-auto">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-400/20 text-emerald-300 text-xs font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Đồng bộ dữ liệu thời gian thực
              </div>
              <h2 className="text-3xl font-bold leading-tight">
                Kiểm soát kho vật tư & cấp phát nội bộ gọn gàng, minh bạch.
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Theo dõi tồn kho tối thiểu, phê duyệt phiếu cấp phát, quản lý phân quyền nhân sự và
                truy xuất toàn bộ nhật ký thao tác trên một giao diện thống nhất.
              </p>
            </div>
            <div className="relative z-10 grid grid-cols-3 gap-4 pt-6 border-t border-slate-800 text-xs">
              <div>
                <p className="text-slate-400">Kiến trúc</p>
                <p className="font-semibold text-white mt-0.5">Next.js App Router</p>
              </div>
              <div>
                <p className="text-slate-400">Cơ sở dữ liệu</p>
                <p className="font-semibold text-white mt-0.5">MySQL Relational</p>
              </div>
              <div>
                <p className="text-slate-400">Giao diện</p>
                <p className="font-semibold text-white mt-0.5">Responsive UI</p>
              </div>
            </div>
          </div>
          <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center">
            <div className="flex items-center gap-3 lg:hidden mb-6">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center text-white">
                <Boxes className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-base font-bold text-slate-900">Quản Lý Vật Tư</h1>
                <p className="text-xs text-slate-500">Hệ thống kho & cấp phát nội bộ</p>
              </div>
            </div>
            <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 border border-slate-200/70 mb-6">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setAuthError("");
                  setAuthSuccess("");
                }}
                className={`py-2.5 text-sm font-semibold rounded-xl transition-all ${
                  authMode === "login"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("register");
                  setAuthError("");
                  setAuthSuccess("");
                }}
                className={`py-2.5 text-sm font-semibold rounded-xl transition-all ${
                  authMode === "register"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Đăng ký mới
              </button>
            </div>
            {authError && (
              <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-medium flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{authError}</span>
              </div>
            )}
            {authSuccess && (
              <div className="mb-4 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs sm:text-sm font-medium flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                <span>{authSuccess}</span>
              </div>
            )}
            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authMode === "register" && (
                <>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                      Họ và tên
                    </label>
                    <div className="relative">
                      <UserPlus className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Nguyễn Văn A"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600 focus:bg-white transition"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                      Phòng ban / Bộ phận
                    </label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="Kỹ thuật / Kho vận"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600 focus:bg-white transition"
                      />
                    </div>
                  </div>
                </>
              )}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Email công ty
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@congty.vn"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600 focus:bg-white transition"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Mật khẩu
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600 focus:bg-white transition"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submittingAuth}
                className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm shadow-lg shadow-emerald-600/20 transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {submittingAuth ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Đang xử lý...
                  </>
                ) : authMode === "login" ? (
                  "Đăng nhập hệ thống"
                ) : (
                  "Tạo tài khoản mới"
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }
  const navItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "overview", label: "Tổng quan", icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: "materials",
      label: "Kho vật tư",
      icon: <Package className="w-4 h-4" />,
      badge: stats.lowStock > 0 ? stats.lowStock : undefined,
    },
    {
      id: "issuances",
      label: "Phiếu cấp phát",
      icon: <ClipboardCheck className="w-4 h-4" />,
      badge: stats.pendingIssuances > 0 ? stats.pendingIssuances : undefined,
    },
    { id: "users", label: "Nhân sự & duyệt", icon: <Users className="w-4 h-4" /> },
    { id: "audit", label: "Nhật ký hệ thống", icon: <History className="w-4 h-4" /> },
  ];
  return (
    <div className="min-h-screen bg-slate-50 flex">
      {toastMsg && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-lg border text-sm font-medium flex items-center gap-2.5 ${
            toastMsg.type === "ok"
              ? "bg-slate-900 text-white border-slate-800"
              : "bg-rose-600 text-white border-rose-500"
          }`}
        >
          {toastMsg.type === "ok" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-white shrink-0" />
          )}
          <span>{toastMsg.text}</span>
        </div>
      )}
      <aside className="hidden lg:flex lg:w-68 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-900 text-slate-300 border-r border-slate-800">
        <div className="h-16 px-6 flex items-center gap-3 border-b border-slate-800/90">
          <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center text-slate-950 shadow-md shadow-emerald-500/20">
            <Boxes className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">Quản Lý Vật Tư</p>
            <p className="text-[11px] text-slate-400 truncate">Kho & Cấp phát nội bộ</p>
          </div>
        </div>
        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                  active
                    ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/25"
                    : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                }`}
              >
                <span className="flex items-center gap-3">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`px-2 py-0.5 text-[11px] font-bold rounded-full ${
                      active ? "bg-white text-emerald-700" : "bg-amber-500/20 text-amber-300"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="p-4 border-t border-slate-800/90 space-y-3">
          <div className="flex items-center gap-3 px-2">
            <div className="w-9 h-9 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center font-bold text-xs shrink-0">
              {(user.name || user.fullName || user.email || "U").charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">
                {user.name || user.fullName || "Quản trị viên"}
              </p>
              <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] bg-slate-900 text-slate-300 flex flex-col justify-between z-50">
            <div>
              <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center text-slate-950">
                    <Boxes className="w-4 h-4" />
                  </div>
                  <span className="font-bold text-white text-sm">Quản Lý Vật Tư</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="p-3 space-y-1">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      activeTab === item.id
                        ? "bg-emerald-600 text-white"
                        : "text-slate-300 hover:bg-slate-800"
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-amber-500/20 text-amber-300">
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </nav>
            </div>
            <div className="p-4 border-t border-slate-800">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-white"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đăng xuất</span>
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="flex-1 lg:pl-68 flex flex-col min-w-0">
        <header className="h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="relative w-full sm:w-72 md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm mã vật tư, tên, người nhận..."
                className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-100/80 border border-transparent focus:border-emerald-500 focus:bg-white text-xs sm:text-sm text-slate-800 focus:outline-none transition"
              />
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={fetchAllData}
              className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              title="Làm mới dữ liệu"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-emerald-600" : ""}`} />
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotiPanel((v) => !v)}
                className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition relative cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="w-2 h-2 rounded-full bg-rose-500 absolute top-2 right-2" />
                )}
              </button>
              {showNotiPanel && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 z-40">
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
                    <span className="text-xs font-bold text-slate-800">Thông báo hệ thống</span>
                    <span className="text-[11px] text-slate-400">{notifications.length} tin</span>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="text-xs text-slate-500 py-6 text-center">Chưa có thông báo mới.</p>
                  ) : (
                    <div className="max-h-64 overflow-y-auto space-y-2">
                      {notifications.map((n) => (
                        <div key={n.id} className="p-2.5 rounded-xl bg-slate-50 text-xs">
                          <p className="font-semibold text-slate-800">{n.title || "Cập nhật"}</p>
                          <p className="text-slate-500 mt-0.5">{n.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowMaterialModal(true)}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm vật tư</span>
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Quản lý tồn kho, cấp phát và kiểm soát hoạt động nội bộ
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowIssuanceModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold shadow-2xs transition cursor-pointer"
              >
                <ClipboardCheck className="w-4 h-4 text-emerald-600" />
                <span>Tạo phiếu cấp phát</span>
              </button>
              <button
                type="button"
                onClick={() => setShowMaterialModal(true)}
                className="sm:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Vật tư</span>
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Danh mục vật tư
                </span>
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Package className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-3">{stats.totalMaterials}</p>
              <p className="text-xs text-slate-500 mt-1">Mã vật tư đang quản lý</p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Sắp hết hàng
                </span>
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-3">{stats.lowStock}</p>
              <p className="text-xs text-amber-600 font-medium mt-1">Cần kiểm tra nhập thêm</p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Phiếu chờ duyệt
                </span>
                <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <ClipboardCheck className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-3">{stats.pendingIssuances}</p>
              <p className="text-xs text-slate-500 mt-1">Tổng {issuances.length} phiếu cấp phát</p>
            </div>
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Giá trị tồn kho
                </span>
                <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xl sm:text-2xl font-bold text-slate-900 mt-3 truncate">
                {formatMoney(stats.totalValue)}
              </p>
              <p className="text-xs text-slate-500 mt-1">Ước tính theo đơn giá</p>
            </div>
          </div>
          {(activeTab === "overview" || activeTab === "materials") && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Danh sách vật tư trong kho</h2>
                <span className="text-xs text-slate-500">{filteredMaterials.length} mục</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-5">Mã</th>
                      <th className="py-3 px-5">Tên vật tư</th>
                      <th className="py-3 px-5">Danh mục</th>
                      <th className="py-3 px-5">Tồn kho</th>
                      <th className="py-3 px-5">Đơn giá</th>
                      <th className="py-3 px-5">Vị trí</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredMaterials.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-xs text-slate-500">
                          Chưa có dữ liệu vật tư. Bấm &ldquo;Thêm vật tư&rdquo; để bắt đầu.
                        </td>
                      </tr>
                    ) : (
                      filteredMaterials.map((m) => {
                        const isLow = Number(m.quantity) <= Number(m.minQuantity ?? 5);
                        return (
                          <tr key={m.id} className="hover:bg-slate-50/70 transition">
                            <td className="py-3.5 px-5 font-mono text-xs font-semibold text-slate-600">
                              {m.code || `#${m.id}`}
                            </td>
                            <td className="py-3.5 px-5 font-semibold text-slate-900">{m.name}</td>
                            <td className="py-3.5 px-5 text-xs text-slate-600">
                              {m.category || "Vật tư"}
                            </td>
                            <td className="py-3.5 px-5">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                  isLow
                                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                                    : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                }`}
                              >
                                {m.quantity} {m.unit}
                              </span>
                            </td>
                            <td className="py-3.5 px-5 text-xs font-medium text-slate-700">
                              {formatMoney(m.price)}
                            </td>
                            <td className="py-3.5 px-5 text-xs text-slate-500">
                              {m.location || "Kho chính"}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {(activeTab === "overview" || activeTab === "issuances") && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Phiếu cấp phát vật tư</h2>
                <span className="text-xs text-slate-500">{filteredIssuances.length} phiếu</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-5">Mã phiếu</th>
                      <th className="py-3 px-5">Người nhận</th>
                      <th className="py-3 px-5">Vật tư</th>
                      <th className="py-3 px-5">Số lượng</th>
                      <th className="py-3 px-5">Trạng thái</th>
                      <th className="py-3 px-5 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredIssuances.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-xs text-slate-500">
                          Chưa có phiếu cấp phát nào được tạo.
                        </td>
                      </tr>
                    ) : (
                      filteredIssuances.map((item) => {
                        const isPending = ["pending", "cho_duyet", "chờ duyệt"].includes(
                          String(item.status || "").toLowerCase()
                        );
                        return (
                          <tr key={item.id} className="hover:bg-slate-50/70 transition">
                            <td className="py-3.5 px-5 font-mono text-xs font-semibold text-slate-600">
                              {item.code || `#${item.id}`}
                            </td>
                            <td className="py-3.5 px-5">
                              <p className="font-semibold text-slate-900 text-xs sm:text-sm">
                                {item.recipientName || item.recipient || "Nhân sự"}
                              </p>
                              {item.department && (
                                <p className="text-[11px] text-slate-500">{item.department}</p>
                              )}
                            </td>
                            <td className="py-3.5 px-5 text-xs text-slate-700 font-medium">
                              {item.materialName || "Vật tư kho"}
                            </td>
                            <td className="py-3.5 px-5 text-xs font-semibold text-slate-800">
                              {item.quantity ?? 1}
                            </td>
                            <td className="py-3.5 px-5">{renderStatusBadge(item.status)}</td>
                            <td className="py-3.5 px-5 text-right">
                              {isPending ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleIssuanceAction(item.id, "approved")}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer"
                                  >
                                    Duyệt
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleIssuanceAction(item.id, "rejected")}
                                    className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition cursor-pointer"
                                  >
                                    Từ chối
                                  </button>
                                </div>
                              ) : (
                                <span className="text-xs text-slate-400">Hoàn tất</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {activeTab === "users" && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Danh sách tài khoản nhân sự</h2>
                <span className="text-xs text-slate-500">{users.length} tài khoản</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-5">Họ tên</th>
                      <th className="py-3 px-5">Email</th>
                      <th className="py-3 px-5">Vai trò</th>
                      <th className="py-3 px-5">Trạng thái</th>
                      <th className="py-3 px-5 text-right">Phê duyệt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {users.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-xs text-slate-500">
                          Chưa có danh sách nhân sự bổ sung.
                        </td>
                      </tr>
                    ) : (
                      users.map((u) => {
                        const inactive = ["pending", "inactive", "cho_duyet"].includes(
                          String(u.status || "").toLowerCase()
                        );
                        return (
                          <tr key={u.id || u.email} className="hover:bg-slate-50/70 transition">
                            <td className="py-3.5 px-5 font-semibold text-slate-900">
                              {u.name || u.fullName || "Thành viên"}
                            </td>
                            <td className="py-3.5 px-5 text-xs text-slate-600">{u.email}</td>
                            <td className="py-3.5 px-5 text-xs font-medium uppercase text-slate-700">
                              {u.role || "staff"}
                            </td>
                            <td className="py-3.5 px-5">
                              {renderStatusBadge(inactive ? "pending" : "approved")}
                            </td>
                            <td className="py-3.5 px-5 text-right">
                              {inactive && u.id !== undefined ? (
                                <button
                                  type="button"
                                  onClick={() => handleApproveUser(u.id!)}
                                  className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition cursor-pointer"
                                >
                                  Kích hoạt
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400">Đang hoạt động</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {activeTab === "audit" && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Nhật ký thao tác hệ thống</h2>
                <span className="text-xs text-slate-500">{auditLogs.length} bản ghi</span>
              </div>
              <div className="divide-y divide-slate-100">
                {auditLogs.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-500">Chưa có nhật ký nào.</p>
                ) : (
                  auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{log.action}</span>
                        {log.detail && <span className="text-slate-500"> — {log.detail}</span>}
                      </div>
                      <div className="text-slate-400 flex items-center gap-3">
                        {log.actor && <span>{log.actor}</span>}
                        {log.createdAt && <span>{log.createdAt}</span>}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </main>
      </div>
      {showMaterialModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Thêm vật tư mới</h3>
              <button
                type="button"
                onClick={() => setShowMaterialModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateMaterial} className="mt-4 space-y-3.5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Mã vật tư</label>
                  <input
                    type="text"
                    value={newMat.code}
                    onChange={(e) => setNewMat({ ...newMat, code: e.target.value })}
                    placeholder="VD: VT-001"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Đơn vị tính</label>
                  <input
                    type="text"
                    required
                    value={newMat.unit}
                    onChange={(e) => setNewMat({ ...newMat, unit: e.target.value })}
                    placeholder="Cái / Bao / Mét"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Tên vật tư</label>
                <input
                  type="text"
                  required
                  value={newMat.name}
                  onChange={(e) => setNewMat({ ...newMat, name: e.target.value })}
                  placeholder="Nhập tên vật tư..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Số lượng</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={newMat.quantity}
                    onChange={(e) => setNewMat({ ...newMat, quantity: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Tồn tối thiểu</label>
                  <input
                    type="number"
                    min="0"
                    value={newMat.minQuantity}
                    onChange={(e) => setNewMat({ ...newMat, minQuantity: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Đơn giá (VNĐ)</label>
                  <input
                    type="number"
                    min="0"
                    value={newMat.price}
                    onChange={(e) => setNewMat({ ...newMat, price: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Danh mục</label>
                  <input
                    type="text"
                    value={newMat.category}
                    onChange={(e) => setNewMat({ ...newMat, category: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Vị trí lưu kho</label>
                  <input
                    type="text"
                    value={newMat.location}
                    onChange={(e) => setNewMat({ ...newMat, location: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMaterialModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
                >
                  Lưu vật tư
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showIssuanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Tạo phiếu cấp phát</h3>
              <button
                type="button"
                onClick={() => setShowIssuanceModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateIssuance} className="mt-4 space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Người nhận</label>
                <input
                  type="text"
                  required
                  value={newIssuance.recipientName}
                  onChange={(e) => setNewIssuance({ ...newIssuance, recipientName: e.target.value })}
                  placeholder="Tên nhân sự hoặc tổ đội nhận..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Bộ phận</label>
                  <input
                    type="text"
                    value={newIssuance.department}
                    onChange={(e) => setNewIssuance({ ...newIssuance, department: e.target.value })}
                    placeholder="VD: Thi công / Kho"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Số lượng</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={newIssuance.quantity}
                    onChange={(e) => setNewIssuance({ ...newIssuance, quantity: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Chọn vật tư</label>
                <select
                  required
                  value={newIssuance.materialId}
                  onChange={(e) => setNewIssuance({ ...newIssuance, materialId: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-emerald-600"
                >
                  <option value="">-- Chọn vật tư trong kho --</option>
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} (Tồn: {m.quantity} {m.unit})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Ghi chú</label>
                <input
                  type="text"
                  value={newIssuance.note}
                  onChange={(e) => setNewIssuance({ ...newIssuance, note: e.target.value })}
                  placeholder="Mục đích sử dụng..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowIssuanceModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm cursor-pointer"
                >
                  Tạo phiếu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
