import { ScrollToTop } from "@/components/layout/ScrollToTop";

/**
 * Skeleton shown while a data-heavy page (product, category, shop…) loads.
 * Used by those routes' loading.tsx only — NOT for the whole store: a store-wide
 * loading.tsx makes every page arrive as a skeleton with its real content hidden
 * until React's scripts run, which held the first paint back by ~2 s on phones.
 */
export function PageSkeleton({ darkHero = false }: { darkHero?: boolean }) {
  return (
    <>
    {/* pages whose dark hero runs up under the header: same pull-up, so nothing jumps when it arrives */}
    {darkHero && <div aria-hidden className="-mt-16 h-[22rem] bg-navy-deep lg:-mt-[4.75rem] lg:h-[26rem]" />}
    <div className="container-x min-h-[100svh] py-10" aria-busy="true">
      <ScrollToTop />
      <div className="skeleton h-4 w-40" />
      <div className="skeleton mt-6 h-14 w-2/3 max-w-xl" />
      <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex flex-col gap-3">
            <div className="skeleton aspect-[4/5] rounded-[var(--radius-card)]" />
            <div className="skeleton h-4 w-4/5" />
            <div className="skeleton h-4 w-1/3" />
          </div>
        ))}
      </div>
    </div>
    </>
  );
}
