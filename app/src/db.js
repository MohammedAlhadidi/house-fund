import { initializeApp } from 'firebase/app';
import { initializeAuth, browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, onAuthStateChanged, reauthenticateWithPopup, signInWithCredential, signOut } from 'firebase/auth';
import { initializeFirestore, connectFirestoreEmulator, collection, doc, onSnapshot, getDoc, getDocs, setDoc, deleteField, query, where, limit, writeBatch, serverTimestamp } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { build } from './fund.js';
import { firebaseConfig, CLIENT, NOTIFY_URL, SITE } from './config.js';

const app = initializeApp(firebaseConfig), test = import.meta.env.MODE === 'test';
const db = initializeFirestore(app, {}); // بلا تخزين محلي: قفل IndexedDB بين تبويبات Safari يعلّق الفتح
const fake = test && new URLSearchParams(location.search).get('as');
if (test) connectFirestoreEmulator(db, 'localhost', 8085, fake ? { mockUserToken: { sub: fake, email: fake, email_verified: true, firebase: { sign_in_provider: 'google.com' } } } : {});
const auth = test ? null : initializeAuth(app, { persistence: browserLocalPersistence });
if (auth) auth.languageCode = 'ar';

export const newId = () => doc(collection(db, 'x')).id;
// النوافذ المنبثقة تتعطل في Safari وتطبيق الشاشة: ننتقل إلى Google في الصفحة نفسها ثم نعود ومعنا رمز مؤقت
export const signInHere = () => {
  const state = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  localStorage.setItem('oauth', state);
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: CLIENT, redirect_uri: SITE, response_type: 'token', scope: 'openid email profile', prompt: 'select_account', hl: 'ar', state }));
};
export let backErr = '';
const returned = (async () => {
  const h = new URLSearchParams(location.hash.slice(1)); if (!auth || !h.has('state')) return;
  history.replaceState(null, '', location.pathname);
  let mine = null; try { mine = localStorage.getItem('oauth'); localStorage.removeItem('oauth'); } catch {}
  if (!mine || h.get('state') !== mine) { backErr = 'state'; return; }
  if (!h.get('access_token')) { backErr = h.get('error') === 'access_denied' ? '' : h.get('error') || 'token'; return; }
  try { await signInWithCredential(auth, GoogleAuthProvider.credential(null, h.get('access_token'))); } catch (e) { console.error(e.code); backErr = e.code || 'net'; }
})();
// تطبيق الشاشة في الآيفون لا يشارك Safari الدخول: رمز Google قصير المدة ينقله عند الحاجة
export const appCode = async () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ login_hint: auth.currentUser.email }); return GoogleAuthProvider.credentialFromResult(await reauthenticateWithPopup(auth.currentUser, p, browserPopupRedirectResolver))?.idToken; };
export const codeIn = t => signInWithCredential(auth, GoogleAuthProvider.credential(t.trim()));
export const leave = async () => { if (auth) await signOut(auth); location.replace(location.pathname); };

// ops: { p: 'members/x', d: {...} } للحفظ، { p, d, m: 1 } لتعديل جزء، { p, x: 1 } للحذف
let later;
export async function write(ops) {
  clearTimeout(later); later = setTimeout(() => mailer('sync', ''), 10000);
  const b = writeBatch(db);
  for (const o of ops) { const r = doc(db, o.p); o.x ? b.delete(r) : o.m ? b.update(r, o.d) : b.set(r, o.d); }
  // دون اتصال تبقى الدفعة في الجهاز وترسل لاحقًا، فلا ننتظر إلى الأبد
  return Promise.race([b.commit().then(() => 'ok'), new Promise(r => setTimeout(r, 6000, 'later'))]);
}
export const stamp = serverTimestamp;
// البريد يرسله كود Google Apps Script. تعذره لا يلغي ما حُفظ
export const mailer = async (f, arg) => !!(await send(f, arg))?.ok;
async function send(f, arg) {
  if (!NOTIFY_URL || !auth?.currentUser) return null;
  try { const t = await auth.currentUser.getIdToken(); const r = await fetch(NOTIFY_URL, { method: 'POST', body: JSON.stringify({ f, a: [t, arg] }) }); return await r.json(); } catch { return null; }
}
// إشعار الأفراد بما فعله المدير. ما يمكن التراجع عنه ينتظر حتى تنتهي مهلة التراجع
export const tell = (o, undo) => { setTimeout(() => mailer('event', JSON.stringify(o)), undo ? 8000 : 0); };

