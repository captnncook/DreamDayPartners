import { getSession } from "@/lib/session";
import { weddingAccessWhere } from "@/lib/wedding-access";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function AllDraaiboekPage() {
  const user = await getSession();
  if (!user) redirect("/login");

  let weddings;
  if (user.role === "vendor") {
    const vendor = await prisma.vendor.findFirst({ where: { userId: user.id } });
    weddings = await prisma.wedding.findMany({
      where: { vendors: { some: { vendor: { userId: user.id }, portalAccess: true } } },
      include: { draaiboeken: { include: { items: { where: vendor ? { vendorId: vendor.id } : undefined, include: { vendor: true }, orderBy: { sortOrder: "asc" } } } } },
    });
  } else {
    weddings = await prisma.wedding.findMany({
      where: weddingAccessWhere(user, "team"),
      include: { draaiboeken: { include: { items: { include: { vendor: true }, orderBy: { sortOrder: "asc" } } } } },
      orderBy: { date: "asc" },
    });
  }

  // Een bruidspaar heeft altijd maar één bruiloft — spring de keuzelijst over.
  if (user.role === "couple" && weddings.length > 0) {
    redirect(`/weddings/${weddings[0].id}/draaiboek`);
  }

  return (
    <div className="p-8 max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="ddp-display" style={{ letterSpacing: "-0.01em", color: "var(--foreground)" }}>Draaiboeken</h1>
        <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>
          {user.role === "vendor" ? "Jouw onderdelen in het draaiboek" : "Overzicht van alle draaiboeken"}
        </p>
      </div>

      {weddings.length === 0 ? (
        <p className="text-sm py-16 text-center" style={{ color: "var(--muted)", borderTop: "1px solid var(--border)" }}>
          Geen draaiboeken gevonden.
        </p>
      ) : (
        weddings.map((w) => (
          <section key={w.id} className="mb-8">
            <div className="flex items-baseline justify-between mb-1 flex-wrap gap-2">
              <div>
                <h2 className="dash-section-title">{w.title}</h2>
                <div className="text-xs mt-0.5" style={{ color: "var(--muted)" }}>
                  {new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "long", year: "numeric" }).format(new Date(w.date))}
                </div>
              </div>
              <Link href={`/weddings/${w.id}/draaiboek`} className="text-sm" style={{ color: "var(--gold-deep)", fontWeight: 600 }}>Openen</Link>
            </div>
            {(() => {
              const items = w.draaiboeken.flatMap(schedule => schedule.items)
                .sort((a, b) => a.startTime.localeCompare(b.startTime));
              return (
                <div className="mb-3">
                  <div className="border-t border-border">
                    {items.slice(0, 5).map(item => (
                      <Link key={item.id} href={`/weddings/${w.id}/draaiboek?item=${encodeURIComponent(item.id)}`} className="dash-row">
                        <span className="w-12 shrink-0 font-mono text-sm">{item.startTime}</span>
                        <span className="min-w-0 flex-1 text-sm">{item.title}</span>
                        {item.vendor && <span className="shrink-0 text-xs text-muted">{item.vendor.name}</span>}
                      </Link>
                    ))}
                  </div>
                  {items.length > 5 && <p className="mt-1 text-xs text-muted">+ {items.length - 5} meer</p>}
                </div>
              );
            })()}
          </section>
        ))
      )}
    </div>
  );
}
