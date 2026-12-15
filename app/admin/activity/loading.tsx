export default function ActivityLoading() {
  return (
    <div className="min-h-screen flex" aria-busy="true" aria-label="Loading activity log…">
      <div className="hidden md:block w-56 flex-shrink-0" />
      <div className="flex-1 p-6 md:p-8 space-y-4">
        <div className="h-6 w-40 bg-white/[0.06] rounded-lg animate-pulse" />
        <div className="glass rounded-2xl overflow-hidden">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-12 border-b border-white/[0.04] animate-pulse" style={{ opacity: 1 - i * 0.08 }} />
          ))}
        </div>
      </div>
    </div>
  );
}
