import LoginClient from "./LoginClient";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const { error } = await searchParams;
  return <LoginClient requireAdminLogin={error === "admin_mfa_required"} requireGoogleLink={error === "google_link_required"} />;
}
