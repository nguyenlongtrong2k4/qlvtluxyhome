"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  UserPlus,
  Users,
  Plus,
  Minus,
  Save,
  History,
  Search,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  X,
  Package,
} from "lucide-react";
interface MaterialOption {
  id: number;
  code: string;
  name: string;
  unit: string;
  stock_quantity: number;
}
interface RecipientItem {
  id: number;
  full_name: string;
  phone?: string | null;
  department_or_team?: string | null;
  note?: string | null;
}
interface IssuanceItemDetail {
  id: number;
  material_id: number;
  material_code: string;
  material_name: string;
  unit: string;
  quantity: number;
}
interface IssuanceHistoryRecord {
  id: number;
  code: string;
  recipient_id: number;
  recipient_name: string;
  purpose?: string | null;
  work_location?: string | null;
  issued_at: string;
  items: IssuanceItemDetail[];
}
function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
export default function MaterialIssuancePanel({
  materials,
  recipients: initialRecipients = [],
  onSuccess,
}: {
  materials: MaterialOption[];
  recipients?: RecipientItem[];
  onSuccess?: () => void;
}) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [recipients, setRecipients] = useState<RecipientItem[]>(initialRecipients);
  const [selectedRecipientId, setSelectedRecipientId] = useState<number | null>(
    initialRecipients[0]?.id ?? null
  );
  const [showAddRecipient, setShowAddRecipient] = useState<boolean>(false);
  const [newName, setNewName] = useState<string>("");
  const [newNote, setNewNote] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [issuedDate, setIssuedDate] = useState<string>(todayStr);
  const [noteLocation, setNoteLocation] = useState<string>("");
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [history, setHistory] = useState<IssuanceHistoryRecord[]>([]);
  const [filterBySelected, setFilterBySelected] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const addBoxRef = useRef<HTMLFormElement | null>(null);
  useEffect(() => {
    if (initialRecipients.length > 0 && recipients.length === 0) {
      setRecipients(initialRecipients);
      if (!selectedRecipientId) {
        setSelectedRecipientId(initialRecipients[0].id);
      }
    }
  }, [initialRecipients]);
  useEffect(() => {
    if (!showAddRecipient) return;
    function handleOutside(e: MouseEvent) {
      if (addBoxRef.current && !addBoxRef.current.contains(e.target as Node)) {
        setShowAddRecipient(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setShowAddRecipient(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [showAddRecipient]);
  async function loadRecipients(selectId?: number) {
    try {
      const res = await fetch("/api/recipients", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.recipients)) {
        setRecipients(data.recipients);
        if (selectId) {
          setSelectedRecipientId(selectId);
        } else if (!selectedRecipientId && data.recipients[0]) {
          setSelectedRecipientId(data.recipients[0].id);
        }
      }
    } catch {}
  }
  async function loadHistory(recId?: number | null, onlySelected?: boolean) {
    try {
      const url =
        onlySelected && recId ? `/api/issuances?recipient_id=${recId}` : "/api/issuances";
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.issuances)) {
        setHistory(data.issuances);
      }
    } catch {}
  }
  useEffect(() => {
    loadRecipients();
    loadHistory(selectedRecipientId, filterBySelected);
  }, []);
  useEffect(() => {
    loadHistory(selectedRecipientId, filterBySelected);
  }, [selectedRecipientId, filterBySelected]);
  function handleSelectRecipient(rec: RecipientItem) {
    setSelectedRecipientId(rec.id);
    setShowAddRecipient(false);
    setFeedback(null);
  }
  async function handleAddRecipient(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/recipients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: newName.trim(),
          note: newNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Không thêm được người được cấp." });
        return;
      }
      const createdId = Number(data.id);
      setNewName("");
      setNewNote("");
      setShowAddRecipient(false);
      setQuantities({});
      setFeedback({ type: "ok", text: `Đã thêm "${data.recipient?.full_name || "người nhận"}".` });
      await loadRecipients(createdId);
    } catch {
      setFeedback({ type: "err", text: "Lỗi kết nối khi thêm người được cấp." });
    } finally {
      setSubmitting(false);
    }
  }
  function stepQuantity(matId: number, maxStock: number, delta: number) {
    setQuantities((prev) => {
      const current = Number(prev[matId] || 0);
      const next = Math.max(0, Math.min(maxStock, Number((current + delta).toFixed(3))));
      return { ...prev, [matId]: next };
    });
  }
  function setExactQuantity(matId: number, maxStock: number, raw: string) {
    if (raw === "") {
      setQuantities((prev) => ({ ...prev, [matId]: 0 }));
      return;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    const clamped = Math.min(maxStock, Number(parsed.toFixed(3)));
    setQuantities((prev) => ({ ...prev, [matId]: clamped }));
  }
  const visibleMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return materials;
    return materials.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        m.unit.toLowerCase().includes(q)
    );
  }, [materials, searchQuery]);
  const selectedItems = useMemo(() => {
    return Object.entries(quantities)
      .map(([id, qty]) => ({
        material_id: Number(id),
        quantity: Number(qty),
      }))
      .filter((it) => it.quantity > 0);
  }, [quantities]);
  const totalSelectedUnits = useMemo(() => {
    return Number(
      selectedItems.reduce((sum, item) => sum + item.quantity, 0).toFixed(3)
    );
  }, [selectedItems]);
  async function handleConfirmIssue(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRecipientId) {
      setFeedback({ type: "err", text: "Chọn người được cấp trước khi lưu." });
      return;
    }
    if (!selectedItems.length) {
      setFeedback({ type: "err", text: "Nhập hoặc bấm +/- số lượng cấp cho ít nhất 1 vật tư." });
      return;
    }
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/issuances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient_id: selectedRecipientId,
          work_location: noteLocation.trim(),
          issued_date: issuedDate,
          items: selectedItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Không thể cấp vật tư." });
        return;
      }
      setQuantities({});
      setFeedback({ type: "ok", text: data.message || "Đã cấp và trừ tồn kho." });
      await loadHistory(selectedRecipientId, filterBySelected);
      if (onSuccess) onSuccess();
    } catch {
      setFeedback({ type: "err", text: "Lỗi mạng khi lưu cấp vật tư." });
    } finally {
      setSubmitting(false);
    }
  }
  const activeRecipient = recipients.find((r) => r.id === selectedRecipientId);
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-indigo-200/80 bg-gradient-to-b from-indigo-50/40 via-white to-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white shadow-xs">
              <Users className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Danh sách người được cấp</h2>
              <p className="text-xs text-slate-500">
                Bấm vào người nhận để mở danh sách vật tư và cấp số lượng trực tiếp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAddRecipient((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:from-indigo-700 hover:to-blue-700 transition cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Thêm người được cấp
          </button>
        </div>
        {showAddRecipient && (
          <form
            ref={addBoxRef}
            onSubmit={handleAddRecipient}
            className="rounded-xl border border-indigo-300 bg-gradient-to-r from-indigo-50 via-blue-50 to-sky-50 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-indigo-900">
                Thêm người được cấp mới
              </span>
              <button
                type="button"
                onClick={() => setShowAddRecipient(false)}
                className="rounded-lg p-1 text-indigo-400 hover:bg-indigo-100 hover:text-indigo-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Tên người / tổ nhận (VD: Anh Ninh / Đội Shophouse)"
                className="w-full rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Khu vực / ghi chú (VD: Taseco Long Biên)"
                className="w-full rounded-xl border border-indigo-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowAddRecipient(false)}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700 cursor-pointer disabled:opacity-60"
              >
                Lưu người nhận
              </button>
            </div>
          </form>
        )}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {recipients.length === 0 ? (
            <div className="col-span-full rounded-xl border border-dashed border-indigo-200 bg-indigo-50/40 py-6 text-center text-xs font-medium text-indigo-700/80">
              Chưa có người được cấp. Bấm "Thêm người được cấp" để tạo mới.
            </div>
          ) : (
            recipients.map((rec) => {
              const isSelected = rec.id === selectedRecipientId;
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => handleSelectRecipient(rec)}
                  className={`group flex items-center gap-3 rounded-xl border p-3 text-left transition cursor-pointer ${
                    isSelected
                      ? "border-blue-500 bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-md ring-2 ring-blue-500/30"
                      : "border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/40"
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                      isSelected
                        ? "bg-white text-blue-700"
                        : "bg-gradient-to-br from-indigo-500 to-blue-600 text-white"
                    }`}
                  >
                    {getInitials(rec.full_name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold">{rec.full_name}</div>
                    <div
                      className={`truncate text-[11px] ${
                        isSelected ? "text-blue-100" : "text-slate-500"
                      }`}
                    >
                      {rec.note || "Nhấn để cấp vật tư"}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>
      {activeRecipient && (
        <form
          onSubmit={handleConfirmIssue}
          className="rounded-2xl border border-sky-200/90 bg-white p-5 shadow-xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-xs">
                <Package className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Cấp vật tư cho{" "}
                  <span className="rounded-lg bg-blue-600 px-2.5 py-0.5 text-white">
                    {activeRecipient.full_name}
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  Dùng nút cộng/trừ hoặc nhập số lượng cấp để trừ trực tiếp tồn kho tổng
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs text-sky-900">
                Đang chọn: <strong>{selectedItems.length}</strong> loại (
                <strong className="text-blue-700">{totalSelectedUnits}</strong> đầu mục)
              </div>
              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setQuantities({})}
                  className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Đặt lại
                </button>
              )}
              <button
                type="submit"
                disabled={submitting || selectedItems.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:from-emerald-700 hover:to-teal-700 transition cursor-pointer disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {submitting ? "Đang trừ kho..." : "Lưu cấp & trừ kho"}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search className="h-4 w-4 text-sky-600 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên hoặc mã vật tư..."
                className="w-full rounded-xl border border-sky-200 bg-sky-50/40 pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
            </div>
            <input
              type="date"
              required
              value={issuedDate}
              onChange={(e) => setIssuedDate(e.target.value)}
              className="w-full rounded-xl border border-sky-200 bg-sky-50/40 px-3.5 py-2 text-sm text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
            <input
              type="text"
              value={noteLocation}
              onChange={(e) => setNoteLocation(e.target.value)}
              placeholder="Vị trí thi công / ghi chú (VD: Lô LK8)"
              className="w-full rounded-xl border border-sky-200 bg-sky-50/40 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-gradient-to-r from-sky-50 via-indigo-50/60 to-slate-50 border-b border-sky-200/70 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                <tr>
                  <th className="py-3 px-4">Vật tư</th>
                  <th className="py-3 px-4">Tồn tổng</th>
                  <th className="py-3 px-4">Số lượng cấp</th>
                  <th className="py-3 px-4">Tồn sau cấp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleMaterials.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 px-4 text-center text-xs text-slate-400">
                      Không tìm thấy vật tư phù hợp.
                    </td>
                  </tr>
                ) : (
                  visibleMaterials.map((mat) => {
                    const totalStock = Number(mat.stock_quantity || 0);
                    const qty = Number(quantities[mat.id] || 0);
                    const remainingStock = Math.max(0, Number((totalStock - qty).toFixed(3)));
                    return (
                      <tr
                        key={mat.id}
                        className={`transition ${
                          qty > 0
                            ? "bg-sky-50/90 border-l-4 border-l-blue-600"
                            : "hover:bg-sky-50/30"
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{mat.name}</div>
                          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500">
                            <span className="rounded-md bg-indigo-100/80 px-1.5 py-0.5 font-semibold text-indigo-700">
                              {mat.code}
                            </span>
                            <span>Đơn vị: {mat.unit}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-800 whitespace-nowrap">
                          {totalStock}{" "}
                          <span className="text-xs font-normal text-slate-500">{mat.unit}</span>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => stepQuantity(mat.id, totalStock, -1)}
                              disabled={qty <= 0}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-40 cursor-pointer"
                              title="Giảm 1"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              max={totalStock}
                              value={qty || ""}
                              placeholder="0"
                              onChange={(e) => setExactQuantity(mat.id, totalStock, e.target.value)}
                              className={`h-8 w-20 rounded-lg border px-2 text-center text-sm font-bold focus:outline-none ${
                                qty > 0
                                  ? "border-blue-500 bg-white text-blue-700 ring-2 ring-blue-500/20"
                                  : "border-slate-300 bg-white text-slate-700 focus:border-blue-500"
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => stepQuantity(mat.id, totalStock, 1)}
                              disabled={qty >= totalStock}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 disabled:opacity-40 cursor-pointer"
                              title="Tăng 1"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                            {[5, 10].map((step) =>
                              totalStock >= step ? (
                                <button
                                  key={step}
                                  type="button"
                                  onClick={() => stepQuantity(mat.id, totalStock, step)}
                                  className="hidden sm:inline-flex h-7 items-center rounded-md border border-indigo-200 bg-indigo-50 px-2 text-[11px] font-bold text-indigo-700 hover:bg-indigo-600 hover:text-white transition cursor-pointer"
                                >
                                  +{step}
                                </button>
                              ) : null
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-bold ${
                              qty > 0
                                ? "bg-emerald-600 text-white shadow-2xs"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {remainingStock} {mat.unit}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {feedback && (
            <div
              className={`flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold ${
                feedback.type === "ok"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-red-50 text-red-800 border border-red-200"
              }`}
            >
              {feedback.type === "ok" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}
        </form>
      )}
      <section className="rounded-2xl border border-violet-200/80 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-purple-600 text-white shadow-xs">
              <History className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Lịch sử cấp vật tư</h3>
              <p className="text-xs text-slate-500">
                Các lần cấp đã lưu và trừ vào tổng tồn kho
              </p>
            </div>
          </div>
          {activeRecipient && (
            <button
              type="button"
              onClick={() => setFilterBySelected((v) => !v)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                filterBySelected
                  ? "border-violet-600 bg-violet-600 text-white"
                  : "border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100"
              }`}
            >
              {filterBySelected
                ? `Đang lọc: ${activeRecipient.full_name}`
                : "Lọc theo người đang chọn"}
            </button>
          )}
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-gradient-to-r from-violet-50 via-purple-50/50 to-slate-50 border-b border-violet-200/70 text-[11px] font-bold uppercase tracking-wider text-slate-700">
              <tr>
                <th className="py-3 px-4">Ngày cấp</th>
                <th className="py-3 px-4">Người được cấp</th>
                <th className="py-3 px-4">Vị trí / ghi chú</th>
                <th className="py-3 px-4">Vật tư & số lượng đã cấp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 px-4 text-center text-xs text-slate-400">
                    Chưa có lịch sử cấp vật tư nào.
                  </td>
                </tr>
              ) : (
                history.map((rec) => (
                  <tr key={rec.id} className="align-top hover:bg-violet-50/30">
                    <td className="py-3.5 px-4 whitespace-nowrap text-xs font-bold text-violet-800">
                      {new Date(rec.issued_at).toLocaleDateString("vi-VN")}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      {rec.recipient_name}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {rec.work_location || rec.purpose || "—"}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {rec.items.map((item) => (
                          <span
                            key={item.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs text-slate-800"
                          >
                            <span>{item.material_name}:</span>
                            <strong className="text-rose-700">
                              -{item.quantity} {item.unit}
                            </strong>
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}