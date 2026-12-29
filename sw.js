// إشعار رسالة الدعم، والضغط يفتح محادثتها. ولا يحفظ شيئًا من الصفحة. الآيفون من 18.4 يعرضه بنفسه من الصيغة نفسها
self.addEventListener('push', (e) => {
  const n = e.data?.json().notification ?? {};
  e.waitUntil(self.registration.showNotification(n.title ?? 'رسالة دعم جديدة', { body: n.body, lang: 'ar', dir: 'rtl', icon: 'img/admin-192.png', data: n.navigate }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const { scope } = self.registration, to = String(e.notification.data ?? '').startsWith(scope) ? e.notification.data : `${scope}#support`;
  e.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window' });
    if (!open) return self.clients.openWindow(to);
    await open.focus().catch(() => {});
    open.postMessage({ open: new URL(to).hash });
  })());
});
