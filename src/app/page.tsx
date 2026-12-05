import { publicMetadata } from "@/lib/public-metadata";
import LandingPage from "@/components/LandingPage";

export const metadata = publicMetadata("/", "Plan jullie bruiloft", "Ontdek trouwleveranciers en plan jullie bruiloft met een gedeelde gastenlijst, budget en draaiboek.");

export default function HomePage() {
  return <LandingPage />;
}
