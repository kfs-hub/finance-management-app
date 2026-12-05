export function PageHeaderSkeleton() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-2">
        <div className="h-7 w-40 animate-pulse rounded-md bg-slate-200" />
        <div className="h-4 w-64 animate-pulse rounded-md bg-slate-100" />
      </div>
      <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-200" />
    </div>
  );
}

export function SummaryCardsSkeleton({ count = 3 }: { count?: number }) {
  const cols =
    count === 4
      ? 'sm:grid-cols-2 lg:grid-cols-4'
      : 'sm:grid-cols-3';
  return (
    <div className={`grid grid-cols-1 gap-4 ${cols}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <div className="h-3 w-24 animate-pulse rounded bg-slate-200" />
          <div className="mt-3 h-7 w-32 animate-pulse rounded bg-slate-200" />
          <div className="mt-2 h-3 w-20 animate-pulse rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

export function BlockSkeleton({ height = 'h-64' }: { height?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="mb-4 h-4 w-36 animate-pulse rounded bg-slate-200" />
      <div className={`${height} w-full animate-pulse rounded-lg bg-slate-100`} />
    </div>
  );
}
