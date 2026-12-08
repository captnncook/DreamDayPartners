import { LoadingSkeleton, SkeletonBlock } from "@/components/Skeleton";

export default function LoadingVendorProfile() {
  return <main className="mx-auto max-w-5xl space-y-6 px-5 py-8">
    <SkeletonBlock className="h-52 sm:h-72" />
    <SkeletonBlock className="h-10 w-3/5 max-w-sm" />
    <LoadingSkeleton layout="cards" count={2} label="Leveranciersprofiel laden…" />
  </main>;
}
