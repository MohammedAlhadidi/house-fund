import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, Download, Ellipsis, Share, SquarePlus, Check, Printer, Smartphone, X, MessageCircle, Eye, EyeOff, KeyRound, BellRing, BellOff, Sun, Moon, Megaphone, Pencil } from 'lucide-react';
import { FAMILY } from './config.js';
import { CATS, add, ago, clock, ar, n, max, min, mn, now, num, range, rl, rt, SIGN } from './fund.js';
import { Avatar, Seg, Sheet } from './ui.jsx';
import { appCode, canPush, codeIn, disablePush, enablePush, pushOn } from './db.js';

const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
export const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
// أندرويد يعرض التثبيت مرة واحدة عند الفتح، فنحتفظ بالطلب حتى يضغط المستخدم الزر
let ask = null; const subs = new Set();
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; subs.forEach(f => f({})); });
addEventListener('appinstalled', () => { ask = null; store.set('noapp', '1'); subs.forEach(f => f({})); });
const useAsk = () => { const [, f] = useState(); useEffect(() => { subs.add(f); return () => subs.delete(f); }, []); };
const start = async open => { if (!ask) return open({ s: 'install' }); const a = ask; ask = null; await a.prompt(); subs.forEach(f => f({})); };

const turnOn = async say => { let r; try { r = await enablePush(); } catch (e) { console.error(e); r = 'server'; } say(r === 'ok' ? 'فُعّلت الإشعارات. يصلك إشعار ترحيبي الآن.' : r === 'denied' ? 'لم يُسمح بالإشعارات. فعّلها من إعدادات الهاتف لهذا التطبيق.' : 'لم تُفعّل الإشعارات. حاول بعد قليل.'); return r === 'ok'; };
export function NotifSection({ admin, open, say }) {
  const [on, setOn] = useState(null), [busy, setBusy] = useState(false); useEffect(() => { pushOn().then(setOn, () => setOn(false)); }, []);
  const L = admin ? ['دفعة جديدة تنتظر تأكيدك'] : [];
  return <section className="card"><div className="head"><h2>{on ? <BellRing /> : <BellOff />}الإشعارات</h2>{on && <span className="chip ok"><Check />مفعّلة</span>}</div><ul className="ticks">{[...L, 'اعتماد دفعتك أو رفضها', 'مصروف أو إيداع جديد في الصندوق', 'اكتمال مساهمات الشهر', 'تذكير بالمساهمة يوم ٢٣، وإن صادف جمعة أو سبت فيوم الخميس قبله'].map(x => <li key={x}><Check />{x}</li>)}</ul>
    {!canPush ? <><p className="hint">{ios && !installed ? 'على الآيفون ثبّت التطبيق على الشاشة أولًا، ثم افتحه من أيقونته وفعّل الإشعارات من هنا.' : 'هذا المتصفح لا يدعم الإشعارات.'}</p>{ios && !installed && <button className="btn" onClick={() => open({ s: 'install' })}><Download />تثبيت على الشاشة</button>}</>
      : on ? <button className="btn ghost" disabled={busy} onClick={async () => { setBusy(true); try { await disablePush(); setOn(false); say('أُوقفت الإشعارات على هذا الهاتف'); } catch { say('لم تتوقف الإشعارات. حاول مرة أخرى.'); } setBusy(false); }}>إيقافها على هذا الهاتف</button>
      : <button className="btn" disabled={busy || on === null} onClick={async () => { setBusy(true); setOn(await turnOn(say)); setBusy(false); }}><BellRing />{busy ? 'جارٍ التفعيل…' : 'تفعيل الإشعارات'}</button>}</section>;
}
export function InstallCard({ open, say }) {
  useAsk(); const [off, setOff] = useState(() => !!store.get('noapp'));
  const [bell, setBell] = useState(installed && canPush && Notification.permission === 'default');
  if (bell) return <section className="card app-card"><span className="av big"><BellRing /></span><div><h2>فعّل الإشعارات</h2><p>اعتماد دفعاتك وتذكير الراتب</p></div><button className="btn sm" onClick={async () => { if (await turnOn(say) || Notification.permission !== 'default') setBell(false); }}>تفعيل</button></section>;
  if (installed || off || !(ask || matchMedia('(max-width: 959px)').matches)) return null;
  return <section className="card app-card"><span className="av big"><Smartphone /></span><div><h2>ثبّت لمّتنا</h2><p>على شاشة هاتفك مثل أي تطبيق</p></div><button className="btn sm" onClick={() => start(open)}>تثبيت</button><button className="icon" aria-label="إخفاء" onClick={() => { store.set('noapp', '1'); setOff(true); }}><X /></button></section>;
}
export function InstallSection({ open, say }) {
  useAsk(); const [code, setCode] = useState(''), [busy, setBusy] = useState(false);
  if (installed) return <section className="card"><h2>التطبيق</h2><p className="hint good row-ic"><Check />لمّتنا مثبت على شاشتك.</p></section>;
  const make = async () => { setBusy(true); try { setCode(await appCode() || ''); } catch (e) { console.error(e.code); say('لم يُنشأ الرمز. حاول مرة أخرى.'); } setBusy(false); };
  const copy = async () => { try { await navigator.clipboard.writeText(code); setCode(''); say('نُسخ الرمز. افتح التطبيق من الشاشة والصقه.'); } catch { say('لم يُنسخ الرمز. حاول مرة أخرى.'); } };
  return <section className="card"><h2>التطبيق على شاشة الهاتف</h2><p className="hint">يعمل على الآيفون والأندرويد دون متجر ودون تكلفة.</p><button className="btn" onClick={() => start(open)}><Download />تثبيت على الشاشة</button>
    {ios && <details><summary>لم يفتح الدخول داخل التطبيق؟</summary><p className="hint">أنشئ رمزًا هنا، ثم افتح التطبيق من الشاشة واختر «الدخول برمز». الرمز لك وحدك ويعمل نحو ساعة، فلا ترسله لأحد.</p>{code ? <button className="btn" onClick={copy}><Copy />نسخ الرمز</button> : <button className="btn ghost" disabled={busy} onClick={make}><KeyRound />{busy ? 'انتظر…' : 'إنشاء رمز دخول'}</button>}</details>}</section>;
}
export function InstallSheet({ close }) {
  const [on, setOn] = useState(ios), S = ({ icon: I, children }) => <li><span className="av"><I /></span><p>{children}</p></li>;
  return <Sheet title="تثبيت على الشاشة" onClose={close}><div className="seg" role="group" aria-label="نوع الهاتف"><button aria-pressed={on} onClick={() => setOn(true)}>آيفون</button><button aria-pressed={!on} onClick={() => setOn(false)}>أندرويد</button></div>
    {on ? <ol className="steps"><S icon={Share}>في Safari اضغط زر المشاركة. إن لم تجده فاضغط <b><Ellipsis />النقاط الثلاث</b> أسفل الشاشة ثم <b>مشاركة</b> <bdi>(Share)</bdi>.</S><S icon={SquarePlus}>انزل في القائمة واختر <b>إضافة إلى الشاشة الرئيسية</b> <bdi>(Add to Home Screen)</bdi>.</S><S icon={Check}>اضغط <b>إضافة</b> <bdi>(Add)</bdi>، ثم افتح «لمّتنا» من أيقونته وادخل بحسابك مرة واحدة.</S></ol>
      : <ol className="steps"><S icon={Ellipsis}>في Chrome اضغط <b>النقاط الثلاث</b> أعلى الشاشة.</S><S icon={SquarePlus}>اختر <b>إضافة إلى الشاشة الرئيسية</b> <bdi>(Add to Home screen)</bdi>.</S><S icon={Check}>اضغط <b>تثبيت</b> <bdi>(Install)</bdi>.</S></ol>}
    <button className="btn" onClick={() => close()}>فهمت</button></Sheet>;
}
export function CodeLogin() {
  const [on, setOn] = useState(false), [t, setT] = useState(''), [err, setErr] = useState('');
  const go = async x => { setErr(''); try { await codeIn(x); } catch (e) { console.error(e.code); setErr('الرمز غير صحيح أو انتهت مدته. أنشئ رمزًا جديدًا من Safari.'); } };
  if (!on) return <button className="link light" onClick={() => setOn(true)}>لم ينجح الدخول؟ الدخول برمز</button>;
  return <div className="code"><p>افتح الصندوق في Safari، ثم الإعدادات أو حسابي، وأنشئ رمز دخول وانسخه.</p><input dir="ltr" value={t} onChange={e => { setT(e.target.value); if (e.target.value.length > 300) go(e.target.value); }} placeholder="الصق الرمز هنا" aria-label="رمز الدخول" autoComplete="off" />{err && <p className="err" role="alert">{err}</p>}</div>;
}

