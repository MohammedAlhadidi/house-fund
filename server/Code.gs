/**
 * صندوق البيت: نظام عائلي يعمل من حسابك في Google.
 * البيانات تُحفظ في ملف Google Sheets باسم «بيانات صندوق البيت» داخل حسابك.
 * كل فرد يدخل برابط شخصي يصل إلى بريده المسجل، والمدير هو من صلاحيته «مدير».
 *
 * أدوات لصاحب الحساب (اخترها من قائمة الدوال أعلى الصفحة ثم اضغط Run):
 *   sendMeLinks     يرسل رابط صاحب الحساب إلى بريدك من جديد
 *   resetOwnerLink  يلغي رابط صاحب الحساب القديم وينشئ رابطًا جديدًا
 */

// ---- ما تستدعيه الصفحة ----
function apiLoad(k, rev) {
  const t = read_(), w = who_(k, t.docs);
  if (!w) return fail_('denied');
  if ((props_().getProperty('rev') || '0') === String(rev)) return JSON.stringify({ ok: true, same: true });
  return JSON.stringify({ ok: true, admin: w.admin, st: state_(t.docs, w) });
}

// يرسل الرابط الشخصي إلى البريد إن كان مسجلًا. الجواب واحد في الحالتين حتى لا يُعرف من المسجل
function apiLogin(email) {
  const a = String(email || '').trim().toLowerCase();
  if (!MAIL_.test(a) || a.length > 100) return fail_('bad');
  const c = CacheService.getScriptCache(), n = +(c.get('l:' + a) || 0), all = +(c.get('l') || 0);
  if (n >= 3 || all >= 30) return fail_('many');
  c.put('l:' + a, String(n + 1), 3600); c.put('l', String(all + 1), 3600);
  const docs = read_().docs, p = Object.keys(docs).find(function (x) { return x.indexOf('members/') === 0 && docs[x].email === a; });
  if (p) { try { invite_(docs, p.slice(8)); } catch (err) { console.error(err); return fail_('mail'); } }
  return JSON.stringify({ ok: true });
}

function apiInvite(k, id) {
  const docs = read_().docs, w = who_(k, docs), m = docs['members/' + id];
  if (!w || !w.admin) return fail_('denied');
  if (!m || !m.email) return fail_('bad');
  try { invite_(docs, id); } catch (err) { console.error(err); return fail_('mail'); }
  return JSON.stringify({ ok: true });
}

function apiWrite(k, json) {
  const ops = JSON.parse(json);
  if (!Array.isArray(ops) || !ops.length || ops.length > 400) return fail_('bad');
  for (const o of ops) {
    if (!/^(settings\/main|(members|payments|entries|claims)\/[\w-]{1,90})$/.test(o.p)) return fail_('bad');
    if (o.x ? o.p === 'settings/main' : !o.d || typeof o.d !== 'object' || JSON.stringify(o.d).length > 4000) return fail_('bad');
    if (!o.x && o.p.indexOf('members/') === 0) {
      if (o.d.email) { o.d.email = String(o.d.email).trim().toLowerCase(); if (!MAIL_.test(o.d.email) || o.d.email.length > 100) return fail_('bad'); }
      if (o.d.role && o.d.role !== 'mgr') return fail_('bad');
    }
  }
  let docs, invited = [];
  const out = locked_(function () {
    const t = read_(), w = who_(k, t.docs);
    if (!w || !w.admin) return fail_('denied');
    for (const o of ops) {
      if (o.x) delete t.docs[o.p];
      else if (o.m) { if (!t.docs[o.p]) return fail_('gone'); t.docs[o.p] = Object.assign({}, t.docs[o.p], o.d); }
      else t.docs[o.p] = o.d;
    }
    invited = sync_(t.docs);
    if (!invited) return fail_('dup');
    write_(t); docs = t.docs;
    return JSON.stringify({ ok: true, st: state_(t.docs, w) });
  });
  if (!docs || !invited.length) return out;
  const res = JSON.parse(out); res.sent = 0;
  invited.forEach(function (id) { try { invite_(docs, id); res.sent++; } catch (err) { console.error(err); res.nomail = true; } });
  return JSON.stringify(res);
}

