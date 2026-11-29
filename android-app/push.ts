// Native push notifications (Expo Push Service -> Firebase Cloud Messaging -> this phone).
// The web app inside the WebView asks for the token and saves it on the server with her login.
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";

// Show notifications even while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
});

export const CHANNEL_ID = "default";

/** Ask permission (first time) and return this phone's Expo push token. */
export async function getPushToken(): Promise<string> {
  // On Android the permission prompt only appears once a channel exists.
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: "Reminders",
    // eslint-disable-next-line import/namespace -- exported via re-export; the lint rule cannot follow it (tsc verifies it)
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 120, 200],
    lightColor: "#6b8f71",
  });
  let perm = await Notifications.getPermissionsAsync();
  if (perm.status !== "granted") perm = await Notifications.requestPermissionsAsync();
  if (perm.status !== "granted") throw new Error("Notifications are turned off for Varsha. Turn them on in Android Settings → Apps → Varsha → Notifications.");
  const projectId = Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;
  if (!projectId) throw new Error("App isn't linked to EAS yet (run: npx eas-cli@latest init).");
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

/** Calls `open(url)` when she taps a notification (also when the tap launched the app). */
export function onNotificationTap(open: (url: string) => void): () => void {
  const urlOf = (r: Notifications.NotificationResponse | null) => {
    const u = r?.notification?.request?.content?.data?.url;
    return typeof u === "string" && u.startsWith("/") ? u : null;
  };
  Notifications.getLastNotificationResponseAsync().then((r) => {
    const u = urlOf(r);
    if (u) open(u);
  });
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    const u = urlOf(r);
    if (u) open(u);
  });
  return () => sub.remove();
}
