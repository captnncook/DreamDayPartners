export const EVENT_KINDS: Record<string, string> = {
  beurs: "Bruidsbeurs",
  open_dag: "Open dag",
  overig: "Evenement",
};

const dateFormat = new Intl.DateTimeFormat("nl-NL", { dateStyle: "long", timeZone: "UTC" });

export function eventToday() {
  return new Intl.DateTimeFormat("en-CA", { dateStyle: "short", timeZone: "Europe/Amsterdam" }).format(new Date());
}

export function eventDates(start: string, end: string) {
  const firstDay = dateFormat.format(new Date(start));
  return start === end ? firstDay : `${firstDay} – ${dateFormat.format(new Date(end))}`;
}
