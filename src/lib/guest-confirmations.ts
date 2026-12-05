import { sendGuestConfirmationBatch, rsvpConfirmationEmail, guestListConfirmationEmail } from "./mail";

type Contact = { email: string | null; name: string };
type Wedding = { title: string; date: Date; venue: string | null };

export async function confirmGuests(wedding: Wedding, guests: Contact[], contactEmail: string | null, kind: "rsvp-confirmed" | "rsvp-declined" | "guest-list", lang: "nl" | "en" = "nl") {
  const recipients = new Map<string, string[]>();
  if (contactEmail) recipients.set(contactEmail, guests.map(guest => guest.name));
  else for (const guest of guests) {
    if (guest.email) recipients.set(guest.email, [...(recipients.get(guest.email) ?? []), guest.name]);
  }

  await sendGuestConfirmationBatch(Array.from(recipients, ([to, names]) => ({
    to,
    ...(kind === "guest-list" ? guestListConfirmationEmail(wedding.title, names, lang)
      : rsvpConfirmationEmail(wedding.title, wedding.date, wedding.venue, kind === "rsvp-confirmed", names, lang)),
  })));
}
