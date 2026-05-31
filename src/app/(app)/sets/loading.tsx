const setCards = Array.from({ length: 6 }, (_, index) => index + 1);

export default function SetsLoading() {
  return (
    <section aria-busy="true" aria-label="Loading sets" className="space-y-8">
      <span className="sr-only">Loading set completion</span>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl space-y-4">
          <div className="h-4 w-20 rounded-full bg-slate-300 skeleton-shimmer" />
          <div className="h-11 w-80 max-w-full rounded-md bg-slate-300 skeleton-shimmer" />
          <div className="h-5 w-full max-w-xl rounded-full bg-slate-200 skeleton-shimmer" />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:min-w-[560px]">
          {Array.from({ length: 4 }, (_, index) => (
            <div className="rounded-md px-3 py-3 binder-card" key={index}>
              <div className="h-6 w-14 rounded-full bg-slate-200 skeleton-shimmer" />
              <div className="mt-2 h-3 w-20 rounded-full bg-slate-100 skeleton-shimmer" />
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {setCards.map((slot) => (
          <div className="rounded-lg p-5 binder-card" key={slot}>
            <div className="flex items-start gap-4">
              <div className="h-16 w-16 rounded-md binder-slot skeleton-shimmer" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-5 w-3/4 rounded-full bg-slate-200 skeleton-shimmer" />
                <div className="h-4 w-1/2 rounded-full bg-slate-100 skeleton-shimmer" />
              </div>
            </div>
            <div className="mt-5 h-3 rounded-full bg-slate-200 skeleton-shimmer" />
          </div>
        ))}
      </div>
    </section>
  );
}
