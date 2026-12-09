import { Resend } from "resend";
import { translations, type Lang } from "@/lib/i18n";

// Simpele "{key}"-interpolatie voor e-mailcopy — de vertaalstrings in
// i18n.ts bevatten placeholders zoals {vendorName} die hier worden ingevuld.
function fmt(str: string, vars: Record<string, string> = {}): string {
  return str.replace(/\{(\w+)\}/g, (_, key) => vars[key] ?? "");
}

const FROM = process.env.MAIL_FROM ?? "DreamDay Platform <onboarding@resend.dev>";
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

const AUDIENCE_COUPLE = process.env.RESEND_AUDIENCE_COUPLE ?? "";
const AUDIENCE_VENDOR = process.env.RESEND_AUDIENCE_VENDOR ?? "";

export async function sendMail(opts: {
  to: string;
  subject: string;
  html: string;
  name?: string;
  skipAudience?: boolean;
  requireDelivery?: boolean;
  role?: "couple" | "vendor" | "planner" | "team_member" | "admin";
}): Promise<void> {
  // Suppress all outgoing mail and contact creation on demo deployments.
  if (process.env.DEMO_MODE === "true") {
    if (opts.requireDelivery) throw new Error("Email delivery is unavailable in demo mode.");
    return;
  }
  if (!resend) {
    if (opts.requireDelivery) throw new Error("Email delivery is not configured.");
    console.log(`[mail:skipped — no RESEND_API_KEY] to=${opts.to} subject="${opts.subject}"`);
    return;
  }
  try {
    const { error } = await resend.emails.send({ from: FROM, to: opts.to, subject: opts.subject, html: opts.html });
    if (error && opts.requireDelivery) throw new Error(error.message);
  } catch (err) {
    if (opts.requireDelivery) throw err;
    console.error("Mail send failed:", err);
  }
  const audienceId =
    opts.role === "vendor" ? AUDIENCE_VENDOR :
    opts.role === "couple" ? AUDIENCE_COUPLE :
    AUDIENCE_COUPLE;

  if (audienceId && !opts.skipAudience) {
    try {
      await resend.contacts.create({
        audienceId,
        email: opts.to,
        ...(opts.name ? { firstName: opts.name } : {}),
        unsubscribed: false,
      });
    } catch {
      // Contact may already exist — ignore
    }
  }
}

export function vendorTypeChangeEmail(name: string, type: string, confirmUrl: string) {
  return {
    subject: "Bevestig je nieuwe leverancierstype",
    html: emailLayout({
      lang: "nl",
      heading: "Bevestig je nieuwe leverancierstype",
      body: `<p>Hoi ${escapeHtml(name)},</p><p>DreamDay Beheer stelt voor om het leverancierstype van je account te wijzigen naar <strong>${escapeHtml(type)}</strong>.</p><p>Na jouw bevestiging voeren we de wijziging door.</p>`,
      cta: { label: "Wijziging bekijken en bevestigen", url: confirmUrl },
      footnote: "Deze link is 24 uur geldig. Als je de wijziging niet wilt doorvoeren, hoef je niets te doen.",
    }),
  };
}

// A group may comprise up to twenty recipients. Use one provider request
// and separate messages so guests do not see each other's addresses.
export async function sendGuestConfirmationBatch(messages: { to: string; subject: string; html: string }[]) {
  if (process.env.DEMO_MODE === "true" || !messages.length) return;
  if (messages.length === 1) {
    await sendMail({ ...messages[0], skipAudience: true });
    return;
  }
  if (!resend) return;
  try {
    const { error } = await resend.batch.send(messages.map(message => ({ ...message, from: FROM })));
    if (error) console.error("Guest confirmation batch failed:", error.message);
  } catch (error) {
    console.error("Guest confirmation batch failed:", error);
  }
}

// ---------------------------------------------------------------------------
// Shared layout
// ---------------------------------------------------------------------------

// Lettergroottes hier zijn hardcoded px (Outlook ondersteunt geen CSS
// var()), maar bewust gekozen op dezelfde stappen als de --text-* schaal
// in globals.css (12=sm, 13=base, 14=md, 15=lg, 17=2xl, 20=3xl, 24=5xl) —
// zo blijft e-mail en site visueel consistent zonder dat de token hier
// letterlijk herbruikt kan worden.
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]!);
}

