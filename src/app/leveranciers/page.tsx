import { publicMetadata } from "@/lib/public-metadata";
import { catalogFilter, listCatalogVendors } from "@/lib/catalog";
import { CATEGORY_VALUES } from "@/lib/catalog-categories";
import Catalog from "./Catalog";

export const metadata = publicMetadata("/leveranciers", "Catalogus van trouwleveranciers", "Kies een leverancierssoort en vind trouwleveranciers voor jullie bruiloft of een bruidsbeurs.");

export default async function CatalogPage({ searchParams }: {
  searchParams: Promise<{ category?: string; evenement?: string }>;
}) {
  const params = await searchParams;
  const category = CATEGORY_VALUES.find(value => value === params.category) ?? "";
  const event = typeof params.evenement === "string" ? params.evenement : "";
  const results = category || event ? await listCatalogVendors(catalogFilter(category, event, null), 1) : null;
  return <Catalog key={JSON.stringify([category, event])} initialCategory={category} initialEvent={event} initialResults={results} />;
}
