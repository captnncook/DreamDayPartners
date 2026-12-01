import LoginClient from "./LoginClient";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string | string[] }> }) {
  const { error } = await searchParams;
  return <LoginClient requireAdminLogin={error === "admin_mfa_required"} requireGoogleLink={error === "google_link_required"}
    googleError={error === "google_registration_expired" ? "expired" :
      error === "google_cancelled" || error === "google_token" || error === "google_identity" || error === "google_configuration" ? "failed" : undefined} />;
}
