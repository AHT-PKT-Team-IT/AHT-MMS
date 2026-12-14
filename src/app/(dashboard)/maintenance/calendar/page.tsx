import Link from "next/link";
import clsx from "clsx";
import { pageUser, num, type SP } from "@/lib/page-auth";
import { toLocalDateString } from "@/lib/dates";
import { calendarMonth } from "@/services/plan.service";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Lịch bảo trì" };

const WD = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

export default async function CalendarPage({ searchParams }: { searchParams: SP }) {
  await pageUser("plan:view");
  const today = toLocalDateString();
  const year = num(searchParams.y) ?? Number(today.slice(0, 4));
  const month = Math.min(12, num(searchParams.m) ?? Number(today.slice(5, 7)));
  const byDay = await calendarMonth(year, month);

  const first = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // Thứ Hai đầu tuần
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  const prev = month === 1 ? { y: year - 1, m: 12 } : { y: year, m: month - 1 };
  const next = month === 12 ? { y: year + 1, m: 1 } : { y: year, m: month + 1 };

  return (
    <>
      <PageHeader
        title={`Lịch bảo trì – Tháng ${month}/${year}`}
        crumbs={[{ label: "Bảo trì" }, { label: "Lịch" }]}
        actions={
          <>
            <Link className="btn-secondary" href={`?y=${prev.y}&m=${prev.m}`}>← Tháng trước</Link>
            <Link className="btn-secondary" href="?">Hôm nay</Link>
            <Link className="btn-secondary" href={`?y=${next.y}&m=${next.m}`}>Tháng sau →</Link>
          </>
        }
      />
      <div className="card overflow-x-auto">
        <div className="grid grid-cols-7 min-w-[700px]">
          {WD.map((d) => <div key={d} className="px-2 py-2 text-table font-semibold text-ink-muted bg-slate-50 border-b border-slate-200">{d}</div>)}
          {cells.map((d, i) => {
            const key = d ? `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}` : "";
            const items = d ? byDay.get(key) ?? [] : [];
            const past = key && key < today;
            return (
              <div key={i} className={clsx("min-h-[110px] border-b border-r border-slate-100 p-1.5", !d && "bg-slate-50/50", key === today && "bg-blue-50/60")}>
                {d && <div className={clsx("text-helper mb-1", key === today ? "text-primary font-semibold" : "text-ink-muted")}>{d}</div>}
                <ul className="space-y-1">
                  {items.slice(0, 4).map((p) => (
                    <li key={p.id}>
                      <Link
                        href={`/maintenance/plans?highlight=${p.id}`}
                        className={clsx("block truncate rounded px-1.5 py-0.5 text-helper border", past ? "bg-red-50 text-danger border-red-200" : "bg-amber-50 text-warning border-amber-200")}
                        title={`${p.equipment.code} – ${p.name}`}
                      >
                        {p.equipment.code} · {p.name}
                      </Link>
                    </li>
                  ))}
                  {items.length > 4 && <li className="helper">+{items.length - 4} nữa</li>}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
      <p className="helper mt-2">Chỉ hiển thị kế hoạch đang áp dụng theo ngày đến hạn kế tiếp. Màu đỏ: đã qua hạn.</p>
    </>
  );
}
