export function CardDetailSkeleton() {
  return (
    <section aria-busy="true" aria-label="Loading card detail" className="grid gap-8 lg:grid-cols-[minmax(280px,420px)_1fr]">
      <span className="sr-only">Loading card detail</span>
      <div className="rounded-lg p-4 binder-card">
        <div className="aspect-[63/88] rounded-md binder-slot skeleton-shimmer" />
      </div>
      <div className="space-y-6">
        <div className="space-y-4">
          <div className="h-4 w-28 rounded-full bg-slate-300 skeleton-shimmer" />
          <div className="h-11 w-80 max-w-full rounded-md bg-slate-300 skeleton-shimmer" />
          <div className="h-5 w-full max-w-xl rounded-full bg-slate-200 skeleton-shimmer" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 8 }, (_, index) => (
            <div className="rounded-md p-4 binder-card" key={index}>
              <div className="h-3 w-20 rounded-full bg-slate-200 skeleton-shimmer" />
              <div className="mt-3 h-5 w-32 rounded-full bg-slate-100 skeleton-shimmer" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
