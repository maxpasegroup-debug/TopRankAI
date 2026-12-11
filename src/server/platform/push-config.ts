export function pushKeys(): { publicKey: string; privateKey: string } | null {
  try {
    const keys = JSON.parse(process.env.PUSH_VAPID_KEYS || "null");
    return keys?.publicKey && keys.privateKey ? keys : null;
  } catch { return null; }
}

export function validPushEndpoint(value: string) {
  try {
    const url = new URL(value);
    return value.length <= 1500 && url.protocol === "https:" && !url.port && !url.username && !url.password &&
      (url.hostname === "fcm.googleapis.com" || url.hostname === "updates.push.services.mozilla.com" ||
       url.hostname === "web.push.apple.com" || url.hostname.endsWith(".notify.windows.com"));
  } catch { return false; }
}
