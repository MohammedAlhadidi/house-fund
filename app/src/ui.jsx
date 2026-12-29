import { useEffect, useRef, useState } from 'react';
import { X, Check, ChevronRight, ChevronLeft } from 'lucide-react';
import { SIGN, add, ar, n, mn, now } from './fund.js';

export function Sheet({ title, onClose, children, wide }) {
  const r = useRef();
  useEffect(() => { const d = r.current; if (!d.open) d.showModal(); }, []);
  // سحب المقبض إلى الأسفل يغلق النافذة
  const y = useRef(null), mv = v => { r.current.style.translate = v ? `0 ${v}px` : ''; };
  const drag = { onPointerDown: e => { y.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }, onPointerMove: e => y.current !== null && mv(Math.max(0, e.clientY - y.current)), onPointerUp: e => { const d = e.clientY - y.current; y.current = null; mv(0); if (d > 90) r.current.close(); }, onPointerCancel: () => { y.current = null; mv(0); } };
  return <dialog ref={r} className={wide ? 'sheet wide' : 'sheet'} aria-label={title} onClose={onClose} onClick={e => { if (e.target === r.current) r.current.close(); }}>
    <div className="sheet-in"><i className="grab" {...drag} /><header><h2>{title}</h2><button className="icon" aria-label="إغلاق" onClick={() => r.current.close()}><X /></button></header>{children}</div></dialog>;
}
export function Toast({ t, clear }) {
  const r = useRef();
  useEffect(() => { const e = r.current; try { e.hidePopover(); } catch {} if (!t) return; e.showPopover?.(); const k = setTimeout(clear, t.undo ? 7000 : 3600); return () => clearTimeout(k); }, [t]);
  return <div ref={r} popover="manual" className="toast" role="status">{t && <><span>{t.text}</span>{t.undo && <button onClick={() => { clear(); t.undo(); }}>تراجع</button>}</>}</div>;
}
export const Avatar = ({ name, big, state, id }) => <span className={'av' + (id && !state ? ' c' + [...id].reduce((s, c) => s + c.charCodeAt(), 0) % 6 : '') + (big ? ' big' : '') + (state ? ' ' + state : '')} aria-hidden="true">{[...name][0]}{state === 'ok' && <i><Check /></i>}</span>;
export const Empty = ({ icon: I, title, children, action, label }) => <div className="empty"><I /><b>{title}</b><p>{children}</p>{action && <button className="btn" onClick={action}>{label}</button>}</div>;
export const Seg = ({ value, set, items, label }) => <div className="seg" role="group" aria-label={label}>{items.map(([k, t, c]) => <button key={k} aria-pressed={value === k} onClick={() => set(k)}>{t}{c > 0 && <small>{n(c)}</small>}</button>)}</div>;
export const Bar = ({ v, of }) => <div className="bar"><i style={{ width: (of ? Math.min(100, 100 * v / of) : 0) + '%' }} /></div>;
export const MonthNav = ({ mo, set, from }) => <div className="mon"><button className="icon" aria-label="الشهر السابق" disabled={mo <= from} onClick={() => set(add(mo, -1))}><ChevronRight /></button><h2>{mn(mo)}</h2><button className="icon" aria-label="الشهر التالي" disabled={mo >= add(now(), 12)} onClick={() => set(add(mo, 1))}><ChevronLeft /></button></div>;
export const Field = ({ label, hint, ...p }) => <label className="field"><span>{label}{hint && <small>{hint}</small>}</span>{p.children || <input {...p} />}</label>;
export const Stepper = ({ v, set, max, text }) => <div className="stepper"><button type="button" aria-label="زيادة" disabled={v >= max} onClick={() => set(v + 1)}>+</button><output>{text}</output><button type="button" aria-label="إنقاص" disabled={v <= 1} onClick={() => set(v - 1)}>−</button></div>;
// ما يُكتب في خانة المبلغ يتحول إلى أرقام عربية هندية أثناء الكتابة
export const arabic = e => { const i = e.target, v = ar(i.value).replace(/[.,،]/g, '٫'), at = i.selectionStart; if (v !== i.value) { i.value = v; i.setSelectionRange(at, at); } };
export const Money = ({ label, hint, ...p }) => <Field label={label} hint={hint}><span className="money" dir="ltr"><i aria-hidden="true">{SIGN}</i><input inputMode="decimal" autoComplete="off" onInput={arabic} {...p} /></span></Field>;
export const Months = ({ list, ...p }) => <Field label={p.label} hint={p.hint}><select name={p.name} defaultValue={p.defaultValue} onChange={p.onChange}>{list.map(m => <option key={m} value={m}>{mn(m)}</option>)}</select></Field>;
// نموذج يمنع الإرسال المكرر ويعرض الخطأ في مكانه
export function Form({ onSave, label, children, danger }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('');
  return <form className="form" onSubmit={async e => { e.preventDefault(); if (busy) return; setErr(''); setBusy(true); try { const x = await onSave(new FormData(e.target), e.target); if (typeof x === 'string') setErr(x); } catch (x) { console.error(x); setErr(x?.code === 'permission-denied' ? 'ليست لديك صلاحية لهذا التعديل.' : 'لم يتم الحفظ. تحقق من الاتصال وحاول مرة أخرى.'); } setBusy(false); }}>
    {children}{err && <p className="err" role="alert">{err}</p>}<button className="btn" disabled={busy}>{busy ? 'جارٍ الحفظ…' : label}</button>{danger}</form>;
}
