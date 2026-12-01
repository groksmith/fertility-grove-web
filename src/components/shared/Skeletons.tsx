/* Page skeletons, shown while a page's data is on its way (never a blank screen). Each follows the
   layout it stands in for, so nothing jumps when the content arrives. */

import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";

function Busy({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div aria-busy="true" className={className}>
      <span className="sr-only" role="status">
        Loading
      </span>
      {children}
    </div>
  );
}

/** One post- or card-shaped panel: who, a title, a few lines, an action row. */
export function CardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <Panel as="div" className="p-5 sm:p-6">
      <div className="flex items-center gap-3">
        <Skeleton className="h-10 w-10 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
      <Skeleton className="mt-5 h-5 w-3/4" />
      <div className="mt-3 space-y-2">
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className={`h-3.5 ${i === lines - 1 ? "w-2/3" : "w-full"}`} />
        ))}
      </div>
      <div className="mt-5 flex gap-2">
        <Skeleton className="h-9 w-20 rounded-full" />
        <Skeleton className="h-9 w-24 rounded-full" />
      </div>
    </Panel>
  );
}

/** A list of cards (a feed, search results). */
export function ListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <Busy className="space-y-4">
      {Array.from({ length: count }, (_, i) => (
        <CardSkeleton key={i} />
      ))}
    </Busy>
  );
}

/** A detail page in the member app: a header, the main column and the 320px side column. */
export function DetailSkeleton() {
  return (
    <Busy>
      <Skeleton className="mb-6 h-4 w-28" />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-4">
          <Panel as="div" className="p-5 sm:p-7">
            <div className="flex items-center gap-4">
              <Skeleton className="h-16 w-16 rounded-full" />
              <div className="flex-1 space-y-2.5">
                <Skeleton className="h-7 w-2/3 max-w-80" />
                <Skeleton className="h-3.5 w-40" />
              </div>
            </div>
            <div className="mt-6 space-y-2">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-1/2" />
            </div>
          </Panel>
          <CardSkeleton />
        </div>
        <div className="space-y-4">
          <Panel as="div" className="space-y-2.5 p-5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-4/5" />
          </Panel>
          <Panel as="div" className="space-y-2.5 p-5">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3.5 w-full" />
          </Panel>
        </div>
      </div>
    </Busy>
  );
}

/** A form or a single centred card (sign-up, onboarding, an invite). */
export function FormSkeleton() {
  return (
    <Busy className="mx-auto w-full max-w-[560px] px-4 py-10 sm:py-16">
      <Panel as="div" className="p-6 sm:p-8">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="mt-3 h-3.5 w-full" />
        <div className="mt-8 space-y-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="h-12 w-full rounded-[12px]" />
            </div>
          ))}
        </div>
        <Skeleton className="mt-8 h-12 w-36 rounded-full" />
      </Panel>
    </Busy>
  );
}

/** The reading column of a public page (a shared post, a public group, an article). */
export function ReadingSkeleton() {
  return (
    <Busy className="space-y-4">
      <Skeleton className="h-11 w-2/3" />
      <Skeleton className="h-4 w-full max-w-[60ch]" />
      <div className="pt-6">
        <CardSkeleton lines={4} />
      </div>
    </Busy>
  );
}
