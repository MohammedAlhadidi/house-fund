import { useEffect, useState } from 'react';
import { Megaphone, ArrowDownLeft, ArrowUpRight, Plus, Users, MessageCircle, Copy, ChevronRight, ChevronLeft, Trash2, ImagePlus, ReceiptText, X } from 'lucide-react';
import { arabic, Sheet, Form, Field, Money, Months, Avatar, Seg, Stepper } from './ui.jsx';
import { CATS, add, ago, amt, clock, ar, dn, key, max, messages, min, mn, mons, n, now, plain, range, rl, SIGN, ymd } from './fund.js';
import { mailer, newId, readSlip, saveSlip, shrink, stamp, tell, write } from './db.js';

export const MAIL = /^[^@\s,;<>"\/]+@[^@\s,;<>"\/]+\.[^@\s,;<>"\/]+$/;
const today = () => ymd(new Date());
export const access = (list, id, email, role) => {
  const old = list.find(a => a.member === id), rest = list.filter(a => a.member !== id), ops = [];
  if (old && old.id !== email) ops.push({ p: 'access/' + old.id, x: 1 });
  if (email && (!old || old.id !== email || old.role !== role)) ops.push({ p: 'access/' + email, d: { member: id, role } });
  if (ops.length) ops.push({ p: 'settings/notify', d: { emails: [...rest.filter(a => a.role === 'mgr').map(a => a.id), ...(email && role === 'mgr' ? [email] : [])] } });
  return ops;
};
export const payOps = (member, months, amount, at, rc) => months.map(month => ({ p: 'payments/' + key(member, month), d: { member, month, amount, at, ...(rc && { rc }) } }));

function SlipInput({ img, set, label = 'صورة الإيصال', hint = 'اختياري، يراها المدير وصاحبها، وتُحذف سنويًا' }) {
  const [err, setErr] = useState('');
  const pick = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; setErr(''); try { set(await shrink(f)); } catch { setErr('لم تُفتح هذه الصورة. اختر لقطة شاشة أو صورة أخرى.'); } };
  return <div className="field"><span>{label}<small>{hint}</small></span>{img ? <div className="slip"><img src={img} alt="الصورة المرفقة" /><b>أُرفقت الصورة</b><button type="button" className="icon" aria-label="إزالة الصورة" onClick={() => set('')}><X /></button></div>
    : <label className="drop"><ImagePlus />إرفاق صورة<input type="file" accept="image/*" onChange={pick} /></label>}{err && <p className="err" role="alert">{err}</p>}</div>;
}
export function SlipSheet({ rc, title, bill, close }) {
  const [img, setImg] = useState(null); useEffect(() => { readSlip(rc, bill).then(x => setImg(x || ''), () => setImg('')); }, [rc]);
  return <Sheet title={title || (bill ? 'صورة الفاتورة' : 'صورة الإيصال')} onClose={close}>{img ? <img className="slip-full" src={img} alt={bill ? 'صورة الفاتورة' : 'صورة الإيصال'} /> : <p className="hint" role="status">{img === null ? 'جارٍ فتح الصورة…' : 'لم تُفتح الصورة. تحقق من الاتصال وحاول مرة أخرى.'}</p>}</Sheet>;
}
export function AddMenu({ open, close }) {
  const I = ({ icon: Ic, c, t, s, k }) => <li><button className="row" onClick={() => open(k)}><span className={'av ' + c}><Ic /></span><span><b>{t}</b><small>{s}</small></span></button></li>;
  return <Sheet title="ماذا تريد أن تسجل؟" onClose={close}><ul className="list"><I icon={ArrowDownLeft} c="ok" t="مساهمة من فرد" s="شهر واحد أو عدة أشهر" k={{ s: 'pay' }} /><I icon={ArrowUpRight} c="out" t="مصروف" s="مبلغ صُرف من الصندوق" k={{ s: 'entry', kind: 'out' }} /><I icon={Plus} c="ok" t="إيداع إضافي" s="تبرع أو مبلغ من خارج المساهمات" k={{ s: 'entry', kind: 'in' }} /><I icon={Users} c="" t="أفراد جدد" s="إضافة اسم أو أكثر" k={{ s: 'members' }} /><I icon={Megaphone} c="" t="إعلان للعائلة" s="رسالة تظهر للجميع في الرئيسية" k={{ s: 'news' }} /></ul></Sheet>;
}

