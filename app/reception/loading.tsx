export default function ReceptionLoading() {
  return (
    <div className="min-h-screen" aria-busy="true" aria-label="Loading reception…">
      {/* Header skeleton */}
      <div className="glass-dark h-16 sticky top-0 z-20" />
      <div className="max-w-5xl mx-auto px-4 md:px-6 py-6">
        <div className="h-5 w-48 bg-white/[0.06] rounded-lg animate-pulse mb-6" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="glass rounded-2xl p-5 h-52 animate-pulse" />
          ))}
        </div>
      </div>
    </div>
  );
}
