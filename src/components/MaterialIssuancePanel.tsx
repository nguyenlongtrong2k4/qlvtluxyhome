"use client";
import React, { useEffect, useState } from "react";
import { Plus, Trash2, PackageCheck, History, MapPin, Calendar, Users } from "lucide-react";
interface MaterialOption {
  id: number;
  code: string;
  name: string;
  unit: string;
  stock_quantity: number;
}
interface RecipientOption {
  id: number;
  full_name: string;
  department_or_team?: string | null;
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
  recipient_name: string;
  department_or_team?: string | null;
  purpose?: string | null;
  work_location?: string | null;
  issued_at: string;
  items: IssuanceItemDetail[];
}
interface DraftLine {
  material_id: string;
  quantity: string;
}
export default function MaterialIssuancePanel({
  materials,
  recipients = [],
  onSuccess,
}: {
  materials: MaterialOption[];
  recipients?: RecipientOption[];
  onSuccess?: () => void;
}) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [selectedRecipientId, setSelectedRecipientId] = useState<string>("");
  const [customRecipientName, setCustomRecipientName] = useState<string>("");
  const [purpose, setPurpose] = useState<string>("Gói Shophouse");
  const [workLocation, setWorkLocation] = useState<string>("");
  const [issuedDate, setIssuedDate] = useState<string>(todayStr);
  const [lines, setLines] = useState<DraftLine[]>([
    { material_id: materials[0]?.id ? String(materials[0].id) : "", quantity: "" },
  ]);
  const [history, setHistory] = useState<IssuanceHistoryRecord[]>([]);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  useEffect(() => {
    if (!lines[0]?.material_id && materials.length > 0) {
      setLines([{ material_id: String(materials[0].id), quantity: "" }]);
    }
  }, [materials]);
  async function loadHistory() {
    try {
      const res = await fetch("/api/issuances", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.issuances)) {
        setHistory(data.issuances);
      }
    } catch {}
  }
  useEffect(() => {
    loadHistory();
  }, []);
  function addLine() {
    setLines((prev) => [
      ...prev,
      { material_id: materials[0]?.id ? String(materials[0].id) : "", quantity: "" },
    ]);
  }
  function removeLine(index: number) {
    setLines((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  }
  function updateLine(index: number, field: keyof DraftLine, value: string) {
    setLines((prev) => prev.map((row, i) => (i === index ? { ...row, [field]: value } : row)));
  }
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const payload = {
        recipient_id: selectedRecipientId ? Number(selectedRecipientId) : undefined,
        recipient_name: !selectedRecipientId ? customRecipientName.trim() : undefined,
        purpose: purpose.trim(),
        work_location: workLocation.trim(),
        issued_date: issuedDate,
        items: lines.map((l) => ({
          material_id: Number(l.material_id),
          quantity: Number(l.quantity),
        })),
      };
      const res = await fetch("/api/issuances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Không thể cấp vật tư." });
        return;
      }
      setFeedback({
        type: "ok",
        text: data.message || `Đã lập phiếu ${data.code} và trừ tồn kho thành công.`,
      });
      setWorkLocation("");
      setLines([{ material_id: materials[0]?.id ? String(materials[0].id) : "", quantity: "" }]);
      await loadHistory();
      if (onSuccess) onSuccess();
    } catch {
      setFeedback({ type: "err", text: "Lỗi mạng khi gửi phiếu cấp vật tư." });
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-5"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <PackageCheck className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">
              Cấp / Lấy vật tư theo tổ đội & vị trí thi công
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-500">Tự động trừ tổng tồn kho</span>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              Cấp cho tổ đội / người nhận
            </label>
            <select
              value={selectedRecipientId}
              onChange={(e) => setSelectedRecipientId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              <option value="">-- Nhập tên tổ đội mới bên cạnh --</option>
              {recipients.map((r) => (
                <option key={r.id} value={String(r.id)}>
                  {r.full_name} {r.department_or_team ? `(${r.department_or_team})` : ""}
                </option>
              ))}
            </select>
            {!selectedRecipientId && (
              <input
                type="text"
                value={customRecipientName}
                onChange={(e) => setCustomRecipientName(e.target.value)}
                placeholder="VD: Tổ đội Ninh"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            )}
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700">Gói / Hạng mục thi công</label>
            <input
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="VD: Gói Shophouse"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              Vị trí thi công cụ thể
            </label>
            <input
              type="text"
              value={workLocation}
              onChange={(e) => setWorkLocation(e.target.value)}
              placeholder="VD: Shophouse LK7-LK9, trục A-B"
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              Ngày lấy vật tư
            </label>
            <input
              type="date"
              value={issuedDate}
              onChange={(e) => setIssuedDate(e.target.value)}
              required
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Danh sách vật tư lấy
            </span>
            <button
              type="button"
              onClick={addLine}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm loại vật tư
            </button>
          </div>
          <div className="space-y-2.5">
            {lines.map((line, idx) => {
              const selectedMat = materials.find((m) => String(m.id) === line.material_id);
              return (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-12 sm:items-center"
                >
                  <div className="sm:col-span-6">
                    <select
                      value={line.material_id}
                      onChange={(e) => updateLine(idx, "material_id", e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                    >
                      {materials.map((m) => (
                        <option key={m.id} value={String(m.id)}>
                          [{m.code}] {m.name} ({m.unit})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <div className="text-xs text-slate-600">
                      Tồn kho:{" "}
                      <span className="font-semibold text-slate-900">
                        {selectedMat ? `${selectedMat.stock_quantity} ${selectedMat.unit}` : "—"}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 sm:col-span-3">
                    <input
                      type="number"
                      step="any"
                      min="0.001"
                      value={line.quantity}
                      onChange={(e) => updateLine(idx, "quantity", e.target.value)}
                      placeholder="Số lượng lấy"
                      required
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeLine(idx)}
                        className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Xóa dòng"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        {feedback && (
          <div
            className={`rounded-lg px-3.5 py-2.5 text-sm font-medium ${
              feedback.type === "ok"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-red-50 text-red-700 border border-red-200"
            }`}
          >
            {feedback.text}
          </div>
        )}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <PackageCheck className="h-4 w-4" />
            {submitting ? "Đang trừ kho & lưu..." : "Xác nhận cấp & trừ tồn kho"}
          </button>
        </div>
      </form>
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <History className="h-5 w-5 text-slate-700" />
          <h3 className="text-base font-semibold text-slate-900">Lịch sử lấy vật tư</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <th className="py-2.5 pr-4">Mã phiếu</th>
                <th className="py-2.5 pr-4">Ngày lấy</th>
                <th className="py-2.5 pr-4">Tổ đội / Người nhận</th>
                <th className="py-2.5 pr-4">Gói & Vị trí thi công</th>
                <th className="py-2.5">Vật tư & Số lượng đã lấy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    Chưa có lịch sử lấy vật tư nào.
                  </td>
                </tr>
              ) : (
                history.map((rec) => (
                  <tr key={rec.id} className="align-top">
                    <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-800">
                      {rec.code}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap text-slate-700">
                      {new Date(rec.issued_at).toLocaleDateString("vi-VN")}
                    </td>
                    <td className="py-3 pr-4 font-medium text-slate-900">
                      {rec.recipient_name}
                    </td>
                    <td className="py-3 pr-4 text-slate-700">
                      <div className="font-medium text-slate-800">{rec.purpose || "—"}</div>
                      <div className="text-xs text-slate-500">{rec.work_location || "—"}</div>
                    </td>
                    <td className="py-3">
                      <ul className="space-y-1">
                        {rec.items.map((item) => (
                          <li key={item.id} className="text-xs text-slate-800">
                            <span className="font-semibold">{item.material_name}</span>:{" "}
                            <span className="font-semibold text-blue-700">
                              {item.quantity} {item.unit}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}