// إعلان واحد في كل وقت: الجديد يحل مكان السابق
export function NewsSheet({ news, close, say }) {
  const [t, setT] = useState(news?.text || ''), p = 'settings/news', back = () => write([news ? { p, d: { text: news.text, at: stamp() } } : { p, x: 1 }]);
  const go = async (op, done) => { try { await write([op]); } catch (e) { if (e?.code === 'permission-denied') return 'انشر قواعد الحماية الجديدة أولًا، ثم حاول مرة أخرى.'; throw e; } close(); say(done, back); };
  const save = async () => { const text = t.trim(); if (!text) return 'اكتب نص الإعلان.'; const r = await go({ p, d: { text, at: stamp() } }, 'نُشر الإعلان للعائلة'); if (r) return r; tell({ k: 'news' }, 1); };
  return <Sheet title={news ? 'تعديل الإعلان' : 'إعلان للعائلة'} onClose={close}><Form onSave={save} label="نشر الإعلان" danger={news && <button type="button" className="btn ghost red" onClick={() => go({ p, x: 1 }, 'حُذف الإعلان').then(r => r && say(r))}><Trash2 />حذف الإعلان</button>}>
    <Field label="نص الإعلان" hint={`${n(t.length)} من ${n(300)}`}><textarea rows={5} maxLength={300} value={t} onChange={e => setT(e.target.value)} placeholder="مثل: اجتماع العائلة يوم الجمعة بعد صلاة العصر في بيت الوالد." /></Field><p className="hint">يظهر لكل أفراد العائلة{news ? '، ويحل مكان الإعلان الحالي' : ''}، ويصل إشعار لمن فعّل الإشعارات.</p></Form></Sheet>;
}

