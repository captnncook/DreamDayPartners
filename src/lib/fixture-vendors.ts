import { isDemoMode } from "./demo-mode";

const fixtureVendorIds = [
  "vendor-bloemist-01",
  "vendor-dj-01",
  "vendor-catering-01",
  "vendor-fotograaf-01",
  "vendor-videograaf-01",
  "vendor-locatie-01",
  "vendor-bakker-01",
  "vendor-haar-01",
  "vendor-band-01",
  "vendor-vervoer-01",
  "vendor-planner-01",
];

export function fixtureVendorFilter() {
  return isDemoMode() ? {} : { NOT: { id: { in: fixtureVendorIds } } };
}

export function isHiddenFixtureVendor(id: string) {
  return !isDemoMode() && fixtureVendorIds.includes(id);
}
