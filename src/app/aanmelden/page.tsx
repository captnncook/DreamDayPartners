import { redirect } from "next/navigation";
import { getGoogleRegistration } from "@/lib/google-registration";
import SignupClient from "./SignupClient";

export default async function AanmeldenPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const wantsGoogle = (await searchParams).google === "1";
  const identity = wantsGoogle ? await getGoogleRegistration() : null;
  if (wantsGoogle && !identity) redirect("/login?error=google_registration_expired");
  return <SignupClient key={identity?.email ?? "email-registration"} google={identity ? { email: identity.email, name: identity.name } : null} />;
}
