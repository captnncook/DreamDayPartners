type DateValue = Date | string;

function dateKey(value: DateValue) {
  return typeof value === "string" ? value.slice(0, 10) : value.toISOString().slice(0, 10);
}

export function timelineDays(start: DateValue, end?: DateValue | null) {
  const first = dateKey(start);
  const last = end ? dateKey(end) : first;
  const cursor = new Date(first);
  const days = [first];
  while (days.length < 14) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const next = dateKey(cursor);
    if (next > last) break;
    days.push(next);
  }
  return days;
}

// Legacy schedules without a date, or outside the current date range, belong to the first day.
export function timelineDayIndex(days: string[], date?: DateValue | null) {
  return date ? Math.max(0, days.indexOf(dateKey(date))) : 0;
}
