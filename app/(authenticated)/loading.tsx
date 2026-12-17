export default function AuthenticatedLoading() {
  return (
    <div className="p-6 space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-7 w-56 bg-slate-200 rounded-lg" />
          <div className="h-4 w-80 bg-slate-100 rounded-md" />
        </div>
        <div className="h-9 w-32 bg-slate-200 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 bg-white border border-slate-100 rounded-2xl shadow-sm p-4">
            <div className="h-4 w-24 bg-slate-100 rounded mb-3" />
            <div className="h-8 w-20 bg-slate-200 rounded" />
          </div>
        ))}
      </div>
      <div className="h-80 bg-white border border-slate-100 rounded-2xl shadow-sm" />
    </div>
  )
}