// تسجيل المدير لمساهمة، أو تسجيل الفرد لدفعته هو
export function PaySheet({ F, close, say, open, member, month, edit, claim }) {
  const [img, setImg] = useState('');
  const [id, setId] = useState(edit?.member || member || F.M.find(m => !m.left && F.owed(m, add(now(), 1)).length)?.id || F.M[0]?.id);
  const m = F.mem(id), first = edit?.month || month || F.firstDue(m), [cnt, setCnt] = useState(1), [each, setEach] = useState(plain(edit?.amount || F.cfg.amount));
  const list = range(min(max(F.cfg.start, m.from), first), max(add(now(), 12), first));
  const save = async f => {
    const amount = amt(f.get('amount')), at = f.get('at'), from = f.get('month') || first;
    if (!amount) return 'اكتب المبلغ، مثل ٥';
    if (edit) { await write([{ p: 'payments/' + key(id, edit.month), d: { member: id, month: edit.month, amount, at, ...(edit.rc && { rc: edit.rc }) } }]); close(); return say('حُفظ التعديل'); }
    const pre = []; for (let x = from; pre.length < cnt; x = add(x, 1)) if (!F.P.has(key(id, x))) pre.push(x);
    if (!claim && cnt === 1 && pre[0] !== from) return `مساهمة ${mn(from)} مسجلة من قبل.`;
    const rc = img ? await saveSlip(id, img) : '', lost = img && !rc ? ' لكن الصورة لم تُحفظ.' : '';
    if (claim) {
      const cid = newId(), r = await write([{ p: 'claims/' + cid, d: { member: id, month: from, count: cnt, amount, at, note: f.get('note').trim(), sent: stamp(), ...(rc && { rc }) } }]);
      close(); say(r === 'later' ? 'حُفظت في هاتفك وتُرسل عند عودة الاتصال.' : lost ? 'سُجلت دفعتك،' + lost : 'سُجلت دفعتك، وتظهر للمدير الآن.');
      if (r === 'ok') mailer('notify', cid); return;
    }
    const ms = pre;
    await write(payOps(id, ms, amount, at, rc)); close(); tell({ k: 'paid', ids: ms.map(x => key(id, x)) }, 1);
    say(`سُجلت مساهمة ${m.name}: ${rl(amount * ms.length)}` + (lost && '،' + lost), () => write(ms.map(x => ({ p: 'payments/' + key(id, x), x: 1 }))));
  };
  const del = async () => { const { id: _, ...d } = edit; await write([{ p: 'payments/' + key(id, edit.month), x: 1 }]); close(); say('أُلغيت الدفعة', () => write([{ p: 'payments/' + key(d.member, d.month), d }])); };
  return <Sheet title={claim ? 'دفعت مساهمتي' : edit ? `دفعة ${m.name} لشهر ${mn(edit.month)}` : 'تسجيل مساهمة'} onClose={close}>
    <Form onSave={save} label={claim ? 'إرسال إلى المدير' : edit ? 'حفظ التعديل' : 'تسجيل'} danger={edit && <button type="button" className="btn ghost red" onClick={del}><Trash2 />إلغاء هذه الدفعة</button>}>
      {!claim && !edit && <Field label="الفرد"><select value={id} onChange={e => setId(e.target.value)}>{F.M.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>}
      {!edit && <div className="two" key={id}><Months label="ابتداءً من" name="month" list={list} defaultValue={first} /><div className="field"><span>عدد الأشهر</span><Stepper v={cnt} set={setCnt} max={12} text={mons(cnt)} /></div></div>}
      <div className="two"><Money label="المبلغ لكل شهر" name="amount" value={each} onChange={e => setEach(e.target.value)} /><Field label="تاريخ الدفع" type="date" name="at" required defaultValue={edit?.at || today()} max={today()} min="2000-01-01" /></div>
      {!edit && amt(each) > 0 && <p className="total"><span>المجموع</span><b>{rl(amt(each) * cnt)}</b></p>}
      {!edit && <SlipInput img={img} set={setImg} />}{edit?.rc && <button type="button" className="btn ghost" onClick={() => open({ s: 'slip', rc: edit.rc })}><ReceiptText />عرض الإيصال</button>}
      {claim && <><Field label="ملاحظة" hint="اختياري" name="note" maxLength={140} placeholder="مثل: تحويل بنكي" /><p className="hint">يدخل المبلغ في الرصيد بعد تأكيد المدير.</p></>}
    </Form></Sheet>;
}
export function BatchSheet({ F, mo, close, say }) {
  const un = F.month(mo).un, [on, setOn] = useState(() => new Set(un.map(m => m.id))), all = on.size === un.length;
  const save = async () => { const ms = un.filter(m => on.has(m.id)); if (!ms.length) return 'حدد فردًا واحدًا على الأقل.'; await write(ms.flatMap(m => payOps(m.id, [mo], F.cfg.amount, today()))); close(); tell({ k: 'paid', ids: ms.map(m => key(m.id, mo)) }, 1); say(`سُجلت مساهمة ${ms.length === 1 ? ms[0].name : ms.length === 2 ? 'فردين' : n(ms.length) + (ms.length < 11 ? ' أفراد' : ' فردًا')}: ${rl(F.cfg.amount * ms.length)}`, () => write(ms.map(m => ({ p: 'payments/' + key(m.id, mo), x: 1 })))); };
  return <Sheet title={'تحصيل ' + mn(mo)} onClose={close}><Form onSave={save} label={`تسجيل ${rl(F.cfg.amount * on.size)}`}>
    <div className="head"><p className="hint">حدد من استلمت منهم</p><button type="button" className="link" onClick={() => setOn(new Set(all ? [] : un.map(m => m.id)))}>{all ? 'إلغاء التحديد' : 'تحديد الكل'}</button></div>
    <ul className="list">{un.map(m => <li key={m.id}><label className="row"><Avatar id={m.id} name={m.name} /><span><b>{m.name}</b><small>{rl(F.cfg.amount)}</small></span><input type="checkbox" checked={on.has(m.id)} onChange={() => setOn(s => { const x = new Set(s); x.has(m.id) ? x.delete(m.id) : x.add(m.id); return x; })} /></label></li>)}</ul></Form></Sheet>;
}
export function EntrySheet({ kind, entry, close, say, open }) {
  const k = entry?.kind || kind, out = k === 'out', [cat, setCat] = useState(entry?.cat || ''), [img, setImg] = useState(''), [rc, setRc] = useState(entry?.rc || '');
  const save = async f => { const amount = amt(f.get('amount')), title = f.get('title').trim(); if (!amount) return 'اكتب المبلغ، مثل ١٢٫٥٠٠'; if (!title) return 'اكتب وصفًا قصيرًا.';
    const id = entry?.id || newId(), pic = img ? await saveSlip('', img, 1) : rc, d = { kind: k, title, amount, date: f.get('date'), note: f.get('note').trim() }, x = { ...(out && cat && { cat }), ...(pic && { rc: pic }) };
    let lost = img && !pic ? '، لكن صورة الفاتورة لم تُحفظ' : '';
    try { await write([{ p: 'entries/' + id, d: { ...d, ...x } }]); }
    // قبل نشر قواعد الحماية الجديدة لا يُقبل التصنيف والصورة، فنحفظ المصروف نفسه ولا نضيّعه
    catch (e) { if (e?.code !== 'permission-denied' || !(x.cat || x.rc)) throw e; await write([{ p: 'entries/' + id, d }]); lost = '، دون التصنيف والصورة. انشر القواعد الجديدة أولًا'; }
    if (entry?.rc && entry.rc !== pic && !lost) write([{ p: 'bills/' + entry.rc, x: 1 }]).catch(() => {});
    close(); if (!entry) tell({ k: 'entry', id }, 1); say((entry ? 'حُفظ التعديل' : (out ? 'سُجل المصروف: ' : 'سُجل الإيداع: ') + rl(amount)) + lost, entry ? null : () => write([{ p: 'entries/' + id, x: 1 }, ...(pic ? [{ p: 'bills/' + pic, x: 1 }] : [])])); };
  const del = async () => { const { id, ...d } = entry; let back; await write([{ p: 'entries/' + id, x: 1 }]); close(); say('حُذفت الحركة', () => { back = 1; return write([{ p: 'entries/' + id, d }]); }); if (d.rc) setTimeout(() => back || write([{ p: 'bills/' + d.rc, x: 1 }]).catch(() => {}), 9000); };
  return <Sheet title={(entry ? 'تعديل ' : '') + (out ? 'مصروف' : 'إيداع إضافي')} onClose={close}><Form onSave={save} label="حفظ" danger={entry && <button type="button" className="btn ghost red" onClick={del}><Trash2 />حذف</button>}>
    <Money label="المبلغ" name="amount" defaultValue={plain(entry?.amount)} /><Field label="الوصف" name="title" maxLength={80} defaultValue={entry?.title} placeholder={out ? 'مثل: صيانة المكيف' : 'مثل: تبرع'} />
    {out && <div className="field"><span>التصنيف<small>اختياري</small></span><div className="cats" role="group" aria-label="التصنيف">{Object.entries(CATS).map(([c, t]) => <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(cat === c ? '' : c)}>{t}</button>)}</div></div>}
    <Field label="التاريخ" type="date" name="date" required defaultValue={entry?.date || today()} min="2000-01-01" max={today()} /><Field label="ملاحظة" hint="اختياري" name="note" maxLength={140} defaultValue={entry?.note} />
    {out && (rc && !img ? <div className="field"><span>صورة الفاتورة</span><div className="two"><button type="button" className="btn ghost" onClick={() => open({ s: 'slip', rc, bill: 1 })}><ReceiptText />عرض الفاتورة</button><button type="button" className="btn ghost" onClick={() => setRc('')}><X />إزالة الصورة</button></div></div> : <SlipInput img={img} set={setImg} label="صورة الفاتورة" hint="اختياري، يراها جميع أفراد العائلة" />)}</Form></Sheet>;
}
// صفوف أسماء جديدة: تستخدمها الإضافة والإعداد الأول
export function Rows({ count = 1 }) {
  const [c, setC] = useState(count);
  return <><div className="people">{Array.from({ length: c }, (_, i) => <fieldset key={i}><legend>{n(i + 1)}</legend><input name="n" maxLength={40} placeholder="الاسم" aria-label={'اسم الفرد ' + (i + 1)} /><input name="e" type="email" dir="ltr" autoComplete="off" placeholder="name@gmail.com" aria-label={'بريد الفرد ' + (i + 1)} /><input name="v" inputMode="decimal" onInput={arabic} placeholder={'دفع سابقًا ' + SIGN} aria-label={'ما دفعه الفرد سابقًا ' + (i + 1)} /><select name="r" aria-label={'صلاحية الفرد ' + (i + 1)}><option value="">عضو</option><option value="mgr">مدير</option></select></fieldset>)}</div><button type="button" className="btn ghost" onClick={() => setC(c + 1)}><Plus />اسم آخر</button></>;
}
export function readRows(f, { M = [], list = [], from }) {
  const g = k => f.getAll(k).map(x => String(x).trim()), [N, E, V, R] = ['n', 'e', 'v', 'r'].map(g), names = new Set(M.map(m => m.name)), mails = new Set(list.map(a => a.id)), ops = [], sent = []; let acc = [...list], t = Date.now();
  for (let i = 0; i < N.length; i++) {
    if (!N[i]) { if (E[i] || V[i]) return 'يوجد صف بلا اسم.'; continue; }
    const e = E[i].toLowerCase(), prev = V[i] ? amt(V[i]) : 0;
    if (names.has(N[i])) return `الاسم «${N[i]}» مكرر.`; if (prev === null) return `المبلغ المكتوب عند ${N[i]} غير صحيح.`;
    if (e && !MAIL.test(e)) return `بريد ${N[i]} غير صحيح.`; if (e && mails.has(e)) return `البريد ${e} مسجل لفرد آخر.`; if (R[i] && !e) return `المدير ${N[i]} يحتاج إلى بريد حتى يدخل.`;
    names.add(N[i]); const id = newId(); ops.push({ p: 'members/' + id, d: { name: N[i], from, left: null, order: t++, prev } });
    if (e) { mails.add(e); acc.push({ id: e, member: id, role: R[i] }); sent.push(e); ops.push({ p: 'access/' + e, d: { member: id, role: R[i] } }); }
  }
  if (sent.length) ops.push({ p: 'settings/notify', d: { emails: acc.filter(a => a.role === 'mgr').map(a => a.id) } });
  return { ops, sent };
}
export const invite = async (mails, say) => { if (!mails.length) return; const r = await Promise.all(mails.map(m => mailer('invite', m))), ok = r.filter(Boolean).length; if (ok) say(ok === 1 ? 'أُرسلت الدعوة بالبريد' : `أُرسلت الدعوات بالبريد (${n(ok)})`); };
export function MembersSheet({ F, list, close, say }) {
  const save = async f => { const r = readRows(f, { M: F.M, list, from: f.get('from') }); if (typeof r === 'string') return r; if (!r.ops.length) return 'اكتب اسمًا واحدًا على الأقل.'; await write(r.ops); close(); say('أُضيفت الأسماء'); invite(r.sent, say); };
  return <Sheet title="إضافة أفراد" onClose={close}><Form onSave={save} label="حفظ"><p className="hint">يدخل كل فرد بحساب Gmail المكتوب هنا. البريد والمبلغ السابق يمكن إضافتهما لاحقًا.</p><Rows /><Months label="يدفعون ابتداءً من" name="from" list={range(F.cfg.start, add(max(now(), F.cfg.start), 12))} defaultValue={max(now(), F.cfg.start)} /></Form></Sheet>;
}
export function EditMember({ F, id, list, close, say }) {
  const m = F.mem(id), has = m.prev > 0 || F.paidBy(id).length > 0, { email, role, id: _, seen: __, ...old } = m, me = 'members/' + id;
  const save = async f => { const name = f.get('name').trim(), e = f.get('email').trim().toLowerCase(), r = f.get('role'), prev = f.get('prev').trim() ? amt(f.get('prev')) : 0;
    if (!name) return 'اكتب الاسم.'; if (prev === null) return 'المبلغ السابق غير صحيح.'; if (e && !MAIL.test(e)) return 'البريد غير صحيح.'; if (r && !e) return 'المدير يحتاج إلى بريد حتى يدخل.'; if (list.some(a => a.id === e && a.member !== id)) return 'هذا البريد مسجل لفرد آخر.';
    await write([{ p: me, d: { ...old, name, prev, from: f.get('from') } }, ...access(list, id, e, r)]); close(); say('حُفظت البيانات'); if (e && e !== email) invite([e], say); };
  const out = async () => { const acc = email ? access(list, id, '', '') : [];
    await write(has ? [{ p: me, d: { ...old, left: m.left ? null : now(), from: m.left ? now() : m.from } }] : [{ p: me, x: 1 }, ...acc]); close(1);
    say(has ? m.left ? 'عاد للمشاركة' : 'سُجل انسحابه' : 'حُذف الاسم', () => write([{ p: me, d: old }, ...(!has && email ? [{ p: 'access/' + email, d: { member: id, role } }, ...access(list.filter(a => a.member !== id), id, email, role).slice(-1)] : [])])); };
  return <Sheet title={'بيانات ' + m.name} onClose={() => close()}><Form onSave={save} label="حفظ" danger={<><button type="button" className="btn ghost red" onClick={out}>{!has ? 'حذف الاسم' : m.left ? 'إعادته ابتداءً من ' + mn(now()) : 'انسحاب ابتداءً من ' + mn(now())}</button>{has && <p className="hint">تبقى دفعاته السابقة محسوبة في الرصيد.</p>}</>}>
    <Field label="الاسم" name="name" maxLength={40} defaultValue={m.name} /><Field label="حساب Gmail" name="email" type="email" dir="ltr" autoComplete="off" defaultValue={email} placeholder="name@gmail.com" />
    <div className="two"><Field label="الصلاحية"><select name="role" defaultValue={role}><option value="">عضو</option><option value="mgr">مدير</option></select></Field><Money label="دفع سابقًا" hint="قبل الصندوق" name="prev" defaultValue={plain(m.prev)} /></div>
    <Months label="يدفع ابتداءً من" name="from" list={range(min(m.from, F.cfg.start), max(m.from, add(now(), 12)))} defaultValue={m.from} /></Form></Sheet>;
}
export function Profile({ F, id, me, admin, open, close }) {
  const m = F.mem(id), y0 = +min(F.cfg.start, F.paidBy(id)[0]?.month || F.cfg.start).slice(0, 4), [y, setY] = useState(Math.max(y0, +now().slice(0, 4)));
  if (!m) return null; const o = F.owed(m, add(now(), 1));
  return <Sheet title="سجل الفرد" onClose={close}><div className="who"><Avatar id={m.id} name={m.name} big /><div><h3>{m.name}</h3><p>{m.left ? 'انسحب من ' + mn(m.left) : 'مشارك منذ ' + mn(max(m.from, F.cfg.start))}{m.role && '، مدير'}</p>{admin && <p dir="auto">{m.email || 'لم يُضف بريده بعد'}</p>}{F.knowsSeen && <p>{m.seen ? `آخر دخول: ${ago(m.seen)}، ${clock(m.seen)}` : 'لم يدخل التطبيق بعد'}</p>}</div></div>
    <dl className="stats"><div><dt>مجموع ما دفعه</dt><dd>{rl(F.total(id))}</dd></div><div><dt>باقٍ عليه</dt><dd className={o.length ? 'late' : 'good'}>{o.length ? rl(o.length * F.cfg.amount) : 'لا شيء'}</dd></div></dl>
    <div className="mon"><button className="icon" aria-label="السنة السابقة" disabled={y <= y0} onClick={() => setY(y - 1)}><ChevronRight /></button><h2>{ar(y)}</h2><button className="icon" aria-label="السنة التالية" disabled={y >= +add(now(), 12).slice(0, 4)} onClick={() => setY(y + 1)}><ChevronLeft /></button></div>
    <div className="cells">{range(y + '-01', y + '-12').map(mo => { const p = F.P.get(key(id, mo)), d = F.due(m, mo), late = d && mo <= now(), see = !admin && id === me && p?.rc; return <button key={mo} className={p ? 'ok' : late ? 'late' : ''} disabled={!see && (!admin || !(p || d))} onClick={() => open(see ? { s: 'slip', rc: p.rc, title: 'إيصال ' + mn(mo) } : { s: 'pay', ...(p ? { edit: p } : { member: id, month: mo }) })}>{mn(mo, false)}<small>{p?.rc && (admin || id === me) && <ReceiptText className="mini" />}{p ? rl(p.amount) : late ? 'لم يدفع' : d ? 'قادم' : '—'}</small></button>; })}</div>
    {admin && <><button className="btn" onClick={() => open({ s: 'pay', member: id })}>تسجيل مساهمة</button><div className="two"><button className="btn ghost" onClick={() => open({ s: 'msg', kind: o.length ? 'mremind' : 'mstat', id })}><MessageCircle />رسالة</button><button className="btn ghost" onClick={() => open({ s: 'edit', id })}>تعديل البيانات</button></div></>}</Sheet>;
}
export function MessageSheet({ F, mo, kind: k0, id, close, say }) {
  const [kind, setKind] = useState(k0), one = !!id, make = k => messages[k](F, mo, F.mem(id)), [t, setT] = useState(() => make(k0));
  return <Sheet title={one ? 'رسالة إلى ' + F.mem(id).name : 'رسالة ' + mn(mo)} onClose={close}><Seg label="نوع الرسالة" value={kind} set={k => { setKind(k); setT(make(k)); }} items={one ? [['mremind', 'تذكير'], ['mstat', 'كشف حسابه']] : [['remind', 'تذكير بالدفع'], ['report', 'كشف الشهر']]} />
    <textarea rows={10} value={t} onChange={e => setT(e.target.value)} aria-label="نص الرسالة" /><a className="btn" target="_blank" rel="noopener" href={'https://wa.me/?text=' + encodeURIComponent(t)}><MessageCircle />فتح في واتساب</a><button className="btn ghost" onClick={async () => { try { await navigator.clipboard.writeText(t); say('نُسخ النص'); } catch { say('حدد النص وانسخه يدويًا'); } }}><Copy />نسخ النص</button></Sheet>;
}
