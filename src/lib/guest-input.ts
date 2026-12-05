export function guestText(value: unknown, limit: number) {
  return typeof value === "string" ? value.trim().slice(0, limit) || null : null;
}

export function guestEmail(value: unknown) {
  const email = guestText(value, 254)?.toLowerCase();
  return email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

export function guestInput(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const input = value as Record<string, unknown>;
  const name = guestText(input.name, 160);
  const email = guestEmail(input.email);
  if (!name || (guestText(input.email, 254) && !email)) return null;
  return {
    name,
    email,
    phone: guestText(input.phone, 50),
    dietary: guestText(input.dietary, 1000),
    allergies: guestText(input.allergies, 1000),
    isChild: input.isChild === true,
    side: input.side === "bride" || input.side === "groom" ? input.side : "both",
  };
}

export function weddingPartnerNames(ownerName: string | null, title: string) {
  const split = (value: string) => value.replace(/^bruiloft\s+(?:van\s+)?/i, "").split(/\s+(?:&|en|and|\+)\s+/i).map(name => name.trim());
  const owner = split(ownerName ?? "");
  const fromTitle = split(title);
  return owner.length === 2 ? owner : fromTitle.length === 2 ? fromTitle : [ownerName, null];
}
