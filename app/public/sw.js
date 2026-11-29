self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// Android "Share to Varsha" target: photos shared from Gallery/Google Photos are kept on the phone
// (Cache Storage) and handed to the Photo dump page. Nothing is uploaded until she taps "Make my posts".
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "POST" || url.pathname !== "/share-target") return;
  e.respondWith(
    (async () => {
      const form = await e.request.formData();
      const files = form.getAll("photos").filter((f) => f && f.size);
      const cache = await caches.open("shared-photos");
      for (const k of await cache.keys()) await cache.delete(k);
      await Promise.all(files.slice(0, 30).map((f, i) => cache.put(`/shared-photo/${i}`, new Response(f, { headers: { "Content-Type": f.type || "image/jpeg" } }))));
      return Response.redirect(`/dump?shared=${Math.min(files.length, 30)}`, 303);
    })(),
  );
});

self.addEventListener("push", (e) => {
  const d = e.data ? e.data.json() : { title: "Hey Varsha", body: "", url: "/" };
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body, icon: "/icon-192.png", data: { url: d.url } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.openWindow(e.notification.data?.url || "/"));
});
