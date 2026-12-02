import WeddingOverview from "./WeddingOverview";

export default async function WeddingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return <WeddingOverview id={(await params).id} />;
}
