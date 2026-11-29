"use client";
import { useEffect } from "react";

// Registers the service worker on every visit (needed for the Android share target + notifications).
export default function RegisterSW() {
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}
