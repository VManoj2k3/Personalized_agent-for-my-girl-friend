"use client";
// Bridge to the Android app shell (android-app/). Only active when running inside it.

type Bridge = { postMessage: (s: string) => void };
type W = Window & {
  ReactNativeWebView?: Bridge;
  __nativePhoto?: (dataUri: string, i: number, total: number) => void;
  __nativePhotosDone?: (n: number) => void;
  __nativeSaved?: () => void;
  __nativeError?: (msg: string) => void;
};
const w = () => (typeof window === "undefined" ? undefined : (window as W));

export const isNativeApp = () => !!w()?.ReactNativeWebView;

async function dataUriToFile(dataUri: string, i: number): Promise<File> {
  const blob = await (await fetch(dataUri)).blob();
  return new File([blob], `gallery-${i}.jpg`, { type: "image/jpeg" });
}

/** Ask the native app to read the last `days` days of photos straight from her gallery. */
export function scanGallery(days: number, cb: { progress: (got: number, total: number) => void; done: (files: File[]) => void; error: (msg: string) => void }) {
  const win = w();
  if (!win?.ReactNativeWebView) return cb.error("Only available in the Varsha Android app");
  const files: File[] = [];
  const pending: Promise<void>[] = [];
  win.__nativePhoto = (dataUri, i, total) => {
    pending.push(dataUriToFile(dataUri, i).then((f) => { files[i] = f; cb.progress(files.filter(Boolean).length, total); }));
  };
  win.__nativePhotosDone = async () => {
    await Promise.all(pending);
    cb.done(files.filter(Boolean));
  };
  win.__nativeError = cb.error;
  win.ReactNativeWebView.postMessage(JSON.stringify({ type: "scanGallery", days }));
}

/** Save an image into her gallery through the native app. */
export function saveToGalleryNative(dataUri: string): Promise<void> {
  const win = w();
  if (!win?.ReactNativeWebView) return Promise.reject(new Error("not in app"));
  return new Promise((resolve, reject) => {
    win.__nativeSaved = () => resolve();
    win.__nativeError = (m) => reject(new Error(m));
    win.ReactNativeWebView!.postMessage(JSON.stringify({ type: "saveImage", dataUri }));
  });
}
