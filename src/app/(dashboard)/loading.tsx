export default function Loading() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Đang tải">
      <div className="h-8 w-64 rounded bg-slate-200" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 card" />)}
      </div>
      <div className="h-64 card" />
    </div>
  );
}
