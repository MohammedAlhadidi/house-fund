// يفتح التطبيق بسرعة ومع ضعف الاتصال. الملفات فقط، أما بيانات الصندوق فلا تخزن هنا
const C = 'fund-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== C) await caches.delete(k); await clients.claim(); })()));
const keep = async (k, r) => { if (r.ok) { const c = await caches.open(C); await c.put(k, r.clone()); const a = await c.keys(); for (const x of a.slice(0, Math.max(0, a.length - 60))) if (!x.url.endsWith('/')) await c.delete(x); } return r; };
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(registration.scope)) return;
  if (r.mode === 'navigate') { // الصفحة من الشبكة أولًا، وإن تأخرت فالنسخة المحفوظة
    const net = fetch(r, { cache: 'no-cache' }).then(x => keep(registration.scope, x));
    e.waitUntil(net.catch(() => {}));
    e.respondWith((async () => { const old = await caches.match(registration.scope); return old ? Promise.race([net.catch(() => old), new Promise(f => setTimeout(f, 3500, old))]) : net; })());
  } else if (u.pathname.includes('/assets/')) e.respondWith(caches.match(r).then(x => x || fetch(r).then(y => keep(r, y))));
});

const ar = s => String(s || '').replace(/(\d)\.(?=\d)/g, '$1٫').replace(/(\d),(?=\d)/g, '$1٬').replace(/[0-9]/g, c => String.fromCharCode(c.charCodeAt() + 1584));
self.addEventListener('push', e => { let d = {}; try { d = e.data.json(); } catch {} e.waitUntil(registration.showNotification(ar(d.title || 'لمّتنا'), { body: ar(d.body) || 'يوجد جديد في صندوق العائلة.', icon: 'icon-192.png', badge: 'badge.png', tag: d.tag, dir: 'rtl', lang: 'ar', data: d.url || './' })); });
self.addEventListener('notificationclick', e => { e.notification.close(); const u = new URL(e.notification.data, registration.scope); e.waitUntil((async () => { const c = (await clients.matchAll({ type: 'window' }))[0]; if (!c) return clients.openWindow(u.href); await c.focus(); try { await c.navigate(u.href); } catch {} })()); });
