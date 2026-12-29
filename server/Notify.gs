/**
 * بريد صندوق العائلة وإشعارات الهاتف. البيانات في Firebase، وهذا الكود يرسل الرسائل فقط.
 * لا يثق بما ترسله الصفحة: يقرأ الدفعة والصلاحية من Firebase بهوية الشخص نفسه.
 */
const PROJECT = 'house-fund-d4ca3';
const SITE = 'https://mohammedalhadidi.github.io/house-fund/';
const MONTHS_ = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const APP_NAME = 'لمّتنا';
const VERSION = 6; // الإعلان والمصروف يصلان للجميع، ومعهم من كتبهما
const PAY_DAY = 23; // يوم الراتب. إن صادف جمعة أو سبت فالتذكير يوم الخميس قبله

function doPost(e) {
  let ok = false, key;
  try {
    const q = JSON.parse(e.postData.contents), t = String(q.a[0]), x = String(q.a[1]);
    if (q.f === 'notify') ok = notifyClaim_(t, x);
    if (q.f === 'key') { key = vapid_().pub; ok = true; }
    if (q.f === 'sync') ok = sync_(t);
    if (q.f === 'event') ok = event_(t, JSON.parse(x));
    if (q.f === 'sub') ok = subscribe_(t, JSON.parse(x));
    if (q.f === 'unsub') { PropertiesService.getScriptProperties().deleteProperty('s:' + hash_(x)); ok = true; }
    if (q.f === 'invite') ok = inviteMember_(t, x);
  } catch (err) { console.error(err); }
  return ContentService.createTextOutput(JSON.stringify({ ok: ok, key: key, v: VERSION })).setMimeType(ContentService.MimeType.JSON);
}
function doGet() {
  return HtmlService.createHtmlOutput('<div dir="rtl" style="font:18px sans-serif;text-align:center;padding:48px 16px"><p>انتقل الصندوق إلى صفحته الجديدة.</p><a target="_top" href="' + SITE + '">فتح الصندوق</a></div>').setTitle(APP_NAME).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function fire_(token, path) {
  const r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/' + path, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  return r.getResponseCode() === 200 ? JSON.parse(r.getContentText()).fields || {} : null;
}
function once_(k) { const c = CacheService.getScriptCache(); if (c.get(k)) return false; c.put(k, '1', 21600); return true; }
// الأرقام العربية الهندية في الرسائل. لا تُستعمل على الروابط والبريد
function ar_(x) { return String(x).replace(/[0-9]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) + 1584); }); }
function rial_(b) { return ar_((b / 1000).toFixed(b % 1000 ? 3 : 0)).replace('.', '٫') + ' ريال'; }
function day_(d) { return ar_(+d.slice(8)) + ' ' + MONTHS_[+d.slice(5, 7) - 1] + ' ' + ar_(d.slice(0, 4)); }
function notifyClaim_(token, id) {
  if (!/^\w{10,40}$/.test(id)) return false;
  const c = fire_(token, 'claims/' + id), n = fire_(token, 'settings/notify');
  if (!c || !n || !n.emails.arrayValue.values) return false;
  const m = fire_(token, 'members/' + c.member.stringValue), to = n.emails.arrayValue.values.map(function (v) { return v.stringValue; });
  if (!m || !once_('c:' + id)) return false;
  try { sync_(token); } catch (e) { console.error(e); }
  const who = m.name.stringValue, k = +c.count.integerValue, sum = rial_(k * c.amount.integerValue), note = c.note.stringValue;
  MailApp.sendEmail({ to: to.join(','), name: APP_NAME, subject: 'دفعة جديدة من ' + who + ': ' + sum,
    body: 'سجّل ' + who + ' أنه دفع ' + sum + (k === 2 ? ' عن شهرين' : k > 2 ? ' عن ' + ar_(k) + (k < 11 ? ' أشهر' : ' شهرًا') : '') + ' بتاريخ ' + day_(c.at.stringValue) + '.' + (note ? '\nملاحظة: ' + note : '') + (c.rc ? '\nأرفق صورة الإيصال، وتراها داخل الصندوق.' : '') + '\n\nافتح الصندوق للتأكيد أو الرفض:\n' + SITE });
  pushTo_(function (s) { return to.indexOf(s.mail) >= 0; }, function () { return { title: 'دفعة جديدة من ' + who, body: sum + (c.rc ? '، ومعها صورة الإيصال. ' : '. ') + 'افتح الصندوق للتأكيد أو الرفض.', tag: 'claim-' + id }; });
  return true;
}
function inviteMember_(token, mail) {
  if (!/^[^@\s,;<>"\/]+@[^@\s,;<>"\/]+\.[^@\s,;<>"\/]+$/.test(mail)) return false;
  // قائمة البريد لا يقرؤها إلا المدير، فلا يستطيع غيره إرسال دعوة
  const all = fire_(token, 'access?pageSize=1'), a = all && fire_(token, 'access/' + encodeURIComponent(mail));
  if (!a) return false;
  const m = fire_(token, 'members/' + a.member.stringValue); if (!m || !once_('i:' + mail)) return false;
  MailApp.sendEmail({ to: mail, name: APP_NAME, subject: 'دعوة إلى ' + APP_NAME,
    body: 'السلام عليكم ' + m.name.stringValue + '\n\nأضافك مدير الصندوق. افتح الرابط وادخل بحساب Google هذا (' + mail + '):\n' + SITE + '\n\nعلى الآيفون: افتحه في Safari، ثم زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية».' });
  return true;
}

/* ---------- إشعارات الهاتف ---------- */
function mail_(token) { return String(JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(token.split('.')[1])).getDataAsString()).email).toLowerCase(); }
function list_(token, col) {
  let out = [], page = '';
  do {
    const r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/' + col + '?pageSize=300' + (page ? '&pageToken=' + encodeURIComponent(page) : ''), { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) return null;
    const j = JSON.parse(r.getContentText()); out = out.concat(j.documents || []); page = j.nextPageToken;
  } while (page);
  return out;
}
function next_(m) { const y = +m.slice(0, 4), k = +m.slice(5); return k === 12 ? (y + 1) + '-01' : y + '-' + ('0' + (k + 1)).slice(-2); }
// نسخة مختصرة ممن دفع، تُحدَّث كلما فُتح الصندوق أو تغيّر فيه شيء، ليعرف التذكير من بقي عليه
function sync_(token) {
  const c = fire_(token, 'settings/main'), M = c && list_(token, 'members'), P = M && list_(token, 'payments'), C = P && list_(token, 'claims');
  if (!C) return false;
  const paid = {}, wait = {}, id = function (d) { return d.name.split('/').pop(); };
  M.forEach(function (m) { paid[id(m)] = {}; });
  P.forEach(function (p) { const k = paid[p.fields.member.stringValue]; if (k) k[p.fields.month.stringValue] = 1; });
  C.forEach(function (d) { const k = paid[d.fields.member.stringValue]; let m = d.fields.month.stringValue, n = +d.fields.count.integerValue; for (let i = 0; k && n > 0 && i < 240; i++, m = next_(m)) if (!k[m]) { (wait[d.fields.member.stringValue] = wait[d.fields.member.stringValue] || []).push(m); k[m] = 1; n--; } });
  const all = {}; M.forEach(function (m) { const f = m.fields; all['m:' + id(m)] = JSON.stringify({ n: f.name.stringValue, f: f.from.stringValue, l: f.left.stringValue || '', p: Object.keys(paid[id(m)]), w: wait[id(m)] || [] }); });
  all.fund = JSON.stringify({ a: +c.amount.integerValue, s: c.start.stringValue });
  const props = PropertiesService.getScriptProperties(), old = props.getProperties();
  Object.keys(old).forEach(function (k) { if (k.indexOf('m:') === 0 && !all[k]) props.deleteProperty(k); else if (old[k] === all[k]) delete all[k]; });
  if (Object.keys(all).length) props.setProperties(all);
  return true;
}
function owed_(m, fund, month) { const r = []; for (let x = m.f > fund.s ? m.f : fund.s; x <= month; x = next_(x)) if (m.p.indexOf(x) < 0 && (!m.l || x < m.l)) r.push(x); return r; }
function subscribe_(token, s) {
  if (!/^https:\/\/(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[\w-]+\.notify\.windows\.com)\/[^\s]+$/.test(s.endpoint) || s.endpoint.length > 1200 || un64_(s.p256dh).length !== 65 || un64_(s.auth).length !== 16) return false;
  const mail = mail_(token), a = fire_(token, 'access/' + encodeURIComponent(mail)); // يرفض Firebase الرمز المزوّر
  if (!a || !a.member || !sync_(token)) return false;
  const p = PropertiesService.getScriptProperties(), k = 's:' + hash_(s.endpoint), fresh = !p.getProperty(k), v = { mail: mail, member: a.member.stringValue, endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth };
  if (fresh && Object.keys(p.getProperties()).filter(function (x) { return x.indexOf('s:') === 0; }).length >= 60) return false;
  p.setProperty(k, JSON.stringify(v));
  return fresh ? push_(v, { title: 'الإشعارات مفعّلة', body: 'سيصلك هنا اعتماد دفعاتك، ومصروفات الصندوق، وتذكير يوم الراتب.', tag: 'hello' }) < 300 : true;
}
function pushTo_(want, msg) {
  const props = PropertiesService.getScriptProperties(), all = props.getProperties(); let n = 0;
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('s:') !== 0) return;
    try { const s = JSON.parse(all[k]); if (!want(s, all)) return; const code = push_(s, msg(s, all)); if (code < 300) n++; else if (code === 404 || code === 410) props.deleteProperty(k); else console.error('push ' + code); } catch (e) { console.error(e); }
  });
  return n;
}
function months_(l) { return l.length === 1 ? 'شهر ' + MONTHS_[+l[0].slice(5) - 1] : l.length === 2 ? 'شهري ' + MONTHS_[+l[0].slice(5) - 1] + ' و' + MONTHS_[+l[1].slice(5) - 1] : ar_(l.length) + (l.length < 11 ? ' أشهر' : ' شهرًا'); }
/**
 * ما فعله المدير: اعتماد أو رفض دفعة، أو مصروف أو إيداع. لا يُقبل إلا منه، والمبالغ تُقرأ من Firebase.
 * إن تراجع المدير قبل الإرسال فلن توجد الدفعة، ولا يُرسل شيء.
 */