// اختيار المستخدم '' أو light أو dark. الصفحة نفسها تحمل دائمًا اللون الفعلي، فلا يعتمد شيء على إعداد الهاتف بعد الاختيار
const night = matchMedia('(prefers-color-scheme: dark)');
const choice = () => { const t = store.get('theme'); return t === 'light' || t === 'dark' ? t : ''; };
const shade = () => { document.documentElement.dataset.theme = choice() || (night.matches ? 'dark' : 'light'); };
const looks = new Set();
const redo = () => { shade(); looks.forEach(f => f(choice())); };
const paint = v => { store.set('theme', v); redo(); };
shade(); night.addEventListener('change', redo); addEventListener('pageshow', redo); addEventListener('storage', redo);
const useLook = () => { const [t, set] = useState(choice), [, turn] = useState(); useEffect(() => { const f = v => { set(v); turn({}); }; looks.add(f); return () => looks.delete(f); }, []); return t; };
export function ThemeButton() {
  const t = useLook(), dark = t ? t === 'dark' : night.matches, to = dark ? 'light' : 'dark';
  return <button className="icon" aria-label={dark ? 'الوضع النهاري' : 'الوضع الليلي'} onClick={() => paint(to)}>{dark ? <Sun /> : <Moon />}</button>;
}
export function ThemeSection() {
  const t = useLook();
  return <section className="card"><h2>المظهر</h2><Seg label="المظهر" value={t} set={paint} items={[['', 'تلقائي'], ['light', 'نهاري'], ['dark', 'ليلي']]} /><p className="hint">{t ? 'يبقى هكذا على هذا الهاتف.' : 'يتبع إعداد هاتفك.'}</p></section>;
}
// يخفيه الفرد من هاتفه فقط، ويعود الظهور مع كل إعلان جديد
export function NewsCard({ news, admin, open }) {
  const [off, setOff] = useState(() => +store.get('news') || 0); if (!news || (!admin && off >= news.at)) return null;
  return <section className="card news"><span className="av"><Megaphone /></span><div><h2>إعلان من المدير</h2><p dir="auto">{news.text}</p><small>{ago(news.at)}، {clock(news.at)}</small></div>{admin ? <button className="icon" aria-label="تعديل الإعلان" onClick={() => open({ s: 'news' })}><Pencil /></button> : <button className="icon" aria-label="إخفاء الإعلان" onClick={() => { store.set('news', news.at); setOff(news.at); }}><X /></button>}</section>;
}
export const useHidden = () => { const [h, set] = useState(() => store.get('hide') === '1'); return [h, () => { store.set('hide', h ? '0' : '1'); set(!h); }]; };
export const HideButton = ({ h, flip }) => <button className="icon" aria-label={h ? 'إظهار المبالغ' : 'إخفاء المبالغ'} onClick={flip}>{h ? <EyeOff /> : <Eye />}</button>;

