// De iOS- en Android-app (Capacitor) voegen deze markering toe aan de
// user-agent, zie appendUserAgent in capacitor.config.ts.
//
// In de app ontbreken onderdelen die de App Store niet toestaat: betalen via
// Stripe (richtlijn 3.1.1) en inloggen met Google, dat in een webview
// geblokkeerd wordt en dan ook Sign in with Apple zou vereisen (4.8).
const NATIVE_APP_UA_MARKER = "DreamDayApp";

export function isNativeAppUserAgent(userAgent: string | null | undefined) {
  return !!userAgent?.includes(NATIVE_APP_UA_MARKER);
}
