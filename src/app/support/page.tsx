import BrandText from "@/components/BrandText";
import type { Metadata } from "next";
import Link from "next/link";
import PublicPageShell from "@/components/PublicPageShell";

export const metadata: Metadata = {
  title: "Support",
  description: "Hulp bij DreamDay Platform: contact, veelgestelde vragen en het verwijderen van je account.",
};

const SUPPORT_EMAIL = "info@dreamdaypartners.com";

export default function SupportPage() {
  return (
    <PublicPageShell
      title="Support"
      intro="Loop je ergens tegenaan in de website of de app? We helpen je graag verder."
    >
      <h2>Contact</h2>
      <p>
        Mail ons op <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>. Vermeld het e-mailadres van je account en
        beschrijf wat je probeerde te doen. We reageren meestal binnen twee werkdagen.
      </p>

      <h2>Inloggen</h2>
      <p>
        Wachtwoord vergeten? Vraag via <Link href="/wachtwoord-vergeten">wachtwoord vergeten</Link> een nieuw wachtwoord
        aan. In de app log je in met je e-mailadres en wachtwoord. Heb je je account met Google aangemaakt, stel dan eerst
        via wachtwoord vergeten een wachtwoord in.
      </p>

      <h2>Account verwijderen</h2>
      <p>
        Je kunt je account zelf verwijderen, op de website en in de app. Bruidsparen doen dat onder Instellingen,
        leveranciers onderaan Profiel bewerken. Je ontvangt een e-mail om de verwijdering te bevestigen. Lukt dat niet,
        mail ons dan en we verwijderen je account en gegevens voor je.
      </p>

      <h2>Privacy</h2>
      <p>
        Lees in ons <Link href="/privacy">privacybeleid</Link> welke gegevens <BrandText /> gebruikt en welke rechten je
        hebt. De voorwaarden voor gebruik staan in de <Link href="/voorwaarden">algemene voorwaarden</Link>.
      </p>
    </PublicPageShell>
  );
}
