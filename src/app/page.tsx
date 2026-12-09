import { publicMetadata } from "@/lib/public-metadata";
import { listWeddingEvents } from "@/lib/wedding-events";
import { BLOG_POSTS } from "@/lib/blogPosts";
import LandingPage from "@/components/LandingPage";

export const metadata = publicMetadata("/", "Plan jullie bruiloft", "Ontdek trouwleveranciers en plan jullie bruiloft met een gedeelde gastenlijst, budget en draaiboek.");

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const events = await listWeddingEvents(3).catch(error => {
    console.error("Komende evenementen laden mislukt", error);
    return null;
  });
  const blogs = [...BLOG_POSTS].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3)
    .map(({ slug, date, title, excerpt }) => ({ slug, date, title, excerpt }));
  return <LandingPage events={events} blogs={blogs} />;
}
