export function groupNavigation<T extends { href: string }>(items: T[], english: boolean): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const path = item.href;
    const group = path.startsWith("/admin") ? "Beheer" :
      ["/instellingen", "/leveranciers/mijn-profiel", "/leveranciers/analytics"].includes(path) ? "Mijn account" :
      ["/dm", "/dream-team", "/vendors", "/leveranciers"].includes(path) ? "Samenwerken" :
      path === "/dashboard" ? "Overzicht" : "Bruiloft plannen";
    groups.set(group, [...(groups.get(group) ?? []), item]);
  }
  return ["Overzicht", "Bruiloft plannen", "Samenwerken", "Beheer", "Mijn account"].flatMap(name => {
    const links = groups.get(name);
    const labels: Record<string, string> = { Overzicht: "Overview", "Bruiloft plannen": "Wedding planning", Samenwerken: "Collaboration", Beheer: "Administration", "Mijn account": "My account" };
    return links ? [[english ? labels[name] : name, links] as [string, T[]]] : [];
  });
}