/* إشعارات الهاتف */
export const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const sub = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
const plainSub = s => { const j = s.toJSON(); return JSON.stringify({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }); };
export const pushOn = async () => !!(canPush && Notification.permission === 'granted' && await sub());
export async function enablePush() {
  if (await Notification.requestPermission() !== 'granted') return 'denied';
  const k = (await send('key', ''))?.key; if (!k) return 'server';
  const reg = await navigator.serviceWorker.ready, raw = Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt());
  await (await reg.pushManager.getSubscription())?.unsubscribe();
  const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
  if (await mailer('sub', plainSub(s))) return 'ok';
  await s.unsubscribe(); return 'server';
}
export async function disablePush() { const s = await sub(); if (s) { await mailer('unsub', s.endpoint); await s.unsubscribe(); } }
// مرتين في اليوم على الأكثر: تحديث نسخة التذكير وعنوان هذا الجهاز
export async function refresh() {
  try { if (Date.now() - localStorage.getItem('sync') < 432e5) return; const s = await pushOn() && await sub(); if (await mailer(s ? 'sub' : 'sync', s ? plainSub(s) : '')) localStorage.setItem('sync', Date.now()); } catch {}
}

/* صورة الإيصال: تُصغَّر في الهاتف وتُحفظ في قاعدة البيانات نفسها */
export async function shrink(file) {
  const u = URL.createObjectURL(file), i = new Image();
  try {
    await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = u; });
    for (let side = 1500, q = 0.72; ; side *= 0.8, q -= 0.06) {
      const k = Math.min(1, side / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0, c.width, c.height);
      const s = c.toDataURL('image/jpeg', Math.max(0.4, q)); if (s.length < 240000 || side < 500) return s;
    }
  } finally { URL.revokeObjectURL(u); }
}
// تعيد معرّف الإيصال، أو فراغًا إن تعذر حفظه
export async function saveSlip(member, img, bill) {
  const id = newId();
  try { await Promise.race([setDoc(doc(db, (bill ? 'bills/' : 'receipts/') + id), { ...(!bill && { member }), img, at: serverTimestamp() }), new Promise((_, no) => setTimeout(no, 20000, new Error('slow')))]); return id; } catch (e) { console.error('slip', e?.code || e?.message); return ''; }
}
// في فبراير من كل سنة تُحذف صور السنوات السابقة. شهر يناير مهلة لمراجعتها. الدفعات نفسها لا تُحذف
export const slipLimit = (d = new Date()) => (d.getFullYear() - (d.getMonth() < 1 ? 1 : 0)) + '-01-01';
export async function cleanSlips(F) {
  const end = slipLimit(), old = [...F.P.values()].filter(p => p.rc && p.at < end).slice(0, 200), wait = new Set(F.C.map(c => c.rc)), b = writeBatch(db);
  for (const p of old) b.update(doc(db, 'payments/' + p.member + '_' + p.month), { rc: deleteField() });
  for (const id of new Set(old.map(p => p.rc))) if (!wait.has(id)) b.delete(doc(db, 'receipts/' + id));
  if (old.length) await b.commit();
  // صور بقيت بلا دفعة، مثل دفعة ألغاها المدير
  try { if (localStorage.getItem('slips') === end) return; } catch {}
  const used = new Set([...wait, ...[...F.P.values()].map(p => p.rc)]), s = await getDocs(query(collection(db, 'receipts'), where('at', '<', new Date(end + 'T00:00')), limit(20))), c = writeBatch(db); let n = 0;
  s.docs.forEach(d => { if (!used.has(d.id)) { c.delete(d.ref); n++; } });
  if (n) await c.commit(); if (s.size < 20) try { localStorage.setItem('slips', end); } catch {}
}
export const readSlip = async (id, bill) => (await getDoc(doc(db, (bill ? 'bills/' : 'receipts/') + id))).data()?.img;