function fmtHtml(template: string, values: Record<string, string>) {
  return fmt(template, Object.fromEntries(Object.entries(values).map(([key, value]) => [key, escapeHtml(value)])));
}

function emailLayout(opts: {
  lang: Lang;
  heading: string;
  body: string;
  cta?: { label: string; url: string; danger?: boolean };
  footnote?: string;
}): string {
  const ctaColor = opts.cta?.danger ? "#dc2626" : "#1C352B";
  const ctaHtml = opts.cta
    ? `
      <div style="text-align:center;margin:32px 0 24px;">
        <a href="${escapeHtml(opts.cta.url)}"
           style="display:inline-block;padding:14px 28px;background:${ctaColor};color:#fff;border-radius:8px;text-decoration:none;font-weight:600;font-size:15px;letter-spacing:0.01em;">
          ${opts.cta.label}
        </a>
      </div>`
    : "";

  const footnoteHtml = opts.footnote
    ? `<p style="margin:24px 0 0;font-size:13px;color:#565F5A;line-height:1.6;">${opts.footnote}</p>`
    : "";

  return `<!DOCTYPE html>
<html lang="${opts.lang}">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#FAF9F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#FAF9F6;padding:40px 16px;">
    <tr><td align="center">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">

        <!-- Logo -->
        <tr><td style="padding-bottom:24px;text-align:center;">
          <span style="font-size:20px;font-weight:700;letter-spacing:0.05em;color:#142B23;">DreamDay <span style="color:#765927;">Platform</span></span>
        </td></tr>

        <!-- Card -->
        <tr><td style="background:#ffffff;border:1px solid #E7E3DC;border-radius:20px;padding:28px 24px;box-shadow:0 1px 4px rgba(0,0,0,0.06);">
          <h1 style="margin:0 0 16px;font-size:24px;font-weight:700;color:#142B23;line-height:1.25;">${opts.heading}</h1>
          <div style="font-size:15px;color:#405C4D;line-height:1.7;">${opts.body}</div>
          ${ctaHtml}
          ${footnoteHtml}
        </td></tr>

        <!-- Footer -->
        <tr><td style="padding-top:24px;text-align:center;font-size:12px;color:#565F5A;">
          © ${new Date().getFullYear()} DreamDay <span style="color:#765927;">Platform</span> &nbsp;·&nbsp;
          <a href="mailto:info@dreamdaypartners.com" style="color:#565F5A;text-decoration:underline;">info@dreamdaypartners.com</a>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export function verificationCodeEmail(code: string, lang: Lang = "nl"): { subject: string; html: string } {
  const t = translations[lang].emails.verificationCode;
  return {
    subject: fmt(t.subject, { code }),
    html: emailLayout({
      lang,
      heading: t.heading,
      body: `
        <p style="margin:0 0 8px;">${t.intro}</p>
        <div style="font-size:36px;font-weight:700;letter-spacing:0.35em;text-align:center;padding:24px 16px;background:#FAF9F6;border-radius:10px;margin:20px 0;color:#142B23;">${escapeHtml(code)}</div>
        <p style="margin:0;">${t.validFor}</p>
      `,
      footnote: t.footnote,
    }),
  };
}

export function claimRequestAdminEmail(vendorName: string, claimantEmail: string, lang: Lang = "nl"): { subject: string; html: string } {
  const t = translations[lang].emails.claimRequestAdmin;
  return {
    subject: fmt(t.subject, { vendorName }),
    html: emailLayout({
      lang,
      heading: t.heading,
      body: `
        <p style="margin:0 0 12px;">${fmtHtml(t.body, { vendorName })}</p>
        <p style="margin:0;"><strong>${t.requesterLabel}</strong> ${escapeHtml(claimantEmail)}</p>
      `,
      footnote: t.footnote,
    }),
  };
}

export function claimApprovedEmail(vendorName: string, verifyUrl: string, lang: Lang = "nl"): { subject: string; html: string } {
  const t = translations[lang].emails.claimApproved;
  return {
    subject: fmt(t.subject, { vendorName }),
    html: emailLayout({
      lang,
      heading: t.heading,
      body: `
        <p style="margin:0 0 12px;">${fmtHtml(t.body1, { vendorName })}</p>
        <p style="margin:0;">${t.body2}</p>
      `,
      cta: { label: t.cta, url: verifyUrl },
      footnote: `${t.footnotePrefix} <a href="${escapeHtml(verifyUrl)}" style="color:#1C352B;word-break:break-all;">${escapeHtml(verifyUrl)}</a>`,
    }),
  };
}

export function newDirectMessageEmail(senderName: string, preview: string, appUrl: string, lang: Lang = "nl"): { subject: string; html: string } {
  const t = translations[lang].emails.newDirectMessage;
  return {
    subject: fmt(t.subject, { senderName }),
    html: emailLayout({
      lang,
      heading: t.heading,
      body: `
        <p style="margin:0 0 16px;">${fmtHtml(t.body, { senderName })}</p>
        <blockquote style="margin:0;padding:14px 18px;background:#FAF9F6;border-left:3px solid #C8A45D;border-radius:6px;color:#405C4D;font-style:italic;">${escapeHtml(preview)}</blockquote>
      `,
      cta: { label: t.cta, url: `${appUrl}/dm` },
    }),
  };
}

const PREMIUM_BENEFITS: Record<Lang, Record<string, string[]>> = {
  nl: {
    fotograaf:       ["Uitgelicht profiel bovenaan zoekresultaten", "Onbeperkte fotogalerij", "Directe aanvraagknop voor bruidsparen", "Statistieken & profielbezoeken"],
    videograaf:      ["Uitgelicht profiel bovenaan zoekresultaten", "Onbeperkte fotogalerij", "Directe aanvraagknop voor bruidsparen", "Statistieken & profielbezoeken"],
    bloemist:        ["Uitgelicht profiel bovenaan zoekresultaten", "Uitgebreide specialisaties tonen", "Directe aanvraagknop voor bruidsparen", "Statistieken & profielbezoeken"],
    catering:        ["Uitgelicht profiel bovenaan zoekresultaten", "Beschikbaarheidskalender zichtbaar", "Directe aanvraagknop voor bruidsparen", "Statistieken & profielbezoeken"],
    dj:              ["Uitgelicht profiel bovenaan zoekresultaten", "Beschikbaarheidskalender zichtbaar", "Directe aanvraagknop voor bruidsparen", "Statistieken & profielbezoeken"],
    liveband:        ["Uitgelicht profiel bovenaan zoekresultaten", "Beschikbaarheidskalender zichtbaar", "Directe aanvraagknop voor bruidsparen", "Statistieken & profielbezoeken"],
    trouwlocatie:    ["Uitgelicht profiel bovenaan zoekresultaten", "Kaartweergave met prominente pin", "Directe aanvraagknop voor bruidsparen", "Statistieken & profielbezoeken"],
    weddingplanner:  ["Uitgelicht profiel bovenaan zoekresultaten", "10 tot 100+ bruiloften tegelijk beheren", "Directe aanvraagknop voor bruidsparen", "Statistieken & profielbezoeken"],
    default:         ["Uitgelicht profiel bovenaan zoekresultaten", "Directe aanvraagknop voor bruidsparen", "Beschikbaarheidskalender zichtbaar", "Statistieken & profielbezoeken"],
  },
  en: {
    fotograaf:       ["Featured profile at the top of search results", "Unlimited photo gallery", "Direct request button for couples", "Stats & profile visits"],
    videograaf:      ["Featured profile at the top of search results", "Unlimited photo gallery", "Direct request button for couples", "Stats & profile visits"],
    bloemist:        ["Featured profile at the top of search results", "Show extended specialties", "Direct request button for couples", "Stats & profile visits"],
    catering:        ["Featured profile at the top of search results", "Visible availability calendar", "Direct request button for couples", "Stats & profile visits"],
    dj:              ["Featured profile at the top of search results", "Visible availability calendar", "Direct request button for couples", "Stats & profile visits"],
    liveband:        ["Featured profile at the top of search results", "Visible availability calendar", "Direct request button for couples", "Stats & profile visits"],
    trouwlocatie:    ["Featured profile at the top of search results", "Map view with prominent pin", "Direct request button for couples", "Stats & profile visits"],
    weddingplanner:  ["Featured profile at the top of search results", "Manage 10 to 100+ weddings at once", "Direct request button for couples", "Stats & profile visits"],
    default:         ["Featured profile at the top of search results", "Direct request button for couples", "Visible availability calendar", "Stats & profile visits"],
  },
};

export function premiumGrantedEmail(name: string, vendorType: string | null, lang: Lang = "nl"): { subject: string; html: string } {
  const t = translations[lang].emails.premiumGranted;
  const benefits = PREMIUM_BENEFITS[lang][vendorType ?? ""] ?? PREMIUM_BENEFITS[lang].default;
  const benefitList = benefits
    .map(b => `<li style="margin:6px 0;padding-left:4px;">✓&nbsp; ${b}</li>`)
    .join("");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  return {
    subject: t.subject,
    html: emailLayout({
      lang,
      heading: t.heading,
      body: `
        <p style="margin:0 0 20px;">${fmtHtml(t.body, { name })}</p>
        <ul style="margin:0;padding-left:20px;color:#405C4D;line-height:1.8;">${benefitList}</ul>
      `,
      cta: { label: t.cta, url: `${appUrl}/leveranciers/mijn-profiel` },
      footnote: t.footnote,
    }),
  };
}

export function newTaskEmail(taskTitle: string, weddingTitle: string, appUrl: string, lang: Lang = "nl", weddingId?: string): { subject: string; html: string } {
  const t = translations[lang].emails.newTask;
  return {
    subject: fmt(t.subject, { taskTitle }),
    html: emailLayout({
      lang,
      heading: t.heading,
      body: `
        <p style="margin:0 0 8px;">${fmtHtml(t.body, { weddingTitle })}</p>
        <p style="margin:0;font-size:17px;font-weight:600;color:#142B23;">${escapeHtml(taskTitle)}</p>
      `,
      cta: { label: t.cta, url: `${appUrl}${weddingId ? `/weddings/${weddingId}/tasks` : "/weddings"}` },
    }),
  };
}

export function claimWelcomeEmail(vendorName: string, lang: Lang = "nl"): { subject: string; html: string } {
  const t = translations[lang].emails.claimWelcome;
  return {
    subject: fmt(t.subject, { vendorName }),
    html: emailLayout({
      lang,
      heading: fmtHtml(t.heading, { vendorName }),
      body: `
        <p style="margin:0 0 12px;">${t.body1}</p>
        <p style="margin:0;">${t.body2}</p>
      `,
    }),
  };
}

// ---------------------------------------------------------------------------
// Standalone helpers used directly in API routes
// ---------------------------------------------------------------------------

export function accountActivationEmail(name: string, activateUrl: string, lang: Lang = "nl"): { subject: string; html: string } {
  const t = translations[lang].emails.accountActivation;
  return {
    subject: t.subject,
    html: emailLayout({
      lang,
      heading: t.heading,
      body: `
        <p style="margin:0 0 12px;">${fmtHtml(t.welcome, { namePart: name ? `, ${name}` : "" })}</p>
        <p style="margin:0;">${t.body}</p>
      `,
      cta: { label: t.cta, url: activateUrl },
      footnote: `${t.footnotePrefix} <a href="${escapeHtml(activateUrl)}" style="color:#1C352B;word-break:break-all;">${escapeHtml(activateUrl)}</a>`,
    }),
  };
}

export function rsvpConfirmationEmail(
  weddingTitle: string, weddingDate: Date, venue: string | null, attending: boolean, guestNames: string[], lang: Lang = "nl"
): { subject: string; html: string } {
  const t = translations[lang].emails.rsvpConfirmation;
  const dateStr = new Intl.DateTimeFormat(lang === "nl" ? "nl-NL" : "en-US", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Amsterdam" }).format(weddingDate);
  const names = guestNames.filter(Boolean);
  const namesList = names.map((n) => `<li style="margin:2px 0;">${escapeHtml(n)}</li>`).join("");
  return {
    subject: attending ? fmt(t.subjectAttending, { weddingTitle }) : fmt(t.subjectDeclined, { weddingTitle }),
    html: emailLayout({
      lang,
      heading: attending ? t.headingAttending : t.headingDeclined,
      body: `
        <p style="margin:0 0 4px;font-weight:600;">${escapeHtml(weddingTitle)}</p>
        <p style="margin:0 0 16px;color:#565F5A;text-transform:capitalize;">${dateStr}${venue ? ` &middot; ${escapeHtml(venue)}` : ""}</p>
        ${attending
          ? `<p style="margin:0 0 8px;">${t.registeredIntro}</p><ul style="margin:0 0 16px;padding-left:20px;">${namesList || `<li>${t.you}</li>`}</ul><p style="margin:0;">${t.registeredOutro}</p>`
          : `<p style="margin:0;">${t.declinedBody}</p>`
        }
      `,
    }),
  };
}

export function guestListConfirmationEmail(weddingTitle: string, names: string[], lang: Lang = "nl") {
  const nl = lang === "nl";
  const heading = nl ? "Toegevoegd aan de gastenlijst" : "Added to the guest list";
  return {
    subject: `${heading} · ${weddingTitle}`,
    html: emailLayout({
      lang, heading,
      body: `
        <p>${nl ? "Deze namen staan op de gastenlijst voor" : "These names have been added to the guest list for"} <strong>${escapeHtml(weddingTitle)}</strong>.</p>
        <ul>${names.map(name => `<li>${escapeHtml(name)}</li>`).join("")}</ul>
      `,
    }),
  };
}

export function coupleWeddingInviteEmail(vendorName: string, weddingTitle: string, inviteUrl: string, lang: Lang = "nl"): { subject: string; html: string } {
  const t = translations[lang].emails.coupleWeddingInvite;
  return {
    subject: fmt(t.subject, { vendorName }),
    html: emailLayout({
      lang,
      heading: t.heading,
      body: `
        <p style="margin:0 0 12px;">${fmtHtml(t.body1, { vendorName, weddingTitle })}</p>
        <p style="margin:0;">${t.body2}</p>
      `,
      cta: { label: t.cta, url: inviteUrl },
      footnote: `${t.footnotePrefix} <a href="${escapeHtml(inviteUrl)}" style="color:#1C352B;word-break:break-all;">${escapeHtml(inviteUrl)}</a>`,
    }),
  };
}

export function teamInviteEmail(invitedByName: string, weddingTitle: string, acceptUrl: string, lang: Lang = "nl"): { subject: string; html: string } {
  const t = translations[lang].emails.teamInvite;
  return {
    subject: fmt(t.subject, { invitedByName }),
    html: emailLayout({
      lang,
      heading: t.heading,
      body: `
        <p style="margin:0 0 12px;">${fmtHtml(t.body1, { invitedByName, weddingTitle })}</p>
        <p style="margin:0;">${fmtHtml(t.body2, { invitedByName })}</p>
      `,
      cta: { label: t.cta, url: acceptUrl },
      footnote: `${t.footnotePrefix} <a href="${escapeHtml(acceptUrl)}" style="color:#1C352B;word-break:break-all;">${escapeHtml(acceptUrl)}</a>`,
    }),
  };
}

export function passwordResetEmail(resetUrl: string, lang: Lang = "nl"): { subject: string; html: string } {
  const t = translations[lang].emails.passwordReset;
  return {
    subject: t.subject,
    html: emailLayout({
      lang,
      heading: t.heading,
      body: `
        <p style="margin:0 0 12px;">${t.body1}</p>
        <p style="margin:0;">${t.body2}</p>
      `,
      cta: { label: t.cta, url: resetUrl },
      footnote: `${t.footnotePrefix} <a href="${escapeHtml(resetUrl)}" style="color:#1C352B;word-break:break-all;">${escapeHtml(resetUrl)}</a><br>${t.footnoteSuffix}`,
    }),
  };
}

export function adminPasswordResetEmail(resetUrl: string, lang: Lang = "nl"): { subject: string; html: string } {
  const t = translations[lang].emails.adminPasswordReset;
  return {
    subject: t.subject,
    html: emailLayout({
      lang,
      heading: t.heading,
      body: `
        <p style="margin:0 0 12px;">${t.body1}</p>
        <p style="margin:0;">${t.body2}</p>
      `,
      cta: { label: t.cta, url: resetUrl },
      footnote: `${t.footnotePrefix} <a href="${escapeHtml(resetUrl)}" style="color:#1C352B;word-break:break-all;">${escapeHtml(resetUrl)}</a>`,
    }),
  };
}

export function deleteRequestEmail(vendorName: string, confirmUrl: string, lang: Lang = "nl"): { subject: string; html: string } {
  const t = translations[lang].emails.deleteRequest;
  return {
    subject: t.subject,
    html: emailLayout({
      lang,
      heading: t.heading,
      body: `
        <p style="margin:0 0 12px;">${fmtHtml(t.body1, { vendorName })}</p>
        <p style="margin:0;">${t.body2}</p>
      `,
      cta: { label: t.cta, url: confirmUrl, danger: true },
      footnote: `${t.footnotePrefix} <a href="${escapeHtml(confirmUrl)}" style="color:#1C352B;word-break:break-all;">${escapeHtml(confirmUrl)}</a><br>${t.footnoteSuffix}`,
    }),
  };
}

// Naar het bruidspaar/team van een geplande bruiloft wanneer een gekoppelde
// leverancier zijn DreamDay-account verwijdert. Boekingsdata blijft bewaard.
export function vendorLeftWeddingEmail(vendorName: string, weddingTitle: string, lang: Lang = "nl"): { subject: string; html: string } {
  const t = translations[lang].emails.vendorLeftWedding;
  return {
    subject: fmt(t.subject, { vendorName }),
    html: emailLayout({
      lang,
      heading: t.heading,
      body: `
        <p style="margin:0 0 12px;">${fmtHtml(t.body1, { vendorName })}</p>
        <p style="margin:0 0 12px;">${fmtHtml(t.body2, { weddingTitle })}</p>
        <p style="margin:0;">${t.body3}</p>
      `,
    }),
  };
}

// Naar alle gekoppelde leveranciers wanneer een bruidspaar zijn account (en
// daarmee de bruiloft) verwijdert voor de trouwdag.
export function weddingCancelledEmail(vendorName: string, weddingTitle: string, weddingDate: string, lang: Lang = "nl"): { subject: string; html: string } {
  const t = translations[lang].emails.weddingCancelled;
  return {
    subject: fmt(t.subject, { weddingTitle }),
    html: emailLayout({
      lang,
      heading: t.heading,
      body: `
        <p style="margin:0 0 12px;">${fmtHtml(t.greeting, { vendorName })}</p>
        <p style="margin:0 0 12px;">${fmtHtml(t.body1, { weddingTitle, weddingDate })}</p>
        <p style="margin:0;">${t.body2}</p>
      `,
    }),
  };
}

export function deleteAdminNotificationEmail(vendorName: string, userEmail: string, lang: Lang = "nl"): { subject: string; html: string } {
  const t = translations[lang].emails.deleteAdminNotification;
  return {
    subject: fmt(t.subject, { vendorName }),
    html: emailLayout({
      lang,
      heading: t.heading,
      body: `
        <p style="margin:0 0 16px;">${fmtHtml(t.body, { vendorName })}</p>
        <table style="border-collapse:collapse;font-size:14px;width:100%;">
          <tr><td style="padding:6px 12px 6px 0;color:#565F5A;">${t.emailLabel}</td><td style="padding:6px 0;">${escapeHtml(userEmail)}</td></tr>
          <tr><td style="padding:6px 12px 6px 0;color:#565F5A;">${t.timeLabel}</td><td style="padding:6px 0;">${new Date().toLocaleString("nl-NL", { timeZone: "Europe/Amsterdam" })}</td></tr>
        </table>
      `,
    }),
  };
}
