"use client";
import React, { useEffect, useState } from "react";
import { Users, UserPlus, CheckSquare, Square, Save, History, Calendar, MapPin, Layers } from "lucide-react";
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
          selectTeam(data.teams.find((t: ConstructionTeam) => t.id === targetId) || data.teams[0]);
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
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">Tổ đội thi công</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowCreateForm((v) => !v);
              setSelectedMatIds([]);
              setFeedback(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <UserPlus className="h-3.5 w-3.5" />
            {showCreateForm ? "Đóng form tạo tổ đội" : "Tạo tổ đội mới"}
          </button>
        </div>
        {showCreateForm && (
          <form onSubmit={handleCreateTeam} className="rounded-lg border border-blue-200 bg-blue-50/40 p-4 space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tên tổ đội thi công</label>
                <input
                  type="text"
                  required
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="VD: Tổ đội Ninh"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Gói thi công</label>
                <input
                  type="text"
                  value={newPackageName}
                  onChange={(e) => setNewPackageName(e.target.value)}
                  placeholder="VD: Gói Shophouse"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Vị trí thi công mặc định</label>
                <input
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  placeholder="VD: Shophouse LK7 - LK12"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-700 mb-2">
                Chọn các loại vật tư tổ đội này sử dụng:
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-52 overflow-y-auto rounded-lg border border-slate-200 bg-white p-3">
                {materials.map((m) => {
                  const checked = selectedMatIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMaterialChoice(m.id)}
                      className={`flex items-center gap-2 rounded-md border px-2.5 py-2 text-left text-xs ${
                        checked
                          ? "border-blue-500 bg-blue-50 text-blue-900 font-medium"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-blue-600" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <span className="truncate">
                        {m.name} ({m.unit})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Save className="h-3.5 w-3.5" />
                Lưu tổ đội & danh sách vật tư
              </button>
            </div>
          </form>
        )}
        <div className="flex flex-wrap gap-2">
          {teams.length === 0 ? (
            <div className="text-sm text-slate-500">Chưa có tổ đội nào. Bấm "Tạo tổ đội mới" để bắt đầu.</div>
          ) : (
            teams.map((t) => {
              const active = t.id === selectedTeamId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectTeam(t)}
                  className={`rounded-lg border px-3.5 py-2 text-left transition ${
                    active
                      ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                      : "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
                  }`}
                >
                  <div className="text-sm font-semibold">{t.full_name}</div>
                  <div className={`text-[11px] ${active ? "text-blue-100" : "text-slate-500"}`}>
                    {t.department_or_team || "Chưa ghi gói"} • {t.assigned_materials.length} vật tư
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
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Cấp vật tư ngày cho: <span className="text-blue-600">{activeTeam.full_name}</span>
              </h3>
              <p className="text-xs text-slate-500">
                Nhập số lượng lấy trong ngày vào ô tương ứng bên dưới, hệ thống tự trừ tồn kho tổng và lưu theo ngày.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingMaterials((v) => !v)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {editingMaterials ? "Xong chọn vật tư" : "+ Thêm / bớt loại vật tư cho tổ này"}
            </button>
          </div>
          {editingMaterials && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3.5 space-y-3">
              <div className="text-xs font-semibold text-slate-800">
                Tích chọn các loại vật tư {activeTeam.full_name} được phép lấy:
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-48 overflow-y-auto bg-white p-2.5 rounded border border-slate-200">
                {materials.map((m) => {
                  const checked = selectedMatIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleMaterialChoice(m.id)}
                      className={`flex items-center gap-2 rounded border px-2.5 py-1.5 text-left text-xs ${
                        checked ? "border-blue-500 bg-blue-50 text-blue-900 font-medium" : "border-slate-200 text-slate-700"
                      }`}
                    >
                      {checked ? <CheckSquare className="h-4 w-4 text-blue-600" /> : <Square className="h-4 w-4 text-slate-400" />}
                      <span className="truncate">{m.name} ({m.unit})</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveAssignedMaterials}
                  disabled={loading}
                  className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Cập nhật danh sách vật tư
                </button>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label className="flex items-center gap-1 text-xs font-medium text-slate-700 mb-1">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                Ngày cấp
              </label>
              <input
                type="date"
                required
                value={issuedDate}
                onChange={(e) => setIssuedDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="flex items-center gap-1 text-xs font-medium text-slate-700 mb-1">
                <Layers className="h-3.5 w-3.5 text-slate-400" />
                Gói thi công
              </label>
              <input
                type="text"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="VD: Gói Shophouse"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="flex items-center gap-1 text-xs font-medium text-slate-700 mb-1">
                <MapPin className="h-3.5 w-3.5 text-slate-400" />
                Vị trí thi công hôm nay
              </label>
              <input
                type="text"
                required
                value={workLocation}
                onChange={(e) => setWorkLocation(e.target.value)}
                placeholder="VD: Shophouse LK8, tầng 1"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="py-2.5 px-3">Loại vật tư tổ đội dùng</th>
                  <th className="py-2.5 px-3">Đơn vị</th>
                  <th className="py-2.5 px-3">Tồn kho tổng</th>
                  <th className="py-2.5 px-3 w-44">Số lượng cấp hôm nay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeTeam.assigned_materials.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-5 px-3 text-center text-slate-500 text-xs">
                      Tổ đội này chưa chọn loại vật tư nào. Bấm "+ Thêm / bớt loại vật tư cho tổ này" ở góc trên để chọn.
                    </td>
                  </tr>
                ) : (
                  activeTeam.assigned_materials.map((item) => {
                    const liveMat = materials.find((m) => Number(m.id) === Number(item.material_id));
                    const stock = liveMat ? liveMat.stock_quantity : item.stock_quantity;
                    return (
                      <tr key={item.material_id}>
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          [{item.material_code}] {item.material_name}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{item.unit}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">
                          {stock} {item.unit}
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            placeholder="0"
                            value={dailyQuantities[item.material_id] || ""}
                            onChange={(e) =>
                              setDailyQuantities((prev) => ({
                                ...prev,
                                [item.material_id]: e.target.value,
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-blue-700 focus:border-blue-500 focus:outline-none"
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
              disabled={loading || activeTeam.assigned_materials.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {loading ? "Đang lưu..." : "Lưu số lượng cấp hôm nay & trừ kho"}
            </button>
          </div>
        </form>
      )}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <History className="h-5 w-5 text-slate-700" />
          <h3 className="text-base font-semibold text-slate-900">
            Lịch sử cấp vật tư theo ngày {activeTeam ? `(${activeTeam.full_name})` : ""}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <th className="py-2.5 pr-4">Ngày cấp</th>
                <th className="py-2.5 pr-4">Tổ đội</th>
                <th className="py-2.5 pr-4">Gói & Vị trí thi công</th>
                <th className="py-2.5">Số lượng vật tư đã lấy hôm đó</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    Chưa có lịch sử cấp vật tư cho tổ đội này.
                  </td>
                </tr>
              ) : (
                history.map((rec) => (
                  <tr key={rec.id} className="align-top">
                    <td className="py-3 pr-4 whitespace-nowrap font-semibold text-slate-800">
                      {new Date(rec.issued_at).toLocaleDateString("vi-VN")}
                    </td>
                    <td className="py-3 pr-4 font-medium text-slate-900">{rec.recipient_name}</td>
                    <td className="py-3 pr-4 text-slate-700">
                      <div className="font-medium">{rec.purpose || "—"}</div>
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