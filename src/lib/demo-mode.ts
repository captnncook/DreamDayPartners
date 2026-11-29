// Server-side only. Never enable on a deployment connected to real customer data.
export function isDemoMode(): boolean {
  return process.env.DEMO_MODE === "true" &&
    process.env.DEMO_ISOLATION_CONFIRMED === "true";
}
