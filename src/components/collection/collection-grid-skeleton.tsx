const skeletonCards = Array.from({ length: 12 }, (_, index) => index + 1);

export function CollectionGridSkeleton() {
  return (
    <section aria-busy="true" aria-label="Loading collection" className="space-y-6 sm:space-y-8">
      <span className="sr-only">Loading collection cards</span>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl space-y-4">
          <div className="h-4 w-28 rounded-full bg-slate-300 skeleton-shimmer" />
          <div className="h-11 w-72 max-w-full rounded-md bg-slate-300 skeleton-shimmer" />
          <div className="h-5 w-full max-w-xl rounded-full bg-slate-200 skeleton-shimmer" />
          <div className="h-5 w-4/5 max-w-lg rounded-full bg-slate-200 skeleton-shimmer" />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:min-w-[520px]">
          {Array.from({ length: 4 }, (_, index) => (
            <div className="rounded-md px-3 py-3 binder-card" key={index}>
              <div className="h-6 w-14 rounded-full bg-slate-200 skeleton-shimmer" />
              <div className="mt-2 h-3 w-20 rounded-full bg-slate-100 skeleton-shimmer" />
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg p-4 binder-surface">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }, (_, index) => (
            <div className="grid gap-2" key={index}>
              <div className="h-3 w-16 rounded-full bg-slate-200 skeleton-shimmer" />
              <div className="h-11 rounded-md bg-slate-100 skeleton-shimmer" />
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
        {skeletonCards.map((slot) => (
          <div className="rounded-lg p-2 binder-card" key={slot}>
            <div className="aspect-[63/88] rounded-md binder-slot skeleton-shimmer" />
            <div className="space-y-2 px-1 py-3">
              <div className="h-4 rounded-full bg-slate-200 skeleton-shimmer" />
              <div className="h-3 w-2/3 rounded-full bg-slate-100 skeleton-shimmer" />
              <div className="h-3 w-3/4 rounded-full bg-slate-100 skeleton-shimmer" />
              <div className="h-3 w-1/2 rounded-full bg-slate-100 skeleton-shimmer" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
