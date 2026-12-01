/** A placeholder block in the shape of content still loading: raised tone, a slow pulse that the
    global reduced-motion rule stills. Decorative; the region around it carries `aria-busy`. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-[10px] bg-raised ${className}`} />;
}
