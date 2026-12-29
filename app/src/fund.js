// حسابات الصندوق. كل المبالغ بالبيسة (الريال = 1000 بيسة)
const L = 'ar-OM-u-ca-gregory-nu-arab', p2 = x => String(x).padStart(2, '0');
// كل الأرقام الظاهرة بالأرقام العربية الهندية، والفاصلة العشرية ٫ وفاصلة الآلاف ٬
export const ar = s => String(s ?? '').replace(/[0-9]/g, c => String.fromCharCode(c.charCodeAt() + 1584));
export const n = x => ar(Number(x).toLocaleString('en-US').replace(/,/g, '٬'));
export const num = b => { b = Math.round(+b || 0); const s = ar((Math.abs(b) / 1000).toLocaleString('en-US', { minimumFractionDigits: b % 1000 ? 3 : 0 }).replace(/,/g, '٬').replace('.', '٫')); return b < 0 ? '\u2066−' + s + '\u2069' : s; };
// رمز الريال الرسمي: يسار الرقم دائمًا وبينهما مسافة، حسب دليل البنك المركزي العماني. يرسمه خط صغير داخل التطبيق
export const SIGN = '\u20C4';
export const rl = (b, plus = '') => `\u2066${SIGN}\u00a0${plus}${num(b)}\u2069`;
// الهواتف لا تعرف الرمز خارج التطبيق بعد، فتبقى الكلمة في الرسائل وقارئ الشاشة
export const rt = b => num(b) + ' ريال';
export const plain = b => b ? num(b).replace(/٬/g, '') : '';
export const ym = d => d.getFullYear() + '-' + p2(d.getMonth() + 1);
export const ymd = d => ym(d) + '-' + p2(d.getDate());
export const now = () => ym(new Date());
const md = m => new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, 1);
export const add = (m, k) => { const d = md(m); d.setMonth(d.getMonth() + k); return ym(d); };
export const max = (a, b) => a > b ? a : b, min = (a, b) => a < b ? a : b;
export const mn = (m, y = true) => md(m).toLocaleDateString(L, y ? { month: 'long', year: 'numeric' } : { month: 'long' });
export const dn = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)).toLocaleDateString(L, { day: 'numeric', month: 'long', ...(s.slice(0, 4) !== now().slice(0, 4) && { year: 'numeric' }) });
// منذ متى دخل الفرد آخر مرة، بعدد الأيام لا الساعات
export const days = t => Math.round((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5);
export const ago = t => { const k = days(t); return k < 1 ? 'اليوم' : k === 1 ? 'أمس' : k === 2 ? 'قبل يومين' : k <= 30 ? `قبل ${n(k)} ${k < 11 ? 'أيام' : 'يومًا'}` : dn(ymd(new Date(t))); };
export const clock = t => new Date(t).toLocaleTimeString(L, { hour: 'numeric', minute: '2-digit' });
export const mons = k => k === 1 ? 'شهر واحد' : k === 2 ? 'شهران' : n(k) + (k < 11 ? ' أشهر' : ' شهرًا');
export const range = (a, b) => { const r = []; for (let x = a; x <= b; x = add(x, 1)) r.push(x); return r; };
// يقبل الأرقام العربية واللاتينية، ويعيد البيسات أو null
export const amt = s => {
  const v = String(s ?? '').replace(/[٠-٩]/g, c => c.charCodeAt() - 1632).replace(/[۰-۹]/g, c => c.charCodeAt() - 1776).replace(/٬/g, '').replace(/[٫,،]/g, '.').trim();
  const b = Math.round(+v * 1000);
  return /^(\d+\.?\d*|\.\d+)$/.test(v) && b < 1e10 ? b : null;
};
// تصنيفات المصروفات. الرمز هو المحفوظ، فلا يُغيَّر
export const CATS = { fix: 'صيانة', event: 'مناسبات', help: 'مساعدات', bill: 'فواتير', buy: 'مشتريات', other: 'أخرى' };
const sum = (a, f) => a.reduce((s, x) => s + (+f(x) || 0), 0);
export const key = (m, mo) => m + '_' + mo;

export function build({ cfg, members, payments, entries, claims, access, seen }) {
  const mail = new Map((access || []).map(a => [a.member, a]));
  const M = [...members].sort((a, b) => a.order - b.order).map(m => ({ ...m, email: mail.get(m.id)?.id || '', role: mail.get(m.id)?.role || '', seen: seen?.[m.id] || 0 }));
  const P = new Map(payments.map(p => [key(p.member, p.month), p])), mem = i => M.find(m => m.id === i);
  const due = (m, mo) => mo >= cfg.start && mo >= m.from && (!m.left || mo < m.left);
  const inMonth = mo => M.filter(m => due(m, mo) || P.has(key(m.id, mo)));
  // الأشهر غير المدفوعة قبل الشهر to، ولا تتجاوز الشهر الحالي
  const owed = (m, to) => { const r = []; for (let x = max(cfg.start, m.from); x < to && x <= now(); x = add(x, 1)) if (due(m, x) && !P.has(key(m.id, x))) r.push(x); return r; };
  const paidBy = i => payments.filter(p => p.member === i).sort((a, b) => a.month < b.month ? -1 : 1);
  const before = (cfg.opening || 0) + sum(M, m => m.prev);
  const tin = before + sum(payments, p => p.amount) + sum(entries.filter(e => e.kind === 'in'), e => e.amount);
  const tout = sum(entries.filter(e => e.kind === 'out'), e => e.amount);
  // الأشهر التي ستُسجل عند تأكيد دفعة معلّقة
  const claimMonths = c => { const r = []; let x = c.month; for (let i = 0; r.length < c.count && i < 240; i++, x = add(x, 1)) if (!P.has(key(c.member, x))) r.push(x); return r; };
  const C = claims.filter(c => mem(c.member));
  const waiting = (i, mo) => C.find(c => c.member === i && claimMonths(c).includes(mo));
  const firstDue = m => { let x = max(cfg.start, m.from); for (let i = 0; i < 240 && (P.has(key(m.id, x)) || waiting(m.id, x)); i++) x = add(x, 1); return x; };
  const month = mo => {
    const l = inMonth(mo), paid = l.filter(m => P.has(key(m.id, mo))), un = l.filter(m => !P.has(key(m.id, mo)));
    const got = sum(paid, m => P.get(key(m.id, mo)).amount);
    return { l, paid, un, got, exp: got + un.length * cfg.amount };
  };
  const g = new Map();
  for (const p of [...payments].sort((a, b) => a.month < b.month ? -1 : 1)) {
    const k = p.member + p.at, x = g.get(k);
    if (x) { x.c++; x.v += p.amount; x.s = 'مساهمة ' + mons(x.c); }
    else g.set(k, { id: k, c: 1, t: 'pay', member: p.member, d: p.at, b: mem(p.member)?.name || 'فرد محذوف', s: 'مساهمة ' + mn(p.month), v: p.amount });
  }
  const log = [...g.values(), ...entries.map(e => ({ id: e.id, t: e.kind, entry: e, d: e.date, b: e.title, s: e.kind === 'in' ? 'إيداع إضافي' : CATS[e.cat] ? 'مصروف، ' + CATS[e.cat] : 'مصروف', o: e.note, v: e.kind === 'in' ? e.amount : -e.amount }))]
    .sort((a, b) => a.d < b.d ? 1 : a.d > b.d ? -1 : 0)
    .concat(cfg.opening ? [{ id: 'open', t: 'in', d: '', b: 'مبلغ سابق عام', s: 'قبل بداية الصندوق', v: cfg.opening }] : [],
      M.filter(m => m.prev).map(m => ({ id: 'prev' + m.id, t: 'pay', member: m.id, d: '', b: m.name, s: 'مبلغ سابق', v: m.prev })));
  // حسب تاريخ الدفع: ما دخل وما صُرف في كل شهر والرصيد في نهايته
  const series = l => l.map(m => { const x = log.filter(e => e.d.slice(0, 7) === m); return { m, in: sum(x, e => Math.max(0, e.v)), out: sum(x, e => Math.max(0, -e.v)), bal: sum(log.filter(e => e.d.slice(0, 7) <= m), e => e.v) }; });
  return { knowsSeen: !!seen, series, cfg, M, P, C, E: entries, mem, due, inMonth, owed, paidBy, before, tin, tout, bal: tin - tout, claimMonths, waiting, firstDue, month, log, total: i => sum(paidBy(i), p => p.amount) + (mem(i)?.prev || 0) };
}

export const messages = {
  remind: (F, mo) => { const { l, un, paid } = F.month(mo); return un.length
    ? ['السلام عليكم ورحمة الله', `تذكير بمساهمة ${F.cfg.name} لشهر ${mn(mo)}: ${rt(F.cfg.amount)} من كل شخص.`, '', 'لم يدفع بعد:', ...un.map(m => { const a = F.owed(m, mo).length; return '• ' + m.name + (a ? ` (باقٍ عليه من قبل: ${mons(a)})` : ''); }), '', ...(paid.length ? [`دفع ${n(paid.length)} من ${n(l.length)}.`] : []), 'جزاكم الله خيرًا.'].join('\n')
    : l.length ? `السلام عليكم ورحمة الله\nاكتملت مساهمات ${F.cfg.name} لشهر ${mn(mo)}. جزاكم الله خيرًا.\nرصيد الصندوق الآن: ${rt(F.bal)}` : 'لا يوجد أفراد مطلوب منهم الدفع في هذا الشهر.'; },
  report: (F, mo) => { const { l, un, paid } = F.month(mo), e = F.E.filter(x => x.date.slice(0, 7) === mo);
    return [`${F.cfg.name}: كشف ${mn(mo)}`, '', ...(l.length ? [`دفع ${n(paid.length)} من ${n(l.length)}`] : ['لا مساهمات في هذا الشهر']), ...paid.map(m => '✓ ' + m.name), ...(un.length ? ['', 'لم يدفع بعد:', ...un.map(m => '• ' + m.name)] : []), ...(e.length ? ['', 'مصروفات وإيداعات الشهر:', ...e.map(x => `${x.title}: ${x.kind === 'in' ? '+' : '−'}${rt(x.amount)}`)] : []), '', `رصيد الصندوق الآن: ${rt(F.bal)}`].join('\n'); },
  mremind: (F, _, m) => { const o = F.owed(m, add(now(), 1)); return o.length ? `السلام عليكم ${m.name}\nتذكير بمساهمة ${F.cfg.name}.\nالباقي: ${rt(o.length * F.cfg.amount)} عن ${o.map(x => mn(x)).join('، ')}.\nجزاك الله خيرًا.` : `السلام عليكم ${m.name}\nوصلت مساهماتك في ${F.cfg.name} ولا يوجد شيء باقٍ حتى الآن. جزاك الله خيرًا.`; },
  mstat: (F, _, m) => { const o = F.owed(m, add(now(), 1)); return [`${F.cfg.name}: كشف حساب ${m.name}`, '', ...(m.prev ? ['مبلغ سابق: ' + rt(m.prev)] : []), ...F.paidBy(m.id).map(p => `${mn(p.month)}: ${rt(p.amount)}`), '', 'مجموع ما دفعه: ' + rt(F.total(m.id)), o.length ? `الباقي عليه: ${rt(o.length * F.cfg.amount)} (${o.map(x => mn(x)).join('، ')})` : 'لا يوجد عليه شيء باقٍ حتى الآن.'].join('\n'); },
};
