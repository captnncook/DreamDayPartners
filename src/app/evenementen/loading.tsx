import PublicPageShell from "@/components/PublicPageShell";
import { LoadingSkeleton } from "@/components/Skeleton";

export default function LoadingEvents() {
  return <PublicPageShell title="Evenementen" prose={false}>
    <LoadingSkeleton label="Evenementen laden…" />
  </PublicPageShell>;
}
