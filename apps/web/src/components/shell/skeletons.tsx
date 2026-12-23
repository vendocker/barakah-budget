import { Skeleton } from '@barakah/ui/components/ui/skeleton';

/** Shape of a tab's content while it loads (Loading.html). */
export function TabSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-3.5">
      <span role="status" className="sr-only">
        {label}
      </span>
      <div className="flex flex-col gap-3 rounded-[18px] border border-solid border-border p-4">
        <Skeleton className="h-3.5 w-[110px]" />
        <Skeleton className="h-9 w-[170px]" />
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-[54px] rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-2 rounded" />
      </div>
      <Skeleton className="h-5 w-[150px]" />
      {[2, 1].map((rows) => (
        <div
          key={rows}
          className="flex flex-col gap-3.5 rounded-2xl border border-solid border-border p-3.5"
        >
          <Skeleton className="h-3.5 w-[90px]" />
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="flex justify-between">
              <Skeleton className="h-4 w-[130px]" />
              <Skeleton className="h-4 w-[60px]" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** The whole screen, before we know whose ledger it is. */
export function ShellSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true">
      <div className="flex items-center gap-2 px-4 pt-3 pb-2">
        <Skeleton className="size-11 rounded-full" />
        <Skeleton className="h-11 flex-1 rounded-full" />
      </div>
      <div className="flex justify-center py-2.5">
        <Skeleton className="h-6 w-[140px]" />
      </div>
      <div className="px-4 pt-1 pb-24">
        <TabSkeleton label={label} />
      </div>
      <div className="fixed inset-x-0 bottom-0 mx-auto flex max-w-[480px] justify-around border-0 border-t border-solid border-border bg-nav px-2 pt-3.5 pb-[22px]">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-9 w-11" />
        ))}
      </div>
    </div>
  );
}
