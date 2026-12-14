"use client";

import { useRouter } from "next/navigation";
import { api } from "@/components/client";

export function PlanActions({ id, status, equipmentId, name, hasCycleWo, canManage }: { id: number; status: string; equipmentId: number; name: string; hasCycleWo: boolean; canManage: boolean }) {
  const router = useRouter();
  if (!canManage || status === "Retired") return null;

  async function setStatus(s: string) {
    if (!confirm(s === "Paused" ? "Tạm dừng kế hoạch? Kế hoạch tạm dừng không sinh cảnh báo." : "Kích hoạt lại kế hoạch?")) return;
    const r = await api(`/api/maintenance-plans/${id}`, "PATCH", { status: s });
    if (r.error) alert(r.error);
    router.refresh();
  }
  async function createWo() {
    const r = await api<{ id: number }>("/api/work-orders", "POST", { equipmentId, planId: id, title: name, type: "Preventive", priority: "Medium" });
    if (r.error) return alert(r.error);
    router.push(`/maintenance/work-orders/${r.data!.id}`);
  }

  return (
    <div className="flex gap-1 justify-end">
      {status === "Active" && !hasCycleWo && <button className="btn-primary btn-sm" onClick={createWo}>Tạo WO</button>}
      {status === "Active" && <button className="btn-secondary btn-sm" onClick={() => setStatus("Paused")}>Tạm dừng</button>}
      {status === "Paused" && <button className="btn-secondary btn-sm" onClick={() => setStatus("Active")}>Kích hoạt</button>}
    </div>
  );
}