// حركة الرصيد في آخر ستة أشهر، الأقدم يمينًا
export function Trend({ F }) {
  const a = F.series(range(add(now(), -5), now())), [i, setI] = useState(5);
  if (F.log.filter(x => x.d).length < 2 || new Set(a.map(x => x.bal)).size < 2) return null;
  const hi = Math.max(...a.map(x => x.bal)), lo = Math.min(0, ...a.map(x => x.bal)), X = k => 292 - k * 56.8, Y = v => 58 - 48 * (v - lo) / (hi - lo || 1), pts = a.map((x, k) => X(k) + ',' + Y(x.bal));
  return <div className="trend"><p><span>{mn(a[i].m)}</span><b>{rl(a[i].bal)}</b></p><svg viewBox="0 0 300 66" role="img" aria-label={'الرصيد نهاية كل شهر: ' + a.map(x => `${mn(x.m)} ${rt(x.bal)}`).join('، ')}><path className="fill" d={`M${pts.join('L')}L${X(5)},64L${X(0)},64Z`} /><path className="line" d={'M' + pts.join('L')} /><line x1={X(i)} x2={X(i)} y1="4" y2="64" /><circle cx={X(i)} cy={Y(a[i].bal)} r="5" /></svg>
    <div className="hit">{a.map((x, k) => <button key={x.m} aria-label={`${mn(x.m)}: ${rt(x.bal)}`} aria-pressed={i === k} onPointerEnter={() => setI(k)} onFocus={() => setI(k)} onClick={() => setI(k)}>{mn(x.m, false)}</button>)}</div></div>;
}

