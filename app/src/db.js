import { initializeApp } from 'firebase/app';
import { initializeAuth, browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { initializeFirestore, connectFirestoreEmulator, collection, doc, onSnapshot, writeBatch, serverTimestamp } from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import { build } from './fund.js';
import { firebaseConfig, NOTIFY_URL } from './config.js';

const app = initializeApp(firebaseConfig), test = import.meta.env.MODE === 'test';
const db = initializeFirestore(app, {}); // بلا تخزين محلي: قفل IndexedDB بين تبويبات Safari يعلّق الفتح
const fake = test && new URLSearchParams(location.search).get('as');
if (test) connectFirestoreEmulator(db, 'localhost', 8085, fake ? { mockUserToken: { sub: fake, email: fake, email_verified: true, firebase: { sign_in_provider: 'google.com' } } } : {});
const auth = test ? null : initializeAuth(app, { persistence: browserLocalPersistence });
if (auth) auth.languageCode = 'ar';

export const newId = () => doc(collection(db, 'x')).id;
export const signIn = () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return signInWithPopup(auth, p, browserPopupRedirectResolver); };
export const leave = async () => { if (auth) await signOut(auth); location.replace(location.pathname); };

// ops: { p: 'members/x', d: {...} } للحفظ، { p, d, m: 1 } لتعديل جزء، { p, x: 1 } للحذف
export async function write(ops) {
  const b = writeBatch(db);
  for (const o of ops) { const r = doc(db, o.p); o.x ? b.delete(r) : o.m ? b.update(r, o.d) : b.set(r, o.d); }
  // دون اتصال تبقى الدفعة في الجهاز وترسل لاحقًا، فلا ننتظر إلى الأبد
  return Promise.race([b.commit().then(() => 'ok'), new Promise(r => setTimeout(r, 6000, 'later'))]);
}
export const stamp = serverTimestamp;
// البريد يرسله كود Google Apps Script. تعذره لا يلغي ما حُفظ
export async function mailer(f, arg) {
  if (!NOTIFY_URL || !auth?.currentUser) return false;
  try { const t = await auth.currentUser.getIdToken(); const r = await fetch(NOTIFY_URL, { method: 'POST', body: JSON.stringify({ f, a: [t, arg] }) }); return !!(await r.json()).ok; } catch { return false; }
}

// دون اتصال تعطي Firestore نتيجة فارغة مؤقتة، فلا نصدق الفراغ حتى يؤكده الخادم
const listen = (ref, ok, bad) => onSnapshot(ref, { includeMetadataChanges: true }, s => { if (!(s.metadata.fromCache && (s.docs ? s.empty : !s.exists()))) ok(s); }, bad);
const COLS = ['members', 'payments', 'entries', 'claims'];
export function useFund() {
  const [user, setUser] = useState(undefined), [me, setMe] = useState(undefined), [access, setAccess] = useState(undefined), [data, setData] = useState({}), [err, setErr] = useState(''), [slow, setSlow] = useState(false);
  useEffect(() => test ? setUser(fake ? { email: fake, displayName: '' } : null) : onAuthStateChanged(auth, setUser), []);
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
  const loaded = access !== undefined && data.cfg !== undefined && COLS.every(c => data[c]);
  // إن طال الفتح نعرض أين توقف بدل شاشة انتظار بلا نهاية
  const step = user === undefined ? 'auth' : !user ? '' : me === undefined ? 'account' : !loaded ? 'data' : '';
  useEffect(() => { setSlow(false); if (step) { const t = setTimeout(setSlow, 9000, true); return () => clearTimeout(t); } }, [step]);
  const F = useMemo(() => loaded && data.cfg ? build({ ...data, access }) : null, [data, access, loaded]);
  return { user, me: me?.member || null, admin: Array.isArray(access), access: access || [], F, loaded, denied: err === 'denied', stuck: err && err !== 'denied' ? err : slow ? step : '', cfg: data.cfg };
}
