"use client";
import { useEffect } from "react";
import { isNativeApp, registerNativePush } from "@/lib/native";

// Registers the service worker (Android share target + web notifications) and, inside the
// Android app, native notifications (asks permission once, then silently re-registers).
export default function RegisterSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (isNativeApp() && location.pathname !== "/login") registerNativePush().catch(() => {});
  }, []);
  return null;
}