export function Report({ F, open }) {
  const [y, setY] = useState(now().slice(0, 4)), lo = min(F.cfg.start, F.log.reduce((m, x) => x.d ? min(m, x.d) : m, now())).slice(0, 4), a = F.series(range(y + '-01', y + '-12')), top = Math.max(1, ...a.flatMap(x => [x.in, x.out]));
  const has = a.filter(x => x.in || x.out), [sel, setSel] = useState(null), s = a.find(x => x.m === sel) || has.at(-1), tin = a.reduce((t, x) => t + x.in, 0), tout = a.reduce((t, x) => t + x.out, 0);
  const who = F.M.map(m => ({ m, v: F.paidBy(m.id).filter(p => p.at.slice(0, 4) === y).reduce((t, p) => t + p.amount, 0) })).filter(x => x.v).sort((p, q) => q.v - p.v), big = who[0]?.v, out = F.E.filter(e => e.kind === 'out' && e.date.slice(0, 4) === y).sort((p, q) => q.amount - p.amount).slice(0, 5);
  // ما كان في الصندوق قبل أول السنة، ومعه المبالغ السابقة التي بلا تاريخ. وإذا جُمع مع الصافي أعطى رصيد آخر السنة
  const prev = F.series([y - 1 + '-12'])[0].bal, cur = y === now().slice(0, 4), spent = F.E.filter(e => e.kind === 'out' && e.date.slice(0, 4) === y).reduce((m, e) => { const k = CATS[e.cat] || 'بلا تصنيف'; return m.set(k, (m.get(k) || 0) + e.amount); }, new Map()), kinds = [...spent].sort((p, q) => q[1] - p[1]);
  const text = [`${F.cfg.name}: ملخص سنة ${ar(y)}`, '', 'رصيد سابق: ' + rt(prev), 'الداخل: ' + rt(tin), 'المصروف: ' + rt(tout), 'الصافي: ' + rt(tin - tout), ...(who.length ? ['', 'ما دفعه كل فرد خلال السنة:', ...who.map(x => `• ${x.m.name}: ${rt(x.v)}`)] : []), ...(kinds.length ? ['', 'المصروفات حسب التصنيف:', ...kinds.map(([k, v]) => `• ${k}: ${rt(v)}`)] : []), '', 'الرصيد الآن: ' + rt(F.bal)].join('\n');
  return <div className="report"><p className="print-head">عائلة {FAMILY}<small>{F.cfg.name}</small></p><section className="card"><div className="mon"><button className="icon" aria-label="السنة السابقة" disabled={y <= lo} onClick={() => { setY(String(+y - 1)); setSel(null); }}><ChevronRight /></button><h2>ملخص سنة {ar(y)}</h2><button className="icon" aria-label="السنة التالية" disabled={y >= now().slice(0, 4)} onClick={() => { setY(String(+y + 1)); setSel(null); }}><ChevronLeft /></button></div>
      <dl className="stats three"><div><dt>الداخل</dt><dd>{num(tin)}</dd></div><div><dt>المصروف</dt><dd>{num(tout)}</dd></div><div><dt>الصافي</dt><dd>{num(tin - tout)}</dd></div></dl><dl className="sums"><div><dt>رصيد سابق<small>قبل بداية {ar(y)}</small></dt><dd>{rl(prev)}</dd></div><div><dt>{cur ? 'الرصيد الآن' : 'الرصيد نهاية السنة'}<small>الرصيد السابق مع الصافي</small></dt><dd>{rl(prev + tin - tout)}</dd></div></dl><p className="hint">المبالغ بعملة {SIGN}، حسب تاريخ الدفع.</p></section>
    <section className="card"><div className="head"><h2>الداخل والمصروف</h2><p className="legend"><span><i className="in" />الداخل</span><span><i className="ex" />المصروف</span></p></div>
      {has.length ? <><p className="read"><b>{mn(s.m)}</b><span>دخل {rl(s.in)}</span><span>صُرف {rl(s.out)}</span></p><div className="bars">{a.map(x => <button key={x.m} aria-pressed={s.m === x.m} aria-label={`${mn(x.m)}: دخل ${rt(x.in)}، صُرف ${rt(x.out)}`} onPointerEnter={() => setSel(x.m)} onFocus={() => setSel(x.m)} onClick={() => setSel(x.m)}><span><i className="in" style={{ height: 100 * x.in / top + '%' }} /><i className="ex" style={{ height: 100 * x.out / top + '%' }} /></span><small>{n(+x.m.slice(5))}</small></button>)}</div>
        <details><summary>عرض كجدول</summary><table><thead><tr><th>الشهر</th><th>الداخل</th><th>المصروف</th><th>الرصيد</th></tr></thead><tbody>{has.map(x => <tr key={x.m}><th scope="row">{mn(x.m, false)}</th><td>{num(x.in)}</td><td>{num(x.out)}</td><td>{num(x.bal)}</td></tr>)}</tbody></table></details></> : <p className="hint">لا توجد حركات في هذه السنة.</p>}</section>
    {who.length > 0 && <section className="card"><h2>ما دفعه كل فرد</h2><ul className="ranks">{who.map(({ m, v }) => <li key={m.id}><button onClick={() => open({ s: 'profile', id: m.id })}><Avatar name={m.name} id={m.id} /><span><b>{m.name}<strong>{rl(v)}</strong></b><span className="bar"><i style={{ width: 100 * v / big + '%' }} /></span></span></button></li>)}</ul></section>}
    {kinds.length > 0 && <section className="card"><h2>المصروفات حسب التصنيف</h2><ul className="ranks flat">{kinds.map(([k, v]) => <li key={k}><b>{k}<strong>{rl(v)}</strong></b><span className="bar"><i style={{ width: 100 * v / tout + '%' }} /></span><small>{n(Math.round(100 * v / tout))}٪ من المصروف</small></li>)}</ul></section>}
    {out.length > 0 && <section className="card"><h2>أكبر المصروفات</h2><ul className="list plainlist">{out.map(e => <li key={e.id}><span>{e.title}</span><strong>{rl(e.amount)}</strong></li>)}</ul></section>}
    <div className="two noprint"><a className="btn" target="_blank" rel="noopener" href={'https://wa.me/?text=' + encodeURIComponent(text)}><MessageCircle />واتساب</a><button className="btn ghost" onClick={() => print()}><Printer />طباعة أو PDF</button></div></div>;
}
export const Skeleton = () => <main className="page home" aria-busy="true" aria-label="جارٍ فتح الصندوق"><section className="hero sk"><i style={{ width: '40%' }} /><i className="xl" /><i style={{ width: '100%', height: 64 }} /></section>{[92, 200, 260].map(h => <div key={h} className="card sk"><i style={{ height: h - 60, width: '100%' }} /><i style={{ width: '55%' }} /></div>)}</main>;
