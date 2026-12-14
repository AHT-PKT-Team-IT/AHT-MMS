import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import { formatDate, todayDateOnly } from "@/lib/dates";

export type ReportKind = "equipment" | "maintenance" | "incidents" | "workload";

type Sheet = { title: string; columns: { header: string; key: string; width?: number }[]; rows: Record<string, unknown>[] };

export async function buildReport(kind: ReportKind, range: { from?: Date; to?: Date } = {}): Promise<Sheet> {
  const created = range.from || range.to ? { gte: range.from, lte: range.to } : undefined;
  switch (kind) {
    case "equipment": {
      const rows = await prisma.equipment.findMany({ include: { category: true, location: true }, orderBy: { code: "asc" } });
      return {
        title: "Thiết bị",
        columns: [
          { header: "Mã", key: "code", width: 16 },
          { header: "Tên", key: "name", width: 32 },
          { header: "Loại", key: "category", width: 20 },
          { header: "Vị trí", key: "location", width: 22 },
          { header: "Serial", key: "serial", width: 20 },
          { header: "IP", key: "ip", width: 16 },
          { header: "Trạng thái", key: "status", width: 18 },
          { header: "Hết bảo hành", key: "warranty", width: 14 },
        ],
        rows: rows.map((e) => ({
          code: e.code, name: e.name, category: e.category.name, location: e.location.name,
          serial: e.serialNumber ?? "", ip: e.ipAddress ?? "", status: e.status, warranty: formatDate(e.warrantyExpiry),
        })),
      };
    }
    case "maintenance": {
      const today = todayDateOnly();
      const plans = await prisma.maintenancePlan.findMany({
        where: { status: { not: "Retired" } },
        include: { equipment: true, _count: { select: { workOrders: { where: { status: "Completed" } } } } },
        orderBy: { nextDueDate: "asc" },
      });
      return {
        title: "Bảo trì",
        columns: [
          { header: "Thiết bị", key: "eq", width: 16 },
          { header: "Kế hoạch", key: "name", width: 32 },
          { header: "Chu kỳ", key: "freq", width: 14 },
          { header: "Lần cuối", key: "last", width: 14 },
          { header: "Kế tiếp", key: "next", width: 14 },
          { header: "Tình trạng", key: "state", width: 14 },
          { header: "Số lần hoàn thành", key: "done", width: 18 },
        ],
        rows: plans.map((p) => ({
          eq: p.equipment.code, name: p.name, freq: `${p.frequencyValue} ${p.frequencyType}`,
          last: formatDate(p.lastMaintenanceDate), next: formatDate(p.nextDueDate),
          state: p.status !== "Active" ? p.status : p.nextDueDate < today ? "Quá hạn" : "Đúng hạn",
          done: p._count.workOrders,
        })),
      };
    }
    case "incidents": {
      const rows = await prisma.incident.findMany({
        where: created ? { createdAt: created } : {},
        include: { equipment: { include: { location: true } }, reportedBy: true },
        orderBy: { createdAt: "desc" },
      });
      return {
        title: "Sự cố",
        columns: [
          { header: "Mã", key: "code", width: 18 },
          { header: "Thiết bị", key: "eq", width: 16 },
          { header: "Khu vực", key: "loc", width: 20 },
          { header: "Tiêu đề", key: "title", width: 36 },
          { header: "Mức độ", key: "priority", width: 12 },
          { header: "Trạng thái", key: "status", width: 14 },
          { header: "Người báo", key: "reporter", width: 22 },
          { header: "Ngày tạo", key: "created", width: 14 },
        ],
        rows: rows.map((i) => ({
          code: i.code, eq: i.equipment.code, loc: i.equipment.location.name, title: i.title, priority: i.priority,
          status: i.status, reporter: i.reportedBy.fullName, created: formatDate(i.createdAt),
        })),
      };
    }
    case "workload": {
      const techs = await prisma.technician.findMany({ include: { user: true, workOrders: { where: created ? { createdAt: created } : {} } } });
      const today = todayDateOnly();
      return {
        title: "Khối lượng KTV",
        columns: [
          { header: "Mã NV", key: "code", width: 12 },
          { header: "Họ tên", key: "name", width: 26 },
          { header: "Đang mở", key: "open", width: 12 },
          { header: "Hoàn thành", key: "done", width: 12 },
          { header: "Đúng hạn", key: "ontime", width: 12 },
          { header: "Quá hạn (đang mở)", key: "overdue", width: 18 },
          { header: "Tỷ lệ đúng hạn", key: "rate", width: 16 },
        ],
        rows: techs.map((t) => {
          const done = t.workOrders.filter((w) => w.status === "Completed");
          const ontime = done.filter((w) => !w.dueDate || (w.completedAt && w.completedAt.getTime() <= w.dueDate.getTime() + 86_400_000));
          const open = t.workOrders.filter((w) => ["Pending", "Assigned", "InProgress", "OnHold"].includes(w.status));
          return {
            code: t.employeeCode, name: t.user.fullName, open: open.length, done: done.length, ontime: ontime.length,
            overdue: open.filter((w) => w.dueDate && w.dueDate < today).length,
            rate: done.length ? `${Math.round((ontime.length / done.length) * 100)}%` : "—",
          };
        }),
      };
    }
  }
}

export async function toExcel(sheet: Sheet): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "MMS";
  const ws = wb.addWorksheet(sheet.title);
  ws.columns = sheet.columns;
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF172B4D" } };
  ws.addRows(sheet.rows);
  ws.views = [{ state: "frozen", ySplit: 1 }];
  return Buffer.from(await wb.xlsx.writeBuffer());
}