function event_(token, q) {
  if (!list_(token, 'access')) return false; // قائمة البريد لا يقرؤها إلا المدير
  if (q.k === 'paid') {
    const by = {};
    (q.ids || []).slice(0, 60).forEach(function (id) {
      if (!/^\w{10,40}_20\d\d-\d\d$/.test(id)) return;
      const p = fire_(token, 'payments/' + id); if (!p || !once_('p:' + id + p.at.stringValue)) return;
      const k = p.member.stringValue; (by[k] = by[k] || { m: [], v: 0 }).m.push(p.month.stringValue); by[k].v += +p.amount.integerValue;
    });
    pushTo_(function (s) { return !!by[s.member]; }, function (s) { const b = by[s.member]; b.m.sort(); return { title: 'اعتُمدت مساهمتك ✓', body: rial_(b.v) + ' عن ' + months_(b.m) + '. جزاك الله خيرًا.', tag: 'paid-' + b.m[0] }; });
    sync_(token); complete_();
    return true;
  }
  if (q.k === 'reject' && /^\w{10,40}$/.test(q.id) && /^\w{10,40}$/.test(q.member)) {
    if (fire_(token, 'claims/' + q.id) || !once_('r:' + q.id)) return false;
    pushTo_(function (s) { return s.member === q.member; }, function () { return { title: 'لم تُعتمد دفعتك', body: 'راجع مدير الصندوق، ثم سجّلها من جديد إن لزم.', tag: 'reject-' + q.id }; });
    return true;
  }
  if (q.k === 'news') {
    const x = fire_(token, 'settings/news'); if (!x || !x.text || !once_('n:' + x.at.timestampValue)) return false;
    pushTo_(function () { return true; }, function () { return { title: 'إعلان من مدير الصندوق', body: x.text.stringValue, tag: 'news' }; });
    return true;
  }
  if (q.k === 'entry' && /^\w{10,40}$/.test(q.id)) {
    const x = fire_(token, 'entries/' + q.id); if (!x || !once_('e:' + q.id)) return false;
    pushTo_(function () { return true; }, function () { return { title: x.kind.stringValue === 'out' ? 'مصروف من الصندوق' : 'إيداع في الصندوق', body: x.title.stringValue + ': ' + rial_(+x.amount.integerValue), url: './#log', tag: 'entry-' + q.id }; });
    return true;
  }
  return false;
}
// يبشّر الجميع مرة واحدة عند اكتمال مساهمات الشهر الحالي
function complete_(today) {
  const month = (today || Utilities.formatDate(new Date(), 'Asia/Muscat', 'yyyy-MM-dd')).slice(0, 7), props = PropertiesService.getScriptProperties(), all = props.getProperties(), fund = JSON.parse(all.fund);
  const l = Object.keys(all).filter(function (k) { return k.indexOf('m:') === 0; }).map(function (k) { return JSON.parse(all[k]); }).filter(function (m) { return month >= fund.s && month >= m.f && (!m.l || month < m.l); });
  if (l.length < 2 || all.complete === month || l.some(function (m) { return m.p.indexOf(month) < 0 || (m.w || []).indexOf(month) >= 0; })) return 0;
  props.setProperty('complete', month);
  return pushTo_(function () { return true; }, function () { return { title: 'اكتملت مساهمات ' + MONTHS_[+month.slice(5) - 1], body: 'دفع جميع أفراد العائلة. جزاكم الله خيرًا.', tag: 'done-' + month }; });
}
// يوم التذكير في شهر معيّن، مثل '2027-01'
function payDay_(month) { const d = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5) - 1, PAY_DAY)), w = d.getUTCDay(); return month + '-' + ('0' + (PAY_DAY - (w === 5 ? 1 : w === 6 ? 2 : 0))).slice(-2); }
// يعمل كل صباح، ويرسل مرة واحدة في الشهر لمن بقي عليه شيء
function dailyReminder() { return remind_(Utilities.formatDate(new Date(), 'Asia/Muscat', 'yyyy-MM-dd')); }
function remind_(today) {
  const month = today.slice(0, 7), p = PropertiesService.getScriptProperties(), day = payDay_(month), late = +today.slice(8) - +day.slice(8);
  if (late < 0 || late > 2 || p.getProperty('reminded') === month || !p.getProperty('fund')) return 0;
  p.setProperty('reminded', month);
  const fund = JSON.parse(p.getProperty('fund'));
  const due = function (s, all) { const m = all['m:' + s.member]; return m ? owed_(JSON.parse(m), fund, month) : []; };
  return pushTo_(function (s, all) { return due(s, all).length > 0; }, function (s, all) {
    const o = due(s, all); return { title: 'موعد مساهمة صندوق العائلة', body: 'مساهمة ' + months_(o) + ': ' + rial_(o.length * fund.a) + '. بعد الدفع اضغط هنا وسجّلها.', url: './?go=pay', tag: 'pay-' + month };
  });
}

