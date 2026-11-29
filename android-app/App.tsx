import { useEffect, useRef, useState, type ComponentType, type Ref } from "react";
import { ActivityIndicator, BackHandler, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from "react-native-webview";
import { APP_URL } from "./config";
import type { Asset } from "expo-media-library/legacy";
import { ensurePermission, findRecentPhotos, saveToGallery, toDataUri } from "./gallery";
import { getPushToken, onNotificationTap } from "./push";

// The whole app is the web app; this shell adds one native power: reading her gallery directly.
// Web page -> native:  window.ReactNativeWebView.postMessage(JSON.stringify({ type: "scanGallery", days: 7 }))
//                      window.ReactNativeWebView.postMessage(JSON.stringify({ type: "saveImage", dataUri }))
//                      { type: "scanThumbs", days, max }  -> small previews of many photos, for AI shortlisting
//                      { type: "getPhotos", ids }         -> full-quality versions of the chosen ones
//                      { type: "getPushToken" }           -> this phone's push token, for native notifications
// Native -> web page:  window.__nativePhoto(dataUri, index, total), window.__nativePhotosDone(count),
//                      window.__nativeSaved(), window.__nativeError(msg),
//                      window.__nativeThumb(dataUri, id, index, total), window.__nativeThumbsDone(count),
//                      window.__nativePushToken(token)
// react-native-webview 14.0.1's prop types collapse to `never` under React Native 0.88's types
// (type-level mismatch only; the props below are the library's documented ones).
const WV = WebView as unknown as ComponentType<Record<string, unknown> & { ref?: Ref<WebView> }>;

export default function App() {
  const web = useRef<WebView>(null);
  const canGoBack = useRef(false);
  const [status, setStatus] = useState("");
  const scanned = useRef(new Map<string, Asset>()); // assets from the last thumbnail scan, by id
  const [startUrl] = useState(APP_URL);

  // Tapping a notification opens its page (e.g. /story) inside the app.
  useEffect(
    () =>
      onNotificationTap((path) => {
        web.current?.injectJavaScript(`window.location.href = ${JSON.stringify(path)}; true;`);
      }),
    [],
  );

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (canGoBack.current) {
        web.current?.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, []);

  const call = (fn: string, ...args: unknown[]) =>
    web.current?.injectJavaScript(`window.${fn} && window.${fn}(${args.map((a) => JSON.stringify(a)).join(",")}); true;`);

  async function scan(days: number) {
    try {
      if (!(await ensurePermission())) return call("__nativeError", "Gallery permission was not given. You can allow it in Android Settings → Apps → Varsha → Permissions.");
      setStatus("Looking through your gallery…");
      const assets = await findRecentPhotos(days);
      if (assets.length === 0) return call("__nativeError", `No photos found from the last ${days} days.`);
      let sent = 0;
      for (const a of assets) {
        setStatus(`Preparing photo ${sent + 1} of ${assets.length}…`);
        try {
          call("__nativePhoto", await toDataUri(a), sent, assets.length);
          sent++;
        } catch {
          // unreadable file (e.g. cloud-only) - skip it
        }
      }
      call("__nativePhotosDone", sent);
    } catch (e) {
      call("__nativeError", `Gallery scan failed: ${(e as Error).message}`);
    } finally {
      setStatus("");
    }
  }

  async function scanThumbs(days: number, max: number) {
    try {
      if (!(await ensurePermission())) return call("__nativeError", "Gallery permission was not given. You can allow it in Android Settings → Apps → Varsha → Permissions.");
      setStatus("Looking through your gallery…");
      const assets = await findRecentPhotos(days, max);
      if (assets.length === 0) return call("__nativeError", `No photos found from the last ${days} days.`);
      scanned.current = new Map(assets.map((a) => [a.id, a]));
      let sent = 0;
      for (const a of assets) {
        if (sent % 10 === 0) setStatus(`Making previews ${sent + 1}-${Math.min(sent + 10, assets.length)} of ${assets.length}…`);
        try {
          call("__nativeThumb", await toDataUri(a, 320, 0.6), a.id, sent, assets.length);
          sent++;
        } catch {
          /* skip unreadable */
        }
      }
      call("__nativeThumbsDone", sent);
    } catch (e) {
      call("__nativeError", `Gallery scan failed: ${(e as Error).message}`);
    } finally {
      setStatus("");
    }
  }

  async function getPhotos(ids: string[]) {
    try {
      const assets = ids.map((id) => scanned.current.get(id)).filter((a): a is Asset => !!a);
      let sent = 0;
      for (const a of assets) {
        setStatus(`Preparing photo ${sent + 1} of ${assets.length}…`);
        try {
          call("__nativePhoto", await toDataUri(a), sent, assets.length);
          sent++;
        } catch {
          /* skip */
        }
      }
      call("__nativePhotosDone", sent);
    } catch (e) {
      call("__nativeError", `Could not load photos: ${(e as Error).message}`);
    } finally {
      setStatus("");
    }
  }

  function onMessage(e: WebViewMessageEvent) {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg?.type === "scanGallery") scan(Math.min(365, Math.max(1, Number(msg.days) || 7)));
      if (msg?.type === "scanThumbs") scanThumbs(Math.min(3650, Math.max(1, Number(msg.days) || 30)), Math.min(300, Math.max(1, Number(msg.max) || 300)));
      if (msg?.type === "getPhotos" && Array.isArray(msg.ids)) getPhotos(msg.ids.slice(0, 30).map(String));
      if (msg?.type === "getPushToken") {
        getPushToken()
          .then((t) => call("__nativePushToken", t))
          .catch((err: Error) => call("__nativeError", err.message));
      }
      if (msg?.type === "saveImage" && typeof msg.dataUri === "string") {
        saveToGallery(msg.dataUri)
          .then(() => call("__nativeSaved"))
          .catch((err: Error) => call("__nativeError", `Could not save: ${err.message}`));
      }
    } catch {
      /* not for us */
    }
  }

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />
      <WV
        ref={web}
        source={{ uri: startUrl }}
        style={styles.root}
        onMessage={onMessage}
        onNavigationStateChange={(s: WebViewNavigation) => (canGoBack.current = s.canGoBack)}
        sharedCookiesEnabled
        domStorageEnabled
        javaScriptEnabled
        allowsBackForwardNavigationGestures
        startInLoadingState
        renderLoading={() => (
          <View style={styles.center}>
            <ActivityIndicator color="#d9788c" size="large" />
          </View>
        )}
      />
      {status ? (
        <View style={styles.toast}>
          <ActivityIndicator color="#fff" />
          <Text style={styles.toastText}>{status}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fbf6f1", paddingTop: 28 },
  center: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", backgroundColor: "#fbf6f1" },
  toast: { position: "absolute", left: 16, right: 16, bottom: 90, flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: "#3b2f2a", padding: 14, borderRadius: 16 },
  toastText: { color: "#fff", fontSize: 14 },
});
