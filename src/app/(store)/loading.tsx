export default function StoreLoading() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5" role="status" aria-live="polite">
      <div className="loader-ring" />
      <p className="font-display text-lg text-espresso/80">Curating your beauty edit…</p>
      <div className="grid w-full max-w-4xl grid-cols-2 gap-5 px-6 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-3">
            <div className="skeleton aspect-[4/5] rounded-2xl" />
            <div className="skeleton h-4 w-3/4 rounded" />
            <div className="skeleton h-3 w-1/2 rounded" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}