// كل فرد يسجل لنفسه فقط. لا تدخل في الرصيد حتى يؤكدها المدير
function apiClaim(k, json) {
  const c = JSON.parse(json) || {};
  let docs;
  const out = locked_(function () {
    const t = read_(), w = who_(k, t.docs);
    if (!w || !w.id) return fail_('denied');
    c.member = w.id;
    const m = t.docs['members/' + w.id];
    if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(c.month) || !/^20\d\d-\d\d-\d\d$/.test(c.at) ||
      !Number.isInteger(c.count) || c.count < 1 || c.count > 12 || !Number.isInteger(c.amount) || c.amount < 100 || c.amount > 10000000) return fail_('bad');
    const open = Object.keys(t.docs).filter(function (p) { return p.indexOf('claims/') === 0; });
    if (open.length >= 40 || open.filter(function (p) { return t.docs[p].member === c.member; }).length >= 3) return fail_('many');
    t.docs['claims/' + Utilities.getUuid()] = { member: c.member, month: c.month, count: c.count, amount: c.amount, at: c.at, note: String(c.note || '').slice(0, 140), sent: Date.now() };
    write_(t); docs = t.docs;
    return JSON.stringify({ ok: true, st: state_(t.docs, w), who: m.name });
  });
  const r = JSON.parse(out);
  if (r.ok) {
    try {
      const total = ar_(c.amount * c.count / 1000) + ' ريال';
      notify_(docs, 'دفعة جديدة من ' + r.who + ': ' + total, r.who + ' سجّل أنه دفع ' + total + ' (' + (c.count === 1 ? 'شهر ' : (c.count === 2 ? 'شهران' : ar_(c.count) + (c.count < 11 ? ' أشهر' : ' شهرًا')) + ' ابتداءً من ') + month_(c.month) + ').' +
        (c.note ? '\nملاحظة: ' + String(c.note).slice(0, 140) : '') + '\n\nلتأكيد الدفعة أو رفضها افتح الصندوق:\n');
    } catch (err) { console.error(err); r.nomail = true; }
  }
  return JSON.stringify(r);
}

// يلغي الفرد دفعة أرسلها هو ولم تُؤكد بعد
function apiCancel(k, id) {
  return locked_(function () {
    const t = read_(), w = who_(k, t.docs), p = 'claims/' + id;
    if (!w || !w.id || !t.docs[p] || t.docs[p].member !== w.id) return fail_('denied');
    delete t.docs[p]; write_(t);
    return JSON.stringify({ ok: true, st: state_(t.docs, w) });
  });
}

// ---- أدوات صاحب الحساب ----
function sendMeLinks() { owner_(); links_(); }
function resetOwnerLink() { owner_(); props_().setProperty('key', newKey_()); links_(); }

