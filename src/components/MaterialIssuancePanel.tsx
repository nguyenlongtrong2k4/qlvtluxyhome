"use client";
import React, { useEffect, useMemo, useState } from "react";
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
    setEditingMaterials(false);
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
      setMaterialSearch("");
      setShowCreateForm(false);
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
      setEditingMaterials(false);
      setMaterialSearch("");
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
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={materialSearch}
            onChange={(e) => setMaterialSearch(e.target.value)}
            placeholder="Tìm nhanh theo tên hoặc mã vật tư..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <span className="text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-full px-2.5 py-1">
          Đã chọn: {selectedMatIds.length} loại
        </span>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-52 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2.5">
        {filteredMaterials.length === 0 ? (
          <div className="col-span-full py-4 text-center text-xs text-slate-400">
            Không tìm thấy vật tư phù hợp.
          </div>
        ) : (
          filteredMaterials.map((m) => {
            const checked = selectedMatIds.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => toggleMaterialChoice(m.id)}
                className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition ${
                  checked
                    ? "border-blue-500 bg-blue-50/90 text-blue-950 font-semibold shadow-2xs"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {checked ? (
                    <CheckSquare className="h-4 w-4 shrink-0 text-blue-600" />
                  ) : (
                    <Square className="h-4 w-4 shrink-0 text-slate-400" />
                  )}
                  <span className="truncate">
                    {m.name} <span className="text-slate-400 font-normal">({m.unit})</span>
                  </span>
                </span>
                <span className="shrink-0 text-[11px] font-medium text-slate-500">
                  Tồn: {m.stock_quantity}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Danh sách tổ đội thi công</h2>
              <p className="text-xs text-slate-500">Chọn tổ đội để nhập số lượng vật tư cấp hôm nay</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowCreateForm((v) => !v);
              setSelectedMatIds([]);
              setMaterialSearch("");
              setFeedback(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" />
            {showCreateForm ? "Đóng form tạo tổ đội" : "Tạo tổ đội mới"}
          </button>
        </div>
        {showCreateForm && (
          <form
            onSubmit={handleCreateTeam}
            className="rounded-xl border border-blue-200/80 bg-gradient-to-b from-blue-50/60 to-white p-4 space-y-4"
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tên tổ đội thi công</label>
                <input
                  type="text"
                  required
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="VD: Tổ đội Ninh"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Gói thi công</label>
                <input
                  type="text"
                  value={newPackageName}
                  onChange={(e) => setNewPackageName(e.target.value)}
                  placeholder="VD: Gói Shophouse"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Vị trí thi công mặc định</label>
                <input
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="VD: Shophouse LK7 - LK12"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
            {renderMaterialPicker()}
            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition cursor-pointer disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" />
                Lưu tổ đội & vật tư
              </button>
            </div>
          </form>
        )}
        <div className="flex flex-wrap gap-2.5">
          {teams.length === 0 ? (
            <div className="w-full rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm text-slate-400">
              Chưa có tổ đội nào. Bấm "Tạo tổ đội mới" để thêm tổ đội thi công.
            </div>
          ) : (
            teams.map((t) => {
              const active = t.id === selectedTeamId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectTeam(t)}
                  className={`group rounded-xl border px-4 py-2.5 text-left transition cursor-pointer ${
                    active
                      ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                      : "border-slate-200 bg-slate-50/70 text-slate-800 hover:border-slate-300 hover:bg-white"
                  }`}
                >
                  <div className="text-sm font-bold leading-snug">{t.full_name}</div>
                  <div className={`mt-0.5 flex items-center gap-2 text-[11px] ${active ? "text-blue-100" : "text-slate-500"}`}>
                    <span>{t.department_or_team || "Chưa ghi gói"}</span>
                    <span>•</span>
                    <span className="font-medium">{t.assigned_materials.length} vật tư</span>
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
          className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Package className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Cấp vật tư cho <span className="text-blue-600">{activeTeam.full_name}</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Điền số lượng cấp trong ngày vào từng loại vật tư, hệ thống tự trừ tồn kho tổng và lưu theo ngày
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {activeItemsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setDailyQuantities({})}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Xóa số đã nhập
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditingMaterials((v) => !v);
                  setMaterialSearch("");
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {editingMaterials ? "Xong chọn vật tư" : "Chỉnh danh sách vật tư"}
              </button>
            </div>
          </div>
          {editingMaterials && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 space-y-3">
              <div className="text-xs font-bold text-slate-800">
                Chọn danh sách vật tư áp dụng cho {activeTeam.full_name}:
              </div>
              {renderMaterialPicker()}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveAssignedMaterials}
                  disabled={loading}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Cập nhật danh sách vật tư
                </button>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 gap-3.5 rounded-xl bg-slate-50/80 border border-slate-200/70 p-3.5 md:grid-cols-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                <Calendar className="h-3.5 w-3.5 text-blue-600" />
                Ngày cấp
              </label>
              <input
                type="date"
                required
                value={issuedDate}
                onChange={(e) => setIssuedDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                <Layers className="h-3.5 w-3.5 text-blue-600" />
                Gói thi công
              </label>
              <input
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="VD: Gói Shophouse"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                <MapPin className="h-3.5 w-3.5 text-blue-600" />
                Vị trí thi công hôm nay
              </label>
              <input
                type="text"
                required
                value={workLocation}
                onChange={(e) => setWorkLocation(e.target.value)}
                placeholder="VD: Shophouse LK8, tầng 1"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-3 px-4">Vật tư</th>
                  <th className="py-3 px-4">Đơn vị</th>
                  <th className="py-3 px-4">Tồn kho tổng</th>
                  <th className="py-3 px-4 w-48">Số lượng cấp hôm nay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeTeam.assigned_materials.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-7 px-4 text-center text-xs text-slate-400">
                      Tổ đội này chưa có loại vật tư nào. Bấm "Chỉnh danh sách vật tư" để thêm.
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
                      <tr
                        key={item.material_id}
                        className={`transition ${numVal > 0 ? "bg-blue-50/30" : "hover:bg-slate-50/60"}`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900">{item.material_name}</div>
                          <div className="text-[11px] font-mono text-slate-400">{item.material_code}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-600">{item.unit}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${
                              stock <= 0
                                ? "bg-red-50 text-red-700"
                                : "bg-slate-100 text-slate-800"
                            }`}
                          >
                            {stock} {item.unit}
                          </span>
                        </td>
                        <td className="py-2.5 px-4">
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
                                ? "border-red-400 bg-red-50 text-red-700 focus:border-red-500"
                                : numVal > 0
                                ? "border-blue-400 bg-white text-blue-700 focus:border-blue-500"
                                : "border-slate-300 bg-white text-slate-900 focus:border-blue-500"
                            }`}
                          />
                          {overStock && (
                            <div className="mt-1 text-[11px] font-medium text-red-600">
                              Vượt tồn kho ({stock})
                            </div>
                          )}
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
              className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium ${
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
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-slate-500">
              Đang nhập số lượng cho <strong className="text-slate-800">{activeItemsCount}</strong> loại vật tư
            </span>
            <button
              type="submit"
              disabled={loading || activeTeam.assigned_materials.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition cursor-pointer disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {loading ? "Đang lưu & trừ kho..." : "Lưu số lượng cấp hôm nay"}
            </button>
          </div>
        </form>
      )}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <History className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Lịch sử cấp vật tư theo ngày {activeTeam ? `• ${activeTeam.full_name}` : ""}
            </h3>
            <p className="text-xs text-slate-500">Chi tiết số lượng đã lấy theo từng ngày và vị trí thi công</p>
          </div>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-3 px-4">Ngày cấp</th>
                <th className="py-3 px-4">Tổ đội</th>
                <th className="py-3 px-4">Gói & Vị trí thi công</th>
                <th className="py-3 px-4">Vật tư & Số lượng đã lấy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 px-4 text-center text-xs text-slate-400">
                    Chưa có lịch sử cấp vật tư cho tổ đội này.
                  </td>
                </tr>
              ) : (
                history.map((rec) => (
                  <tr key={rec.id} className="align-top hover:bg-slate-50/50">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-800">
                        {new Date(rec.issued_at).toLocaleDateString("vi-VN")}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">{rec.recipient_name}</td>
                    <td className="py-3.5 px-4 text-slate-700">
                      <div className="font-semibold text-slate-800">{rec.purpose || "—"}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{rec.work_location || "—"}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {rec.items.map((item) => (
                          <span
                            key={item.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-100 bg-blue-50/70 px-2.5 py-1 text-xs text-slate-800"
                          >
                            <span className="font-medium">{item.material_name}:</span>
                            <span className="font-bold text-blue-700">
                              {item.quantity} {item.unit}
                            </span>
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