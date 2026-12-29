/**
 * بريد صندوق البيت. البيانات في Firebase، وهذا الكود يرسل الرسائل فقط.
 * لا يثق بما ترسله الصفحة: يقرأ الدفعة والصلاحية من Firebase بهوية الشخص نفسه.
 */
const PROJECT = 'house-fund-d4ca3';
const SITE = 'https://mohammedalhadidi.github.io/house-fund/';

function doPost(e) {
  let ok = false;
  try {
    const q = JSON.parse(e.postData.contents), t = String(q.a[0]), x = String(q.a[1]);
    if (q.f === 'notify') ok = notifyClaim_(t, x);
    if (q.f === 'invite') ok = inviteMember_(t, x);
  } catch (err) { console.error(err); }
  return ContentService.createTextOutput(JSON.stringify({ ok: ok })).setMimeType(ContentService.MimeType.JSON);
}
function doGet() {
  return HtmlService.createHtmlOutput('<div dir="rtl" style="font:18px sans-serif;text-align:center;padding:48px 16px"><p>انتقل صندوق البيت إلى صفحته الجديدة.</p><a target="_top" href="' + SITE + '">فتح الصندوق</a></div>').setTitle('صندوق البيت').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function fire_(token, path) {
  const r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/' + path, { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  return r.getResponseCode() === 200 ? JSON.parse(r.getContentText()).fields || {} : null;
}
function once_(k) { const c = CacheService.getScriptCache(); if (c.get(k)) return false; c.put(k, '1', 21600); return true; }
function rial_(b) { return b / 1000 + ' ريال'; }
function notifyClaim_(token, id) {
  if (!/^\w{10,40}$/.test(id)) return false;
  const c = fire_(token, 'claims/' + id), n = fire_(token, 'settings/notify');
  if (!c || !n || !n.emails.arrayValue.values) return false;
  const m = fire_(token, 'members/' + c.member.stringValue), to = n.emails.arrayValue.values.map(function (v) { return v.stringValue; });
  if (!m || !once_('c:' + id)) return false;
  const who = m.name.stringValue, k = +c.count.integerValue, sum = rial_(k * c.amount.integerValue), note = c.note.stringValue;
  MailApp.sendEmail({ to: to.join(','), name: 'صندوق البيت', subject: 'دفعة جديدة من ' + who + ': ' + sum,
    body: 'سجّل ' + who + ' أنه دفع ' + sum + (k === 2 ? ' عن شهرين' : k > 2 ? ' عن ' + k + (k < 11 ? ' أشهر' : ' شهرًا') : '') + ' بتاريخ ' + c.at.stringValue + '.' + (note ? '\nملاحظة: ' + note : '') + '\n\nافتح الصندوق للتأكيد أو الرفض:\n' + SITE });
  return true;
}
function inviteMember_(token, mail) {
  if (!/^[^@\s,;<>"\/]+@[^@\s,;<>"\/]+\.[^@\s,;<>"\/]+$/.test(mail)) return false;
  // قائمة البريد لا يقرؤها إلا المدير، فلا يستطيع غيره إرسال دعوة
  const all = fire_(token, 'access?pageSize=1'), a = all && fire_(token, 'access/' + encodeURIComponent(mail));
  if (!a) return false;
  const m = fire_(token, 'members/' + a.member.stringValue); if (!m || !once_('i:' + mail)) return false;
  MailApp.sendEmail({ to: mail, name: 'صندوق البيت', subject: 'دعوة إلى صندوق البيت',
    body: 'السلام عليكم ' + m.name.stringValue + '\n\nأضافك مدير الصندوق. افتح الرابط وادخل بحساب Google هذا (' + mail + '):\n' + SITE + '\n\nعلى الآيفون: افتحه في Safari، ثم زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية».' });
  return true;
}
// شغّلها مرة واحدة من المحرر لمنح الإذن: يصلك بريد تجريبي
function testMail() {
  UrlFetchApp.fetch(SITE, { muteHttpExceptions: true });
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), name: 'صندوق البيت', subject: 'بريد صندوق البيت يعمل', body: 'ستصل إشعارات الدفعات إلى المدير من هنا.\n' + SITE });
}