/* تشفير الإشعارات حسب معيار Web Push ‏(RFC 8291 و8292) */
function u8_(a) { return a.map(function (b) { return b & 255; }); }
function s8_(a) { return a.map(function (b) { return b > 127 ? b - 256 : b; }); }
function un64_(s) { return u8_(Utilities.base64DecodeWebSafe(s + '==='.slice((s.length + 3) % 4))); }
function to64_(a) { return Utilities.base64EncodeWebSafe(s8_(a)).replace(/=+$/, ''); }
function text8_(t) { return u8_(Utilities.newBlob(t).getBytes()); }
function sha_(a) { return u8_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s8_(a))); }
function hmac_(k, d) { return u8_(Utilities.computeHmacSha256Signature(s8_(d), s8_(k))); }
function hash_(t) { return to64_(sha_(text8_(t))).slice(0, 22); }
function rand_() { return sha_(text8_(Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid())); }
function big_(a) { return BigInt('0x' + a.map(function (b) { return ('0' + b.toString(16)).slice(-2); }).join('')); }
function b32_(n) { const h = ('0'.repeat(64) + n.toString(16)).slice(-64), r = []; for (let i = 0; i < 64; i += 2) r.push(parseInt(h.substr(i, 2), 16)); return r; }
var P256_ = { p: BigInt('0xffffffff00000001000000000000000000000000ffffffffffffffffffffffff'), n: BigInt('0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551'), b: BigInt('0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604b'), g: [BigInt('0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296'), BigInt('0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5')] };
function mod_(a, m) { const r = a % m; return r < 0 ? r + m : r; }
function inv_(a, m) { let x = mod_(a, m), y = m, u = BigInt(1), v = BigInt(0); while (x) { const q = y / x, t = y - q * x, w = v - q * u; y = x; x = t; v = u; u = w; } return mod_(v, m); }
function mul_(k, pt) {
  const p = P256_.p, B = BigInt, two = B(2), three = B(3), four = B(4), eight = B(8), zero = B(0);
  const dbl = function (P) { if (!P[2]) return P; const zz = mod_(P[2] * P[2], p), yy = mod_(P[1] * P[1], p), s = mod_(four * P[0] * yy, p), m = mod_(three * (P[0] - zz) * (P[0] + zz), p), x = mod_(m * m - two * s, p); return [x, mod_(m * (s - x) - eight * yy * yy, p), mod_(two * P[1] * P[2], p)]; };
  const add = function (P, Q) { if (!P[2]) return [Q[0], Q[1], B(1)]; const zz = mod_(P[2] * P[2], p), h = mod_(Q[0] * zz - P[0], p), r = mod_(Q[1] * zz * P[2] - P[1], p); if (!h) return r ? [zero, B(1), zero] : dbl(P); const hh = mod_(h * h, p), hhh = mod_(h * hh, p), v = mod_(P[0] * hh, p), x = mod_(r * r - hhh - two * v, p); return [x, mod_(r * (v - x) - P[1] * hhh, p), mod_(P[2] * h, p)]; };
  let R = [zero, B(1), zero]; const bits = k.toString(2);
  for (let i = 0; i < bits.length; i++) { R = dbl(R); if (bits[i] === '1') R = add(R, pt); }
  const z = inv_(R[2], p), zz = mod_(z * z, p); return [mod_(R[0] * zz, p), mod_(R[1] * zz * z, p)];
}
function keys_() { const d = mod_(big_(rand_()), P256_.n - BigInt(1)) + BigInt(1), q = mul_(d, P256_.g); return { d: d, pub: [4].concat(b32_(q[0]), b32_(q[1])) }; }
function vapid_() {
  const p = PropertiesService.getScriptProperties(); let v = p.getProperty('vapid');
  if (!v) { const lock = LockService.getScriptLock(); lock.waitLock(20000); v = p.getProperty('vapid'); if (!v) { const k = keys_(); v = JSON.stringify({ d: to64_(b32_(k.d)), pub: to64_(k.pub) }); p.setProperty('vapid', v); } lock.releaseLock(); }
  return JSON.parse(v);
}
function jwt_(aud) {
  const v = vapid_(), n = P256_.n, d = big_(un64_(v.d)), msg = to64_(text8_('{"typ":"JWT","alg":"ES256"}')) + '.' + to64_(text8_(JSON.stringify({ aud: aud, exp: Math.floor(Date.now() / 1000) + 36000, sub: SITE }))), h = big_(sha_(text8_(msg)));
  for (;;) { const k = keys_().d, r = mod_(mul_(k, P256_.g)[0], n), s = mod_(inv_(k, n) * (h + r * d), n); if (r && s) return { t: msg + '.' + to64_(b32_(r).concat(b32_(s))), k: v.pub }; }
}
var SBOX_ = (function () { const s = [99]; let p = 1, q = 1; do { p = (p ^ (p << 1) ^ (p & 128 ? 0x11b : 0)) & 255; q ^= q << 1; q ^= q << 2; q ^= q << 4; q &= 255; if (q & 128) q ^= 9; const x = q ^ (q << 1 | q >> 7) ^ (q << 2 | q >> 6) ^ (q << 3 | q >> 5) ^ (q << 4 | q >> 4); s[p] = (x ^ 99) & 255; } while (p !== 1); return s; })();
function aes_(key) { // AES-128، كتلة واحدة
  const w = key.slice(), x2 = function (b) { return ((b << 1) ^ (b & 128 ? 0x1b : 0)) & 255; }; let rc = 1;
  for (let i = 16; i < 176; i += 4) { let t = w.slice(i - 4, i); if (i % 16 === 0) { t = [SBOX_[t[1]] ^ rc, SBOX_[t[2]], SBOX_[t[3]], SBOX_[t[0]]]; rc = x2(rc); } for (let j = 0; j < 4; j++) w.push(w[i - 16 + j] ^ t[j]); }
  return function (inp) {
    let s = inp.map(function (b, i) { return b ^ w[i]; });
    for (let r = 1; r <= 10; r++) {
      const t = []; for (let i = 0; i < 16; i++) t.push(SBOX_[s[(i + 4 * (i % 4)) % 16]]);
      if (r < 10) for (let c = 0; c < 16; c += 4) { const a = t.slice(c, c + 4), e = a[0] ^ a[1] ^ a[2] ^ a[3]; for (let j = 0; j < 4; j++) t[c + j] = a[j] ^ e ^ x2(a[j] ^ a[(j + 1) % 4]); }
      s = t.map(function (b, i) { return b ^ w[16 * r + i]; });
    }
    return s;
  };
}
function gcm_(key, iv, data) {
  const E = aes_(key), B = BigInt, big = function (a) { while (a.length < 16) a = a.concat([0]); return big_(a); }, H = big_(E(Array(16).fill(0))), R = B('0xe1000000000000000000000000000000'), one = B(1);
  const gm = function (x) { let z = B(0), v = H; for (let i = 127; i >= 0; i--) { if ((x >> B(i)) & one) z ^= v; v = v & one ? (v >> one) ^ R : v >> one; } return z; };
  const ctr = function (n) { return E(iv.concat([n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255])); }, c = []; let y = B(0);
  for (let i = 0; i < data.length; i += 16) { const k = ctr(2 + i / 16), b = data.slice(i, i + 16).map(function (v, j) { return v ^ k[j]; }); b.forEach(function (v) { c.push(v); }); y = gm(y ^ big(b)); }
  y = gm(y ^ B(data.length * 8)); const tag = b32_(y ^ big_(ctr(1))).slice(16); return c.concat(tag);
}
function seal_(s, text) {
  const ua = un64_(s.p256dh), q = [big_(ua.slice(1, 33)), big_(ua.slice(33))], p = P256_.p;
  if (ua[0] !== 4 || q[0] >= p || q[1] >= p || mod_(q[1] * q[1] - q[0] * q[0] * q[0] + BigInt(3) * q[0] - P256_.b, p)) throw new Error('bad key');
  const me = keys_(), salt = rand_().slice(0, 16), z = b32_(mul_(me.d, q)[0]);
  const ikm = hmac_(hmac_(un64_(s.auth), z), text8_('WebPush: info\0').concat(ua, me.pub, [1])), prk = hmac_(salt, ikm);
  const key = hmac_(prk, text8_('Content-Encoding: aes128gcm\0').concat([1])).slice(0, 16), iv = hmac_(prk, text8_('Content-Encoding: nonce\0').concat([1])).slice(0, 12);
  return salt.concat([0, 0, 16, 0, 65], me.pub, gcm_(key, iv, text8_(text).concat([2])));
}
function push_(s, msg) {
  const j = jwt_(s.endpoint.match(/^https:\/\/[^\/]+/)[0]);
  return UrlFetchApp.fetch(s.endpoint, { method: 'post', contentType: 'application/octet-stream', payload: s8_(seal_(s, JSON.stringify(msg))), headers: { 'Content-Encoding': 'aes128gcm', TTL: '172800', Urgency: 'high', Authorization: 'vapid t=' + j.t + ', k=' + j.k }, muteHttpExceptions: true }).getResponseCode();
}

// شغّلها مرة واحدة من المحرر: تمنح الإذن وتجهّز التذكير اليومي، ثم يصلك بريد تأكيد
function setup() {
  UrlFetchApp.fetch(SITE, { muteHttpExceptions: true }); vapid_();
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'dailyReminder') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('dailyReminder').timeBased().everyDays(1).atHour(9).inTimezone('Asia/Muscat').create();
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), name: APP_NAME, subject: 'الإشعارات جاهزة', body: 'اكتمل تجهيز التذكير الشهري يوم ' + ar_(PAY_DAY) + '، وإن صادف جمعة أو سبت فيوم الخميس قبله.\n\nبقي نشر الإصدار الجديد.\n' + SITE });
}
