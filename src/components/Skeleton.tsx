import type { CSSProperties } from "react";

export function SkeletonBlock({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden="true" className={`ddp-skeleton ${className}`} style={style} />;
}

export function SkeletonCard({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-hidden="true" className="ddp-card space-y-3">
      {Array.from({ length: rows }, (_, i) => <SkeletonBlock key={i} style={{ height: "1rem", width: i === 0 ? "60%" : "100%" }} />)}
    </div>
  );
}

type Layout = "rows" | "cards" | "catalog" | "map" | "messages";

export function LoadingSkeleton({ layout = "rows", count = 4, label = "Gegevens laden…", className = "" }: {
  layout?: Layout; count?: number; label?: string; className?: string;
}) {
  return <div role="status" className={className} data-loading-layout={layout}>
    <span className="sr-only">{label}</span>
    {layout === "map" ? <SkeletonBlock style={{ height: 480, borderRadius: "var(--radius-lg)" }} /> :
      <div aria-hidden="true" className={layout === "catalog" ? "ddp-vendor-results grid gap-3 md:grid-cols-2 xl:grid-cols-3"
        : layout === "cards" ? "grid gap-4 sm:grid-cols-2" : "grid gap-2"}>
        {Array.from({ length: count }, (_, i) => {
          if (layout === "cards") return <SkeletonCard key={i} />;
          if (layout === "messages") return <SkeletonBlock key={i} className={`h-14 w-3/5 ${i % 2 ? "justify-self-end" : ""}`} />;
          return <div key={i} className={layout === "catalog" ? "vcat-row" : "flex items-center gap-3 border-b border-border py-3"}>
            <SkeletonBlock style={{ width: layout === "catalog" ? 52 : 36, height: layout === "catalog" ? 52 : 36, flexShrink: 0 }} />
            <div className="min-w-0 flex-1 space-y-2">
              <SkeletonBlock className="h-4 w-3/5 max-w-48" />
              <SkeletonBlock className="h-3 w-2/5 max-w-32" />
            </div>
            {layout === "catalog" && <>
              <SkeletonBlock className="vcat-price h-5 w-12" />
              <div className="vcat-desc space-y-2"><SkeletonBlock className="h-3 w-full" /><SkeletonBlock className="h-3 w-2/3" /></div>
            </>}
          </div>;
        })}
      </div>}
  </div>;
}
