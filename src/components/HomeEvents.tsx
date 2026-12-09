"use client";

import Link from "next/link";
import WeddingEventList from "./WeddingEventList";
import type { WeddingEventSummary } from "@/lib/wedding-events";
import type { BlogPost } from "@/lib/blogPosts";

export type HomeHighlights = {
  events: WeddingEventSummary[] | null;
  blogs: Pick<BlogPost, "slug" | "date" | "title" | "excerpt">[];
};

export default function HomeEvents({ vendor, events, blogs }: HomeHighlights & { vendor: boolean }) {

  return (
    <section id="evenementen" className="px-5 py-12 md:py-16">
      <div className="mx-auto max-w-[1040px] grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:gap-10">
        <div>
          <h2 className="ddp-display">Komende evenementen</h2>
          <p className="mt-2 max-w-md text-muted">{vendor ? "Stond je op een beurs of open dag? Meld je bedrijf aan bij het evenement zodat bruidsparen je terugvinden." : "Een leverancier gesproken op een bruidsbeurs of open dag? Zoek het evenement op en vind het bedrijf terug in de deelnemerslijst."}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/evenementen" className="ddp-btn-secondary">Bekijk evenementen</Link>

          </div>
        </div>
        {events?.length ? <WeddingEventList events={events} /> : <p role="status" className="text-muted">{events ? "Er staan nog geen komende evenementen in de agenda." : "De agenda kon niet worden geladen."}</p>}
      </div>
      <div className="mx-auto mt-12 max-w-[1040px] border-t border-border pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-3"><h2 className="ddp-display">Laatste blogs</h2><Link href="/blog" className="ddp-btn-ghost">Alle blogs</Link></div>
        <div className="mt-4 grid gap-4 md:grid-cols-3">{blogs.map(post => <Link className="ddp-card" key={post.slug} href={`/blog/${post.slug}`}>
          <time className="text-sm text-muted" dateTime={post.date}>{new Intl.DateTimeFormat("nl-NL", {dateStyle:"long", timeZone:"UTC"}).format(new Date(post.date))}</time>
          <h3 className="my-2">{post.title}</h3><p className="text-sm text-muted">{post.excerpt}</p>
        </Link>)}</div>
      </div>
    </section>
  );
}
