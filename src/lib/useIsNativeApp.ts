"use client";

import { useSyncExternalStore } from "react";
import { isNativeAppUserAgent } from "@/lib/native-app";

const subscribe = () => () => {};

// Clientvariant van isNativeAppUserAgent. Op de server altijd false.
export function useIsNativeApp() {
  return useSyncExternalStore(subscribe, () => isNativeAppUserAgent(navigator.userAgent), () => false);
}
