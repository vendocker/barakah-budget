import { Skeleton } from '@barakah/ui/components/ui/skeleton';

/** Shape of the reminder settings while they load. */
export function RemindersSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true">
      <span role="status" className="sr-only">
        {label}
      </span>
      <div className="flex items-center gap-2 px-4 py-3">
        <Skeleton className="size-11 rounded-full" />
        <Skeleton className="h-6 w-[150px]" />
      </div>
      <div className="flex flex-col gap-4 px-4 pt-1">
        <Skeleton className="h-12" />
        {[3, 2].map((rows) => (
          <div
            key={rows}
            className="flex flex-col gap-6 rounded-2xl border border-solid border-border p-3.5"
          >
            {Array.from({ length: rows }, (_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-5 rounded-full" />
                <Skeleton className="h-5 w-[150px]" />
                <Skeleton className="ms-auto h-8 w-13 rounded-full" />
              </div>
            ))}
          </div>
        ))}
        <Skeleton className="h-12 rounded-lg" />
      </div>
    </div>
  );
}
