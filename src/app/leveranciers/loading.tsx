import { LoadingSkeleton, SkeletonBlock } from "@/components/Skeleton";

export default function LoadingCatalog() {
  return <main>
    <div className="ddp-light-panel border-b border-border px-5 pt-6 pb-10">
      <div className="mx-auto max-w-[1040px] space-y-4">
        <SkeletonBlock className="mb-8 h-7 w-36" />
        <SkeletonBlock className="h-10 w-3/4 max-w-md" />
        <SkeletonBlock className="h-4 w-2/3 max-w-sm" />
      </div>
    </div>
    <div className="mx-auto max-w-[1440px] space-y-5 px-5 py-6">
      <div aria-hidden="true" className="flex flex-wrap gap-2">
        {Array.from({ length: 12 }, (_, i) => <SkeletonBlock key={i} className="h-11 w-24" />)}
      </div>
      <LoadingSkeleton layout="catalog" label="Leverancierscatalogus laden…" count={6} />
    </div>
  </main>;
}
