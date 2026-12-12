"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Users,
  UserPlus,
  CheckSquare,
  Square,
  Save,
  History,
  Calendar,
  MapPin,
  Layers,
  Search,
  RotateCcw,
  Package,
  AlertTriangle,
  CheckCircle2,
  X,
} from "lucide-react";
interface MaterialOption {
  id: number;
  code: string;
  name: string;
  unit: string;
  stock_quantity: number;
}
interface AssignedMaterial {
  id: number;
  recipient_id: number;
  material_id: number;
  material_code: string;
  material_name: string;
  unit: string;
  stock_quantity: number;
}
interface ConstructionTeam {
  id: number;
  full_name: string;
  phone?: string | null;
  department_or_team?: string | null;
  note?: string | null;
  assigned_materials: AssignedMaterial[];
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
export default function MaterialIssuancePanel({
  materials,
  onSuccess,
}: {
  materials: MaterialOption[];
  recipients?: unknown[];
  onSuccess?: () => void;
}) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [teams, setTeams] = useState<ConstructionTeam[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [showCreateForm, setShowCreateForm] = useState<boolean>(false);
  const [editingMaterials, setEditingMaterials] = useState<boolean>(false);
  const [materialSearch, setMaterialSearch] = useState<string>("");
  const [newTeamName, setNewTeamName] = useState<string>("");
  const [newPackageName, setNewPackageName] = useState<string>("Gói Shophouse");
  const [newLocation, setNewLocation] = useState<string>("");
  const [selectedMatIds, setSelectedMatIds] = useState<number[]>([]);
  const [issuedDate, setIssuedDate] = useState<string>(todayStr);
  const [purpose, setPurpose] = useState<string>("");
  const [workLocation, setWorkLocation] = useState<string>("");
  const [dailyQuantities, setDailyQuantities] = useState<Record<number, string>>({});
  const [history, setHistory] = useState<IssuanceHistoryRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const createBoxRef = useRef<HTMLFormElement | null>(null);
  const editBoxRef = useRef<HTMLDivElement | null>(null);
  function closePopups() {
    setShowCreateForm(false);
    setEditingMaterials(false);
    setMaterialSearch("");
  }
  useEffect(() => {
    if (!showCreateForm && !editingMaterials) return;
    function handleOutsideClick(e: MouseEvent) {
      const target = e.target as Node;
      if (showCreateForm && createBoxRef.current && !createBoxRef.current.contains(target)) {
        setShowCreateForm(false);
        setMaterialSearch("");
      }
      if (editingMaterials && editBoxRef.current && !editBoxRef.current.contains(target)) {
        setEditingMaterials(false);
        setMaterialSearch("");
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        closePopups();
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [showCreateForm, editingMaterials]);
  async function loadTeams(keepSelectedId?: number) {
    try {
      const res = await fetch("/api/teams", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.teams)) {
        setTeams(data.teams);
        const targetId = keepSelectedId ?? selectedTeamId ?? data.teams[0]?.id ?? null;
        if (targetId) {
          const found = data.teams.find((t: ConstructionTeam) => t.id === targetId) || data.teams[0];
          setSelectedTeamId(found.id);
          setPurpose(found.department_or_team || "");
          setWorkLocation(found.note || "");
          setSelectedMatIds(found.assigned_materials.map((m: AssignedMaterial) => Number(m.material_id)));
          loadHistory(found.id);
        }
      }
    } catch {}
  }
  async function loadHistory(teamId?: number | null) {
    try {
      const url = teamId ? `/api/issuances?recipient_id=${teamId}` : "/api/issuances";
      const res = await fetch(url, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.issuances)) {
        setHistory(data.issuances);
      }
    } catch {}
  }
  function selectTeam(team?: ConstructionTeam) {
    if (!team) return;
    setSelectedTeamId(team.id);
    setPurpose(team.department_or_team || "");
    setWorkLocation(team.note || "");
    setSelectedMatIds(team.assigned_materials.map((m) => Number(m.material_id)));
    setDailyQuantities({});
    closePopups();
    setFeedback(null);
    loadHistory(team.id);
  }
  useEffect(() => {
    loadTeams();
  }, []);
  function toggleMaterialChoice(matId: number) {
    setSelectedMatIds((prev) =>
      prev.includes(matId) ? prev.filter((id) => id !== matId) : [...prev, matId]
    );
  }
  const filteredMaterials = useMemo(() => {
    const q = materialSearch.trim().toLowerCase();
    if (!q) return materials;
    return materials.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        m.unit.toLowerCase().includes(q)
    );
  }, [materials, materialSearch]);
  const activeItemsCount = useMemo(() => {
    return Object.values(dailyQuantities).filter((v) => Number(v) > 0).length;
  }, [dailyQuantities]);
  async function handleCreateTeam(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setLoading(true);
    try {
      const res = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          team_name: newTeamName,
          package_name: newPackageName,
          default_location: newLocation,
          material_ids: selectedMatIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Không tạo được tổ đội." });
        return;
      }
      setNewTeamName("");
      setNewLocation("");
      closePopups();
      setFeedback({ type: "ok", text: data.message });
      await loadTeams(Number(data.id));
    } catch {
      setFeedback({ type: "err", text: "Lỗi kết nối khi tạo tổ đội." });
    } finally {
      setLoading(false);
    }
  }
  async function handleSaveAssignedMaterials() {
    if (!selectedTeamId) return;
    setFeedback(null);
    setLoading(true);
    try {
      const res = await fetch("/api/teams", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient_id: selectedTeamId,
          material_ids: selectedMatIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Không cập nhật được vật tư tổ đội." });
        return;
      }
      closePopups();
      setFeedback({ type: "ok", text: data.message });
      await loadTeams(selectedTeamId);
    } catch {
      setFeedback({ type: "err", text: "Lỗi kết nối." });
    } finally {
      setLoading(false);
    }
  }
  async function handleSaveDailyIssue(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTeamId) return;
    setFeedback(null);
    const items = Object.entries(dailyQuantities)
      .map(([matId, qty]) => ({
        material_id: Number(matId),
        quantity: Number(qty),
      }))
      .filter((it) => Number.isFinite(it.quantity) && it.quantity > 0);
    if (!items.length) {
      setFeedback({ type: "err", text: "Nhập số lượng ít nhất 1 loại vật tư cấp hôm nay." });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/issuances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient_id: selectedTeamId,
          purpose,
          work_location: workLocation,
          issued_date: issuedDate,
          items,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", text: data.error || "Không lưu được số lượng cấp." });
        return;
      }
      setDailyQuantities({});
      setFeedback({ type: "ok", text: data.message });
      await loadTeams(selectedTeamId);
      await loadHistory(selectedTeamId);
      if (onSuccess) onSuccess();
    } catch {
      setFeedback({ type: "err", text: "Lỗi mạng khi lưu số lượng cấp." });
    } finally {
      setLoading(false);
    }
  }
  const activeTeam = teams.find((t) => t.id === selectedTeamId);
  const renderMaterialPicker = () => (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="relative flex-1">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={materialSearch}
            onChange={(e) => setMaterialSearch(e.target.value)}
            placeholder="Tìm vật tư..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <span className="text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-full px-2.5 py-1">
          {selectedMatIds.length} đã chọn
        </span>
      </div>
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3 max-h-44 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2">
        {filteredMaterials.length === 0 ? (
          <div className="col-span-full py-3 text-center text-xs text-slate-400">
            Không có vật tư khớp.
          </div>
        ) : (
          filteredMaterials.map((m) => {
            const checked = selectedMatIds.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => toggleMaterialChoice(m.id)}
                className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                  checked
                    ? "border-blue-500 bg-blue-50 text-blue-950 font-semibold"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  {checked ? (
                    <CheckSquare className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                  ) : (
                    <Square className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  )}
                  <span className="truncate">{m.name}</span>
                </span>
                <span className="shrink-0 text-[11px] text-slate-400">{m.unit}</span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-blue-600" />
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800">Tổ đội thi công</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              const next = !showCreateForm;
              closePopups();
              if (next) {
                setSelectedMatIds([]);
                setShowCreateForm(true);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Tạo tổ đội mới
          </button>
        </div>
        {showCreateForm && (
          <form
            ref={createBoxRef}
            onSubmit={handleCreateTeam}
            className="rounded-xl border border-blue-200 bg-blue-50/40 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">Tạo tổ đội thi công mới</span>
              <button
                type="button"
                onClick={closePopups}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 cursor-pointer"
                title="Đóng"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
              <input
                type="text"
                required
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                placeholder="Tên tổ đội (VD: Tổ đội Ninh)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
              <input
                type="text"
                value={newPackageName}
                onChange={(e) => setNewPackageName(e.target.value)}
                placeholder="Gói thi công (VD: Gói Shophouse)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
              <input
                type="text"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                placeholder="Vị trí mặc định (VD: LK7 - LK12)"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
            {renderMaterialPicker()}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closePopups}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                Lưu tổ đội
              </button>
            </div>
          </form>
        )}
        <div className="flex flex-wrap gap-2">
          {teams.length === 0 ? (
            <div className="w-full rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-400">
              Chưa có tổ đội nào. Bấm "Tạo tổ đội mới" để thêm.
            </div>
          ) : (
            teams.map((t) => {
              const active = t.id === selectedTeamId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectTeam(t)}
                  className={`rounded-xl border px-3.5 py-2 text-left transition cursor-pointer ${
                    active
                      ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                      : "border-slate-200 bg-slate-50/80 text-slate-800 hover:bg-white"
                  }`}
                >
                  <div className="text-sm font-bold leading-tight">{t.full_name}</div>
                  <div className={`mt-0.5 text-[11px] ${active ? "text-blue-100" : "text-slate-500"}`}>
                    {t.department_or_team || "Gói chung"} • {t.assigned_materials.length} vật tư
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
      {activeTeam && (
        <form
          onSubmit={handleSaveDailyIssue}
          className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-emerald-600" />
              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
                Cấp vật tư hôm nay — <span className="text-blue-600">{activeTeam.full_name}</span>
              </h3>
            </div>
            <div className="flex items-center gap-2">
              {activeItemsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setDailyQuantities({})}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Xóa số
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const next = !editingMaterials;
                  closePopups();
                  if (next) {
                    setSelectedMatIds(activeTeam.assigned_materials.map((m) => Number(m.material_id)));
                    setEditingMaterials(true);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Chọn vật tư tổ dùng
              </button>
            </div>
          </div>
          {editingMaterials && (
            <div
              ref={editBoxRef}
              className="rounded-xl border border-amber-200 bg-amber-50/40 p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  Vật tư sử dụng của {activeTeam.full_name}
                </span>
                <button
                  type="button"
                  onClick={closePopups}
                  className="rounded-md p-1 text-slate-400 hover:bg-amber-200/50 hover:text-slate-700 cursor-pointer"
                  title="Đóng"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {renderMaterialPicker()}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={closePopups}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={handleSaveAssignedMaterials}
                  disabled={loading}
                  className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Cập nhật vật tư
                </button>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-600 mb-1">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                Ngày cấp
              </label>
              <input
                type="date"
                required
                value={issuedDate}
                onChange={(e) => setIssuedDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-600 mb-1">
                <Layers className="h-3.5 w-3.5 text-slate-400" />
                Gói thi công
              </label>
              <input
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="VD: Gói Shophouse"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="flex items-center gap-1 text-xs font-semibold text-slate-600 mb-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                Vị trí thi công hôm nay
              </label>
              <input
                type="text"
                required
                value={workLocation}
                onChange={(e) => setWorkLocation(e.target.value)}
                placeholder="VD: Shophouse LK8, tầng 1"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2.5 px-3.5">Vật tư</th>
                  <th className="py-2.5 px-3.5">Đơn vị</th>
                  <th className="py-2.5 px-3.5">Tồn kho</th>
                  <th className="py-2.5 px-3.5 w-44">Số lượng cấp hôm nay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeTeam.assigned_materials.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 px-3.5 text-center text-xs text-slate-400">
                      Chưa chọn vật tư cho tổ này. Bấm "Chọn vật tư tổ dùng" ở góc trên.
                    </td>
                  </tr>
                ) : (
                  activeTeam.assigned_materials.map((item) => {
                    const liveMat = materials.find((m) => Number(m.id) === Number(item.material_id));
                    const stock = Number(liveMat ? liveMat.stock_quantity : item.stock_quantity);
                    const rawVal = dailyQuantities[item.material_id] || "";
                    const numVal = Number(rawVal);
                    const overStock = numVal > stock;
                    return (
                      <tr key={item.material_id} className={numVal > 0 ? "bg-blue-50/30" : ""}>
                        <td className="py-2.5 px-3.5 font-semibold text-slate-900">
                          {item.material_name}
                        </td>
                        <td className="py-2.5 px-3.5 text-slate-600">{item.unit}</td>
                        <td className="py-2.5 px-3.5">
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 text-xs font-semibold ${
                              stock <= 0 ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-800"
                            }`}
                          >
                            {stock} {item.unit}
                          </span>
                        </td>
                        <td className="py-2 px-3.5">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            placeholder="0"
                            value={rawVal}
                            onChange={(e) =>
                              setDailyQuantities((prev) => ({
                                ...prev,
                                [item.material_id]: e.target.value,
                              }))
                            }
                            className={`w-full rounded-lg border px-3 py-1.5 text-sm font-bold focus:outline-none ${
                              overStock
                                ? "border-red-400 bg-red-50 text-red-700"
                                : numVal > 0
                                ? "border-blue-400 bg-white text-blue-700"
                                : "border-slate-300 bg-white text-slate-900 focus:border-blue-500"
                            }`}
                          />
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
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold ${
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
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Đã nhập <strong className="text-slate-800">{activeItemsCount}</strong> loại vật tư
            </span>
            <button
              type="submit"
              disabled={loading || activeTeam.assigned_materials.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition cursor-pointer disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {loading ? "Đang lưu..." : "Lưu cấp hôm nay"}
            </button>
          </div>
        </form>
      )}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-slate-700" />
          <h3 className="text-sm font-bold uppercase tracking-wide text-slate-800">
            Lịch sử cấp vật tư {activeTeam ? `• ${activeTeam.full_name}` : ""}
          </h3>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-3.5">Ngày cấp</th>
                <th className="py-2.5 px-3.5">Gói & Vị trí</th>
                <th className="py-2.5 px-3.5">Vật tư & Số lượng đã lấy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-6 px-3.5 text-center text-xs text-slate-400">
                    Chưa có lịch sử cấp vật tư cho tổ đội này.
                  </td>
                </tr>
              ) : (
                history.map((rec) => (
                  <tr key={rec.id} className="align-top hover:bg-slate-50/50">
                    <td className="py-3 px-3.5 whitespace-nowrap font-bold text-slate-800 text-xs">
                      {new Date(rec.issued_at).toLocaleDateString("vi-VN")}
                    </td>
                    <td className="py-3 px-3.5 text-slate-700">
                      <div className="text-xs font-bold text-slate-800">{rec.purpose || "—"}</div>
                      <div className="text-xs text-slate-500">{rec.work_location || "—"}</div>
                    </td>
                    <td className="py-3 px-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {rec.items.map((item) => (
                          <span
                            key={item.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-100 bg-blue-50/70 px-2.5 py-1 text-xs text-slate-800"
                          >
                            <span>{item.material_name}:</span>
                            <strong className="text-blue-700">
                              {item.quantity} {item.unit}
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
      </div>
    </div>
  );
}