// دون اتصال تعطي Firestore نتيجة فارغة مؤقتة، فلا نصدق الفراغ حتى يؤكده الخادم
const listen = (ref, ok, bad) => onSnapshot(ref, { includeMetadataChanges: true }, s => { if (!(s.metadata.fromCache && (s.docs ? s.empty : !s.exists()))) ok(s); }, bad);
const COLS = ['members', 'payments', 'entries', 'claims'];
export function useFund() {
  const [user, setUser] = useState(undefined), [me, setMe] = useState(undefined), [access, setAccess] = useState(undefined), [data, setData] = useState({}), [err, setErr] = useState(''), [slow, setSlow] = useState(false), [seen, setSeen] = useState(null), [news, setNews] = useState(null);
  useEffect(() => test ? setUser(fake ? { email: fake, displayName: '' } : null) : (() => { let off, end; returned.then(() => { if (!end) off = onAuthStateChanged(auth, setUser); }); return () => { end = 1; off?.(); }; })(), []);
  const mail = user?.email?.toLowerCase();
  useEffect(() => { if (mail) return listen(doc(db, 'access', mail), s => setMe(s.exists() ? s.data() : null), e => { console.error(e); setMe(null); }); }, [mail]);
  const role = me && me.role, member = me && me.member;
  useEffect(() => {
    if (!mail || me === undefined) return;
    setErr(''); setAccess(undefined);
    const bad = e => { console.error(e.code); setErr(e.code === 'permission-denied' ? 'denied' : e.code || 'net'); };
    const put = (k, v) => setData(o => ({ ...o, [k]: v }));
    const off = [listen(collection(db, 'access'), s => setAccess(s.docs.map(d => ({ ...d.data(), id: d.id }))), () => setAccess(null)),
      listen(doc(db, 'settings/main'), s => put('cfg', s.exists() ? s.data() : null), bad),
      ...COLS.map(c => listen(collection(db, c), s => put(c, s.docs.map(d => ({ ...d.data(), id: d.id }))), bad))];
    return () => off.forEach(f => f());
  }, [mail, me === undefined, role, member]);
  // آخر دخول: يكتبه كل فرد عن نفسه مرة كل عشر دقائق على الأكثر، ويقرؤه المدير فقط
  useEffect(() => {
    if (!member) return;
    const mark = () => { try { if (document.visibilityState !== 'visible' || Date.now() - localStorage.getItem('seen-' + member) < 6e5) return; localStorage.setItem('seen-' + member, Date.now()); } catch {} setDoc(doc(db, 'seen', member), { at: serverTimestamp() }).catch(() => { try { localStorage.removeItem('seen-' + member); } catch {} }); };
    mark(); document.addEventListener('visibilitychange', mark); return () => document.removeEventListener('visibilitychange', mark);
  }, [member]);
  const boss = Array.isArray(access);
  useEffect(() => { if (boss) return listen(collection(db, 'seen'), s => setSeen(Object.fromEntries(s.docs.map(d => [d.id, d.data({ serverTimestamps: 'estimate' }).at?.toMillis() || 0]))), () => setSeen(null)); setSeen(null); }, [boss, mail]);
  useEffect(() => { if (mail && me !== undefined) return listen(doc(db, 'settings/news'), s => { const d = s.exists() && s.data({ serverTimestamps: 'estimate' }); setNews(d ? { text: d.text, at: d.at.toMillis() } : null); }, () => setNews(null)); }, [mail, me === undefined, role, member]);
  const loaded = access !== undefined && data.cfg !== undefined && COLS.every(c => data[c]);
  // إن طال الفتح نعرض أين توقف بدل شاشة انتظار بلا نهاية
  const step = user === undefined ? 'auth' : !user ? '' : me === undefined ? 'account' : !loaded ? 'data' : '';
  useEffect(() => { setSlow(false); if (step) { const t = setTimeout(setSlow, 9000, true); return () => clearTimeout(t); } }, [step]);
  const F = useMemo(() => loaded && data.cfg ? build({ ...data, access, seen }) : null, [data, access, loaded, seen]);
  return { news, user, me: me?.member || null, admin: Array.isArray(access), access: access || [], F, loaded, denied: err === 'denied', stuck: err && err !== 'denied' ? err : slow ? step : '', cfg: data.cfg };
}
