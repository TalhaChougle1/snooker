export default function AdminLoading() {
  return (
    <div className="min-h-screen flex" aria-busy="true" aria-label="Loading dashboard…">
      {/* Sidebar skeleton */}
      <div className="hidden md:flex flex-col w-56 glass-dark flex-shrink-0 p-4 gap-3">
        <div className="h-8 w-32 bg-white/[0.06] rounded-xl animate-pulse" />
        {[1,2,3,4,5].map(i => (
          <div key={i} className="h-9 w-full bg-white/[0.04] rounded-xl animate-pulse" />
        ))}
      </div>
      {/* Main skeleton */}
      <div className="flex-1 p-6 md:p-8 space-y-6">
        <div className="h-6 w-40 bg-white/[0.06] rounded-lg animate-pulse" />
        {/* KPI row */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="glass rounded-[18px] p-5 h-24 animate-pulse border-l-4 border-l-white/[0.05]" />
          ))}
        </div>
        {/* Table grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="glass rounded-[18px] p-5 h-48 animate-pulse" />
          ))}
        </div>
        {/* Chart */}
        <div className="glass rounded-[18px] h-72 animate-pulse" />
      </div>
    </div>
  );
}
