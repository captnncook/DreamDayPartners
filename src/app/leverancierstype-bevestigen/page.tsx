import type { Metadata } from "next";
import PublicPageShell from "@/components/PublicPageShell";
import ConfirmVendorType from "./ConfirmVendorType";

export const metadata: Metadata = { title: "Leverancierstype bevestigen", robots: { index: false }, referrer: "no-referrer" };

export default function VendorTypeConfirmPage() {
  return (
    <PublicPageShell title="Leverancierstype bevestigen" intro="Bevestig hier de wijziging die DreamDay Beheer je per e-mail heeft voorgesteld.">
      <ConfirmVendorType />
    </PublicPageShell>
  );
}
