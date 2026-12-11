self.addEventListener("push", event => {
  if (!event.data) return;
  const message = event.data.json();
  if (typeof message.id !== "string") return;
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const foreground = tabs.some(tab => tab.focused && new URL(tab.url).pathname.startsWith("/app"));
    await self.registration.showNotification(message.title || "TopRank AI", {
      body: message.body, icon: "/favicon.ico", tag: message.id, data: { id: message.id }, silent: foreground,
    });
    for (const tab of tabs) tab.postMessage({ type: "toprank-inbox" });
  })());
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    let path = "/app/notifications";
    try {
      const response = await fetch("/api/notifications", { method: "POST", credentials: "same-origin",
        headers: { "content-type": "application/json" }, body: JSON.stringify({ id: event.notification.data.id }) });
      if (response.ok) path = (await response.json()).href;
    } catch { /* Open the inbox if the device is offline. */ }
    const url = new URL(path, self.location.origin);
    if (url.origin !== self.location.origin) return;
    const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const tab of tabs) tab.postMessage({ type: "toprank-inbox" });
    const existing = tabs.find(tab => new URL(tab.url).pathname.startsWith("/app"));
    if (existing) {
      const navigated = await existing.navigate(url.href);
      if (navigated) return navigated.focus();
    }
    return self.clients.openWindow(url.href);
  })());
});