// ---- داخلي (الشرطة السفلية في آخر الاسم تمنع استدعاءه من الصفحة) ----
function props_() { return PropertiesService.getScriptProperties(); }
function fail_(code) { return JSON.stringify({ ok: false, code: code }); }
function newKey_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); }
const MAIL_ = /^[^@\s,;<>"]+@[^@\s,;<>"]+\.[^@\s,;<>"]+$/;
// من صاحب هذا الرابط؟
function who_(k, docs) {
  if (typeof k !== 'string' || k.length < 32) return null;
  if (k === props_().getProperty('key')) return { id: null, admin: true };
  const a = Object.keys(docs).find(function (p) { return p.indexOf('auth/') === 0 && docs[p].k === k; });
  if (!a) return null;
  const id = a.slice(5), m = docs['members/' + id];
  return m ? { id: id, admin: m.role === 'mgr' } : null;
}
// رابط واحد لكل بريد مسجل. تغيير البريد يلغي الرابط القديم. يعيد من يحتاج إلى دعوة، أو null إذا تكرر البريد
function sync_(docs) {
  const seen = {}, fresh = [];
  for (const p of Object.keys(docs)) {
    if (p.indexOf('members/') !== 0) continue;
    const id = p.slice(8), e = docs[p].email || '', a = docs['auth/' + id];
    if (e) {
      if (seen[e]) return null;
      seen[e] = 1;
      if (!a || a.e !== e) { docs['auth/' + id] = { k: newKey_(), e: e }; fresh.push(id); }
    } else delete docs['auth/' + id];
  }
  Object.keys(docs).forEach(function (p) { if (p.indexOf('auth/') === 0 && !docs['members/' + p.slice(5)]) delete docs[p]; });
  return fresh;
}
function invite_(docs, id) {
  const m = docs['members/' + id], a = docs['auth/' + id];
  MailApp.sendEmail({ to: m.email, subject: 'رابطك الشخصي في صندوق البيت', name: 'صندوق البيت',
    body: 'السلام عليكم ' + m.name + '\n\nهذا رابطك الشخصي في صندوق البيت. ' + (m.role === 'mgr' ? 'أنت مدير الصندوق: تسجل الدفعات والمصروفات وتؤكد ما يرسله الإخوة.' : 'منه تتابع الرصيد وتسجل دفعاتك.') +
      '\n\n' + link_(a.k) + '\n\nالرابط خاص بك، فلا ترسله لأحد.\nعلى الآيفون: افتحه في Safari ثم زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».' });
}
// إشعار لكل مدير برابطه هو. إذا لم يُعيّن مدير بعد يصل لصاحب الحساب
function notify_(docs, subject, body) {
  const l = Object.keys(docs).filter(function (p) { return p.indexOf('members/') === 0 && docs[p].role === 'mgr' && docs[p].email; })
    .map(function (p) { return [docs[p].email, docs['auth/' + p.slice(8)].k]; });
  if (!l.length) l.push([Session.getEffectiveUser().getEmail(), props_().getProperty('key')]);
  l.forEach(function (x) { MailApp.sendEmail({ to: x[0], subject: subject, body: body + link_(x[1]), name: 'صندوق البيت' }); });
}
function owner_() { const a = Session.getActiveUser().getEmail(); if (!a || a !== Session.getEffectiveUser().getEmail()) throw new Error('لصاحب الحساب فقط'); }
function locked_(fn) {
  const l = LockService.getScriptLock();
  if (!l.tryLock(15000)) return fail_('busy');
  try { return fn(); } finally { SpreadsheetApp.flush(); l.releaseLock(); }
}
function ar_(n) { return String(n).replace('.', '٫').replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
function month_(m) { return ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'][+m.slice(5) - 1] + ' ' + ar_(m.slice(0, 4)); }
function links_() {
  const p = props_();
  if (!p.getProperty('url')) throw new Error('افتح رابط التطبيق مرة واحدة أولًا');
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: 'رابط صاحب الحساب في صندوق البيت', name: 'صندوق البيت',
    body: 'هذا رابطك أنت صاحب الحساب، وله كل الصلاحيات، فلا ترسله لأحد:\n' + link_(p.getProperty('key')) + '\n\nافتحه وأضف أفراد العائلة مع بريد كل فرد، واجعل صلاحية أخيك «مدير». يصل كل فرد رابطه الشخصي تلقائيًا.' });
}
function setup_() {
  const p = props_(), url = ScriptApp.getService().getUrl() || '';
  if (/\/exec$/.test(url) && p.getProperty('url') !== url) p.setProperty('url', url);
  if (p.getProperty('mailed') && p.getProperty('sheet')) return '';
  const l = LockService.getScriptLock(); l.waitLock(20000);
  try {
    if (!p.getProperty('sheet')) {
      const s = SpreadsheetApp.create('بيانات صندوق البيت');
      p.setProperty('key', newKey_()); p.setProperty('sheet', s.getId());
      p.setProperty('rev', '1');
    }
    if (!p.getProperty('mailed') && p.getProperty('url')) { links_(); p.setProperty('mailed', '1'); return 'اكتمل التركيب. أرسلنا رابطك إلى بريد Gmail الذي ركّبت به الصندوق.'; }
  } finally { l.releaseLock(); }
  return '';
}
function sheet_() { return SpreadsheetApp.openById(props_().getProperty('sheet')).getSheets()[0]; }
function read_() {
  const s = sheet_(), rows = s.getLastRow(), docs = {};
  if (rows) s.getRange(1, 1, rows, 2).getValues().forEach(function (r) { if (r[0]) docs[r[0]] = JSON.parse(r[1]); });
  return { docs: docs, rows: rows };
}
function write_(t) {
  const v = Object.keys(t.docs).map(function (p) { return [p, JSON.stringify(t.docs[p])]; });
  while (v.length < t.rows) v.push(['', '']);
  const s = sheet_();
  if (v.length > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), v.length - s.getMaxRows() + 200);
  s.getRange(1, 1, v.length, 2).setValues(v);
  props_().setProperty('rev', String(Date.now()));
}
// ما يراه كل شخص: الروابط لا تخرج أبدًا، والبريد للمدير فقط
function state_(docs, w) {
  const out = {};
  Object.keys(docs).forEach(function (p) {
    if (p.indexOf('auth/') === 0) return;
    if (p.indexOf('members/') === 0 && !w.admin) { const m = Object.assign({}, docs[p]); delete m.email; out[p] = m; } else out[p] = docs[p];
  });
  return { rev: props_().getProperty('rev') || '0', docs: out };
}

// ---- صفحة التطبيق ----

// ---- ربط الصندوق بصفحته على GitHub (يُلصق تحت آخر سطر) ----
var SITE_ = 'https://mohammedalhadidi.github.io/house-fund/';
function link_(k) { return SITE_ + '#' + k; }
function doPost(e) {
  let out;
  try {
    const q = JSON.parse(e.postData.contents);
    const api = { apiBoot: apiBoot, apiLoad: apiLoad, apiWrite: apiWrite, apiClaim: apiClaim, apiCancel: apiCancel, apiLogin: apiLogin, apiInvite: apiInvite };
    out = Object.keys(api).indexOf(q.f) >= 0 ? api[q.f].apply(null, q.a || []) : fail_('bad');
  } catch (err) { console.error(err); out = fail_('error'); }
  return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
}
function apiBoot(k) {
  setup_();
  const t = read_(), w = who_(k, t.docs);
  return w ? JSON.stringify({ ok: true, admin: w.admin, me: w.id, st: state_(t.docs, w) }) : fail_('denied');
}
// الروابط القديمة تبقى صالحة: تفتح زرًا ينقل إلى الصفحة الجديدة
function doGet(e) {
  setup_();
  const k = String((e && e.parameter && e.parameter.k) || '').replace(/[^\w]/g, '');
  return HtmlService.createHtmlOutput('<div dir="rtl" style="font:18px sans-serif;text-align:center;padding:48px 16px"><p>انتقل صندوق البيت إلى صفحته الجديدة.</p><a target="_top" style="display:inline-block;background:#0d5b5e;color:#fff;padding:14px 32px;border-radius:14px;text-decoration:none" href="' + SITE_ + (k ? '#' + k : '') + '">فتح الصندوق</a></div>')
    .setTitle('صندوق البيت').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
