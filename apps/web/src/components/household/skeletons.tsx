import { Skeleton } from '@barakah/ui/components/ui/skeleton';

const card = 'flex flex-col gap-3.5 rounded-2xl border border-solid border-border p-[18px]';

/** Shape of the onboarding screen while it loads. */
export function OnboardingSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true" className="flex min-h-dvh flex-col gap-6 px-6 pt-10 pb-8">
      <span role="status" className="sr-only">
        {label}
      </span>
      <Skeleton className="h-1" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-9 w-[200px]" />
        <Skeleton className="h-5" />
      </div>
      {[2, 1].map((fields) => (
        <div key={fields} className={card}>
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 rounded-[14px]" />
            <Skeleton className="h-5 w-[160px]" />
          </div>
          {Array.from({ length: fields }, (_, i) => (
            <Skeleton key={i} className="h-13 rounded-lg" />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Shape of the household members screen while it loads. */
export function HouseholdSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true">
      <span role="status" className="sr-only">
        {label}
      </span>
      <div className="flex items-center gap-2 px-4 py-3">
        <Skeleton className="size-11 rounded-full" />
        <Skeleton className="h-6 w-[130px]" />
      </div>
      <div className="flex flex-col gap-4 px-4 pt-1">
        <div className={card}>
          <Skeleton className="h-5 w-[140px]" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-full" />
              <Skeleton className="h-5 w-[150px]" />
            </div>
          ))}
        </div>
        <div className={card}>
          <Skeleton className="h-5 w-[150px]" />
          <div className="grid grid-cols-2 gap-2">
            <Skeleton className="h-12 rounded-lg" />
            <Skeleton className="h-12 rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}
