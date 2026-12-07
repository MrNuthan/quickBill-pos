import { dkey, dlabel, formatINR, formatTime, LOCALES, tr } from '../i18n';
import type {
  Bill,
  BillSlot,
  CartLine,
  CreditCustomerSummary,
  DayRecord,
  DaySummary,
  ExpenseCategory,
  ExpensePaymentMethod,
  Lang,
  PaletteKey,
  PaymentMethod,
  POSPersistedState,
  Product,
  ProductCategory,
  ReportType,
  ReturnItem,
  ReturnRecord,
} from '../types';

export const CATS: ProductCategory[] = [
  'Whisky',
  'Rum',
  'Vodka',
  'Brandy',
  'Beer',
  'Wine',
  'Other',
];

export const PM: PaymentMethod[] = ['Cash', 'UPI', 'Card', 'Credit'];
export const EXP_MODES: ExpensePaymentMethod[] = ['Cash', 'UPI', 'Card'];
export const EXP_CATS: ExpenseCategory[] = [
  'Rent',
  'Electricity / Utility',
  'Staff Salary',
  'Transport / Delivery',
  'Ice / Supplies',
  'Maintenance',
  'Licence / Govt Fee',
  'Miscellaneous',
];

export const RET_REASONS = [
  'Customer returned',
  'Wrong item billed',
  'Bill made by mistake',
  'Damaged bottle',
  'Other',
];

export const BRK_REASONS = [
  'Broken',
  'Spilled / leakage',
  'Expired / damaged',
  'Sample / tasting',
  'Missing / theft',
  'Other',
];

export const DEF_FOOT = 'Thank you! Visit again.';

export const PALETTES: Record<PaletteKey, { label: string; primary: string; gold: string; canvasHeader: string }> = {
  wine: { label: 'Wine & Gold', primary: '#3B1021', gold: '#E6BB5C', canvasHeader: '#3B1021' },
  emerald: { label: 'Emerald & Gold', primary: '#0F5A46', gold: '#E3B95A', canvasHeader: '#0F5A46' },
  charcoal: { label: 'Charcoal & Amber', primary: '#25252B', gold: '#D98A1C', canvasHeader: '#25252B' },
};

export const SEED_PRODUCTS: Product[] = (
  [
    ['Royal Stag', 'Whisky', '750ml', 1080, 0, 24, 860],
    ['Blenders Pride', 'Whisky', '750ml', 1450, 0, 12, 1180],
    ['Signature', 'Whisky', '750ml', 1120, 0, 15, 910],
    ['Old Monk', 'Rum', '750ml', 780, 0, 30, 620],
    ['Bacardi White', 'Rum', '750ml', 900, 0, 14, 730],
    ['Magic Moments', 'Vodka', '750ml', 860, 0, 18, 690],
    ['Smirnoff', 'Vodka', '750ml', 1100, 0, 6, 890],
    ["McDowell's No.1", 'Brandy', '750ml', 720, 0, 20, 575],
    ['Kingfisher Strong', 'Beer', '650ml', 170, 0, 96, 138],
    ['Budweiser Magnum', 'Beer', '650ml', 190, 0, 48, 155],
    ['Sula Red Wine', 'Wine', '750ml', 750, 0, 9, 595],
    ['Soda / Water', 'Other', '1L', 20, 0, 0, 14],
  ] as [string, ProductCategory, string, number, number, number, number][]
).map((a, i) => ({
  id: i + 1,
  name: a[0],
  cat: a[1],
  size: a[2],
  price: a[3],
  gst: a[4],
  stock: a[5],
  cost: a[6],
  code: '890100000' + ('0000' + (i + 1)).slice(-4),
  min: i < 8 ? 6 : i < 10 ? 24 : 5,
}));

export const r2 = (n: number): number => Math.round(n * 100) / 100;

export const ckey = (name: string): string =>
  String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');

export function hashPin(p: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  const s = 'qb|' + p;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

let audioCtx: AudioContext | null = null;
export function beep(): void {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = audioCtx || new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.frequency.value = 880;
    g.gain.value = 0.08;
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + 0.09);
  } catch {
    // ignore audio errors
  }
}

export function productStatus(p: Product): { code: 'out' | 'low' | 'ok'; label: string } {
  if (p.stock <= 0) return { code: 'out', label: 'Out of stock' };
  if (p.stock <= p.min) return { code: 'low', label: 'Low' };
  return { code: 'ok', label: 'In stock' };
}

export function lowLists(products: Product[]): { out: Product[]; low: Product[] } {
  return {
    out: products.filter((p) => p.stock <= 0),
    low: products.filter((p) => p.stock > 0 && p.stock <= p.min),
  };
}

export function calcCart(cart: CartLine[], disc: number): {
  sub: number;
  d: number;
  tax: number;
  total: number;
} {
  let sub = 0;
  let tax = 0;
  for (const l of cart) {
    const a = l.price * l.qty;
    sub += a;
    tax += (a * l.gst) / 100;
  }
  const d = Math.min(Math.max(0, disc || 0), sub);
  const f = sub ? (sub - d) / sub : 0;
  tax *= f;
  return { sub: r2(sub), d: r2(d), tax: r2(tax), total: r2(sub - d + tax) };
}

export function inCarts(slots: BillSlot[], productId: number): number {
  return slots.reduce(
    (acc, slot) => acc + slot.cart.filter((l) => l.id === productId).reduce((b, l) => b + l.qty, 0),
    0
  );
}

export const retAmt = (list: ReturnRecord[]): number => list.reduce((a, r) => a + r.refund, 0);

export function byMethod(bills: Bill[], rets?: ReturnRecord[]): Record<PaymentMethod, number> {
  const t: Record<PaymentMethod, number> = { Cash: 0, UPI: 0, Card: 0, Credit: 0 };
  for (const b of bills) {
    const parts = b.parts && b.parts.length ? b.parts : [{ m: (b.pay as PaymentMethod) || 'Cash', amt: b.total }];
    for (const x of parts) {
      if (x.m in t) {
        t[x.m] = r2((t[x.m] || 0) + x.amt);
      }
    }
  }
  for (const r of rets || []) {
    if (r.mode in t) {
      t[r.mode] = r2((t[r.mode] || 0) - r.refund);
    }
  }
  return t;
}

export function soldQty(b: Bill, id: number): number {
  return b.items.filter((l) => l.id === id).reduce((a, l) => a + l.qty, 0);
}

export function remQty(b: Bill, id: number, returns: ReturnRecord[]): number {
  const returned = returns
    .filter((r) => r.no === b.no)
    .reduce((a, r) => a + r.items.filter((i) => i.id === id).reduce((c, i) => c + i.qty, 0), 0);
  return soldQty(b, id) - returned;
}

export function billLeft(b: Bill, returns: ReturnRecord[]): number {
  return r2(b.total - retAmt(returns.filter((r) => r.no === b.no)));
}

export function billState(b: Bill, returns: ReturnRecord[]): '' | 'returned' | 'cancelled' {
  if (!returns.some((r) => r.no === b.no)) return '';
  return b.items.reduce((a, l) => a + remQty(b, l.id, returns), 0) <= 0 ? 'cancelled' : 'returned';
}

export function refundFor(b: Bill, sel: ReturnItem[], returns: ReturnRecord[]): number {
  const full = b.items.every((l) => {
    const s = sel.find((x) => x.id === l.id);
    return remQty(b, l.id, returns) <= (s ? s.qty : 0);
  });
  const left = billLeft(b, returns);
  if (full) return left;
  const g = sel.reduce((a, x) => a + x.price * x.qty, 0);
  return Math.min(left, r2(b.sub ? (g * b.total) / b.sub : g));
}

export function creditBook(state: Pick<POSPersistedState, 'bills' | 'credits' | 'returns'>): Record<string, CreditCustomerSummary> {
  const m: Record<string, CreditCustomerSummary> = {};
  const getEntry = (name: string) => {
    const k = ckey(name);
    if (!m[k]) {
      m[k] = { k, name: String(name).trim(), billed: 0, paid: 0, bal: 0, last: '', ev: [] };
    }
    return m[k];
  };

  for (const b of state.bills) {
    const c = (b.parts || []).filter((x) => x.m === 'Credit').reduce((a, x) => a + x.amt, 0);
    if (c > 0 && ckey(b.cust)) {
      const e = getEntry(b.cust);
      e.billed = r2(e.billed + c);
      e.ev.push({ ts: b.date, t: `Bill #${b.no}`, dr: c, cr: 0 });
    }
  }

  for (const p of state.credits) {
    const e = getEntry(p.cust);
    if (p.kind === 'old') {
      e.billed = r2(e.billed + p.amt);
      e.ev.push({ ts: p.ts, t: `Old balance${p.note ? ' · ' + p.note : ''}`, dr: p.amt, cr: 0 });
    } else {
      e.paid = r2(e.paid + p.amt);
      e.ev.push({
        ts: p.ts,
        t: `Payment received (${p.mode || 'Cash'})${p.note ? ' · ' + p.note : ''}`,
        dr: 0,
        cr: p.amt,
      });
    }
  }

  for (const r of state.returns) {
    if (r.mode === 'Credit' && ckey(r.cust)) {
      const e = getEntry(r.cust);
      e.paid = r2(e.paid + r.refund);
      e.ev.push({ ts: r.ts, t: `Return on bill #${r.no}`, dr: 0, cr: r.refund });
    }
  }

  for (const e of Object.values(m)) {
    e.bal = r2(e.billed - e.paid);
    e.ev.sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0));
    e.last = e.ev.length ? e.ev[e.ev.length - 1].ts : '';
  }

  return m;
}

export function daySummary(
  d: DayRecord,
  state: Pick<POSPersistedState, 'bills' | 'returns' | 'credits' | 'expenses'>
): DaySummary {
  const bs = state.bills.filter((b) => b.dayId === d.id);
  const rs = state.returns.filter((r) => r.dayId === d.id);
  const cs = state.credits.filter((p) => p.dayId === d.id && p.kind !== 'old');
  const ex = (state.expenses || []).filter((e) => e.dayId === d.id);

  const mm = byMethod(bs, rs);
  const gross = r2(bs.reduce((a, b) => a + b.total, 0));
  const ret = r2(retAmt(rs));
  const credIn = r2(cs.reduce((a, p) => a + p.amt, 0));
  const credCash = r2(cs.filter((p) => p.mode === 'Cash').reduce((a, p) => a + p.amt, 0));
  const expTotal = r2(ex.reduce((a, e) => a + e.amt, 0));
  const expCash = r2(ex.filter((e) => e.mode === 'Cash').reduce((a, e) => a + e.amt, 0));
  const openCash = d.openCash || 0;

  return {
    bills: bs.length,
    gross,
    ret,
    total: r2(gross - ret),
    mm,
    openCash,
    credIn,
    credCash,
    credOther: r2(credIn - credCash),
    expTotal,
    expCash,
    expOther: r2(expTotal - expCash),
    expected: r2(openCash + (mm.Cash || 0) + credCash - expCash),
  };
}

export function shopDisplayName(state: Pick<POSPersistedState, 'shop'>): string {
  return (state.shop?.name || '').trim() || 'QuickBill Wine & Spirits';
}

export async function makeReportCanvas(
  d0: DayRecord,
  state: POSPersistedState,
  lang: Lang,
  pal: PaletteKey
): Promise<HTMLCanvasElement> {
  const m = d0.summary || daySummary(d0, state);
  const rc = state.rateLog.filter((x) => x.ts >= d0.openedAt && (!d0.closedAt || x.ts <= d0.closedAt));
  const W = 760;
  const P = 40;
  const RH = 44;
  const F = '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  const inr = (n: number) => formatINR(n, lang);

  const rows: [string, string, string][] = [
    ['Bills made', String(m.bills), '#6E656B'],
    ['Cash', inr(m.mm.Cash || 0), '#127351'],
    ['UPI', inr(m.mm.UPI || 0), '#3B1021'],
    ['Card', inr(m.mm.Card || 0), '#5B4FCF'],
    ['Credit', inr(m.mm.Credit || 0), '#C6952B'],
  ];
  if (m.ret) rows.push(['Returns / refunds', '−' + inr(m.ret), '#B92B3E']);
  if (m.credIn) rows.push(['Credit received', inr(m.credIn), '#C6952B']);
  if (m.expTotal) rows.push(['Expenses', '−' + inr(m.expTotal), '#B92B3E']);
  if (m.counted != null) {
    rows.push(['Opening cash', inr(m.openCash || 0), '#6E656B']);
    rows.push(['Expected cash', inr(m.expected), '#6E656B']);
    rows.push(['Counted cash', inr(m.counted), '#6E656B']);
    const diff = m.diff || 0;
    rows.push([
      diff < 0 ? 'Cash short' : diff > 0 ? 'Cash extra' : 'Cash matches',
      diff ? inr(Math.abs(diff)) : 'OK',
      diff < 0 ? '#B92B3E' : '#127351',
    ]);
  }

  const H = 160 + rows.length * RH + 104 + 60 + (rc.length ? rc.length * RH : 50) + 64;
  const c = document.createElement('canvas');
  c.width = W * 2;
  c.height = H * 2;
  const ctx = c.getContext('2d')!;
  ctx.scale(2, 2);
  const drawText = (text: string, x: number, y: number) => ctx.fillText(tr(text, lang), x, y);
  const fit = (t: string, w: number) => {
    let s = t;
    while (ctx.measureText(s).width > w && s.length > 3) s = s.slice(0, -2) + '…';
    return s;
  };

  ctx.fillStyle = '#FAF6F1';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(16, 16, W - 32, H - 32);

  ctx.fillStyle = PALETTES[pal].canvasHeader;
  ctx.fillRect(16, 16, W - 32, 122);
  ctx.fillStyle = PALETTES[pal].gold;
  ctx.fillRect(16, 134, W - 32, 4);

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.font = '800 30px ' + F;
  ctx.fillText(fit(shopDisplayName(state), W - 2 * P), P, 64);

  ctx.font = '500 18px ' + F;
  ctx.fillStyle = 'rgba(255,255,255,0.86)';
  ctx.fillText(
    `${tr('Day report', lang)} · ${new Date(d0.openedAt).toLocaleDateString(LOCALES[lang], {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })}`,
    P,
    96
  );
  ctx.fillText(
    `${tr('Day open', lang)}: ${formatTime(d0.openedAt, lang)}  ·  ${tr('Day closed', lang)}: ${
      d0.closedAt ? formatTime(d0.closedAt, lang) : '–'
    }`,
    P,
    120
  );

  let y = 154;
  for (const [label, val, col] of rows) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(P + 6, y + 21, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#25252B';
    ctx.textAlign = 'left';
    ctx.font = '600 20px ' + F;
    drawText(label, P + 24, y + 28);
    ctx.textAlign = 'right';
    ctx.font = '700 20px ' + F;
    ctx.fillText(val, W - P, y + 28);
    ctx.strokeStyle = '#EAE3DC';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(P, y + RH);
    ctx.lineTo(W - P, y + RH);
    ctx.stroke();
    y += RH;
  }

  y += 18;
  ctx.fillStyle = '#E6F6EF';
  ctx.fillRect(P, y, W - 2 * P, 68);
  ctx.fillStyle = '#127351';
  ctx.textAlign = 'left';
  ctx.font = '800 24px ' + F;
  drawText('Total sales', P + 20, y + 43);
  ctx.textAlign = 'right';
  ctx.font = '800 30px ' + F;
  ctx.fillText(inr(m.total), W - P - 20, y + 45);
  y += 68 + 42;

  ctx.fillStyle = '#25252B';
  ctx.textAlign = 'left';
  ctx.font = '800 20px ' + F;
  drawText('Rate Changes', P, y);
  y += 14;
  if (!rc.length) {
    ctx.fillStyle = '#6E656B';
    ctx.font = '500 18px ' + F;
    drawText('No rates were changed.', P, y + 32);
    y += 50;
  } else {
    for (const r of rc) {
      ctx.fillStyle = '#25252B';
      ctx.textAlign = 'left';
      ctx.font = '600 18px ' + F;
      ctx.fillText(fit(`${r.name} ${r.size}`, 380), P, y + 30);
      ctx.textAlign = 'right';
      ctx.font = '700 18px ' + F;
      ctx.fillStyle = '#A8640A';
      ctx.fillText(`${inr(r.from)} → ${inr(r.to)}`, W - P, y + 30);
      ctx.strokeStyle = '#EAE3DC';
      ctx.beginPath();
      ctx.moveTo(P, y + RH);
      ctx.lineTo(W - P, y + RH);
      ctx.stroke();
      y += RH;
    }
  }

  ctx.fillStyle = '#8A8187';
  ctx.textAlign = 'center';
  ctx.font = '500 14px ' + F;
  ctx.fillText(`QuickBill POS · ${new Date().toLocaleString(LOCALES[lang])}`, W / 2, H - 30);
  return c;
}

export interface ReportColumn {
  label: string;
  type: 't' | 'n' | 'm' | 'p' | 'g' | 'd';
}

export interface ReportResult {
  id: string;
  title: string;
  rng: string;
  cols: ReportColumn[];
  rows: (string | number)[][];
  foot: (string | number)[] | null;
  stats: [string, string][];
  chart?: { label: string; value: number }[];
}

export function buildReportData(
  type: ReportType,
  from: string,
  to: string,
  state: POSPersistedState,
  lang: Lang
): ReportResult {
  const inR = (iso: string) => {
    const k = dkey(iso);
    return k >= from && k <= to;
  };
  const inr = (n: number) => formatINR(n, lang);
  const bs = state.bills.filter((x) => inR(x.date));
  const sum = <T,>(l: T[], f: (x: T) => number) => l.reduce((s, x) => s + f(x), 0);
  const qty = (x: Bill) => sum(x.items, (l) => l.qty);
  const rng =
    from === '2000-01-01'
      ? tr('All time', lang)
      : dlabel(from, lang) + (from === to ? '' : ' – ' + dlabel(to, lang));

  if (type === 'daily') {
    const g: Record<string, Bill[]> = {};
    const rg: Record<string, ReturnRecord[]> = {};
    for (const x of bs) (g[dkey(x.date)] = g[dkey(x.date)] || []).push(x);
    for (const r of state.returns.filter((r) => inR(r.ts))) {
      (rg[dkey(r.ts)] = rg[dkey(r.ts)] || []).push(r);
      g[dkey(r.ts)] = g[dkey(r.ts)] || [];
    }
    const keys = Object.keys(g).sort();
    const rows = keys.map((k) => {
      const l = g[k];
      const rr = rg[k] || [];
      const m = byMethod(l, rr);
      const rb = sum(rr, (r) => r.items.reduce((a, i) => a + i.qty, 0));
      return [
        dlabel(k, lang),
        l.length,
        sum(l, qty) - rb,
        r2(m.Cash),
        r2(m.UPI),
        r2(m.Card),
        r2(m.Credit),
        r2(sum(l, (x) => x.d || 0)),
        r2(retAmt(rr)),
        r2(sum(l, (x) => x.total) - retAmt(rr)),
      ];
    });
    const f: (string | number)[] = [
      'Total',
      ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => {
        const v = sum(rows, (r) => Number(r[i]) || 0);
        return i >= 3 ? r2(v) : v;
      }),
    ];
    return {
      id: 'daily-sales',
      title: 'Daily Sales Report',
      rng,
      cols: [
        { label: 'Date', type: 't' },
        { label: 'Bills', type: 'n' },
        { label: 'Bottles', type: 'n' },
        { label: 'Cash', type: 'm' },
        { label: 'UPI', type: 'm' },
        { label: 'Card', type: 'm' },
        { label: 'Credit', type: 'm' },
        { label: 'Discount', type: 'm' },
        { label: 'Returns', type: 'm' },
        { label: 'Total', type: 'm' },
      ],
      rows,
      foot: rows.length ? f : null,
      stats: [
        ['Total sales', inr(Number(f[9]) || 0)],
        ['Bills', String(f[1] || 0)],
        ['Bottles sold', String(f[2] || 0)],
        ['Average bill', inr(Number(f[1]) ? Number(f[9]) / Number(f[1]) : 0)],
      ],
      chart: rows.slice(-10).map((r) => ({ label: String(r[0]).split(',')[0], value: Number(r[9]) || 0 })),
    };
  }

  if (type === 'items') {
    const m: Record<number, { n: string; q: number; a: number }> = {};
    for (const x of bs) {
      for (const l of x.items) {
        const r = (m[l.id] = m[l.id] || { n: l.name, q: 0, a: 0 });
        r.q += l.qty;
        r.a += l.price * l.qty;
      }
    }
    for (const rt of state.returns.filter((r) => inR(r.ts))) {
      for (const i of rt.items) {
        const r = m[i.id];
        if (r) {
          r.q -= i.qty;
          r.a -= i.price * i.qty;
        }
      }
    }
    const L = Object.entries(m)
      .filter((e) => e[1].q > 0)
      .sort((x, y) => y[1].q - x[1].q);
    const tq = sum(L, (e) => e[1].q);
    const ta = sum(L, (e) => e[1].a);
    const rows = L.map(([id, r], i) => {
      const p = state.products.find((z) => z.id === Number(id));
      return [i + 1, r.n, p ? p.cat : '-', r.q, r2(r.a), ta ? (r.a / ta) * 100 : 0, p ? p.stock : '-'];
    });
    return {
      id: 'item-wise-sales',
      title: 'Item-wise Sales Report',
      rng,
      cols: [
        { label: '#', type: 'n' },
        { label: 'Item', type: 't' },
        { label: 'Category', type: 't' },
        { label: 'Qty sold', type: 'n' },
        { label: 'Amount', type: 'm' },
        { label: 'Share', type: 'p' },
        { label: 'In stock', type: 'n' },
      ],
      rows,
      foot: rows.length ? ['', 'Total', '', tq, r2(ta), 100, ''] : null,
      stats: [
        ['Items sold', String(L.length)],
        ['Bottles sold', String(tq)],
        ['Sales amount', inr(ta)],
        ['Top seller', L[0] ? L[0][1].n : '-'],
      ],
      chart: L.slice(0, 8).map(([, r]) => ({ label: r.n.split(' ').slice(0, 2).join(' '), value: r2(r.a) })),
    };
  }

  if (type === 'profit') {
    const m: Record<number, { n: string; q: number; s: number; c: number; nc: number }> = {};
    const cp = (l: { id: number; cost?: number }) => {
      const p = state.products.find((z) => z.id === l.id);
      return l.cost && l.cost > 0 ? l.cost : (p && p.cost) || 0;
    };
    for (const x of bs) {
      const f = x.sub ? (x.sub - (x.d || 0)) / x.sub : 1;
      for (const l of x.items) {
        const r = (m[l.id] = m[l.id] || { n: l.name, q: 0, s: 0, c: 0, nc: 0 });
        const c = cp(l);
        r.q += l.qty;
        r.s += l.price * l.qty * f;
        r.c += c * l.qty;
        if (!c) r.nc = 1;
      }
    }
    for (const rt of state.returns.filter((r) => inR(r.ts))) {
      const b = state.bills.find((z) => z.no === rt.no);
      const f = b && b.sub ? (b.sub - (b.d || 0)) / b.sub : 1;
      for (const i of rt.items) {
        const r = m[i.id];
        if (!r) continue;
        r.q -= i.qty;
        r.s -= i.price * i.qty * f;
        if (rt.restock) r.c -= cp(i) * i.qty;
      }
    }
    let noCost = 0;
    const rows = Object.values(m)
      .filter((r) => r.q > 0 || r.s > 0.005)
      .sort((a, b) => b.s - b.c - (a.s - a.c))
      .map((r, i) => {
        noCost += r.nc;
        return [i + 1, r.n, r.q, r2(r.s), r2(r.c), r2(r.s - r.c), r.s ? ((r.s - r.c) / r.s) * 100 : 0];
      });
    const ts = sum(rows, (r) => Number(r[3]));
    const tc = sum(rows, (r) => Number(r[4]));
    const brk = sum(state.breakage.filter((x) => inR(x.ts)), (x) => x.qty * (x.cost || 0));
    const ex = sum((state.expenses || []).filter((x) => inR(x.ts)), (x) => x.amt);
    const stats: [string, string][] = [
      ['Net sales', inr(ts)],
      ['Cost of goods', inr(tc)],
      ['Gross profit', inr(ts - tc)],
      ['Expenses & breakage', inr(ex + brk)],
      ['Net profit', inr(ts - tc - brk - ex)],
    ];
    if (noCost) stats.push(['Items without cost price', String(noCost)]);
    return {
      id: 'profit',
      title: 'Profit Report',
      rng,
      cols: [
        { label: '#', type: 'n' },
        { label: 'Item', type: 't' },
        { label: 'Qty sold', type: 'n' },
        { label: 'Sales (ex tax)', type: 'm' },
        { label: 'Cost', type: 'm' },
        { label: 'Profit', type: 'g' },
        { label: 'Margin', type: 'p' },
      ],
      rows,
      foot: rows.length
        ? ['', 'Total', sum(rows, (r) => Number(r[2])), r2(ts), r2(tc), r2(ts - tc), ts ? ((ts - tc) / ts) * 100 : 0]
        : null,
      stats,
    };
  }

  if (type === 'stock') {
    const rows = state.products
      .slice()
      .sort((a, b) => a.cat.localeCompare(b.cat) || a.name.localeCompare(b.name))
      .map((p) => [
        p.name,
        p.cat,
        p.size || '',
        p.stock,
        r2(p.cost || 0),
        r2(p.price),
        r2(p.stock * (p.cost || 0)),
        r2(p.stock * p.price),
        productStatus(p).label,
      ]);
    const tq = sum(rows, (r) => Number(r[3]));
    const vc = sum(rows, (r) => Number(r[6]));
    const vr = sum(rows, (r) => Number(r[7]));
    const byCat: Record<string, number> = {};
    for (const p of state.products) {
      byCat[p.cat] = (byCat[p.cat] || 0) + p.stock * p.price;
    }
    return {
      id: 'stock-sheet',
      title: 'Inventory Report',
      rng: new Date().toLocaleDateString(LOCALES[lang], { dateStyle: 'medium' }),
      cols: [
        { label: 'Brand', type: 't' },
        { label: 'Category', type: 't' },
        { label: 'Size', type: 't' },
        { label: 'Stock', type: 'n' },
        { label: 'Cost', type: 'm' },
        { label: 'Price', type: 'm' },
        { label: 'Value at cost', type: 'm' },
        { label: 'Value at retail', type: 'm' },
        { label: 'Status', type: 't' },
      ],
      rows,
      foot: rows.length ? ['Total', '', '', tq, '', '', r2(vc), r2(vr), ''] : null,
      stats: [
        ['Brands', String(rows.length)],
        ['Bottles in stock', String(tq)],
        ['Stock value (cost)', inr(vc)],
        ['Stock value (retail)', inr(vr)],
      ],
      chart: Object.entries(byCat)
        .filter(([, v]) => v > 0)
        .map(([label, value]) => ({ label, value: r2(value) })),
    };
  }

  if (type === 'purchases') {
    const L = state.purchases.filter((x) => inR(x.date));
    const rows = L.map((p) => [
      `#${p.no}`,
      new Date(p.date).toLocaleDateString(LOCALES[lang], { dateStyle: 'medium' }),
      p.sup,
      p.inv || '-',
      p.items.length,
      p.qty,
      r2(p.total),
    ]);
    const tq = sum(L, (p) => p.qty);
    const ta = sum(L, (p) => p.total);
    return {
      id: 'purchases',
      title: 'Purchase Report',
      rng,
      cols: [
        { label: 'No.', type: 't' },
        { label: 'Date', type: 't' },
        { label: 'Supplier', type: 't' },
        { label: 'Invoice', type: 't' },
        { label: 'Items', type: 'n' },
        { label: 'Bottles', type: 'n' },
        { label: 'Amount', type: 'm' },
      ],
      rows,
      foot: rows.length ? ['Total', '', '', '', sum(L, (p) => p.items.length), tq, r2(ta)] : null,
      stats: [
        ['Purchases', String(L.length)],
        ['Bottles received', String(tq)],
        ['Total purchase amount', inr(ta)],
      ],
    };
  }

  if (type === 'credit') {
    const book = Object.values(creditBook(state)).sort((a, b) => b.bal - a.bal);
    const rows = book.map((c) => [
      c.name,
      r2(c.billed),
      r2(c.paid),
      r2(c.bal),
      c.last ? new Date(c.last).toLocaleDateString(LOCALES[lang], { dateStyle: 'medium' }) : '-',
    ]);
    const tb = sum(book, (c) => c.billed);
    const tp = sum(book, (c) => c.paid);
    const tbal = sum(book, (c) => Math.max(0, c.bal));
    return {
      id: 'credit-report',
      title: 'Credit Ledger Report',
      rng: tr('All time', lang),
      cols: [
        { label: 'Customer', type: 't' },
        { label: 'Billed', type: 'm' },
        { label: 'Received', type: 'm' },
        { label: 'Balance due', type: 'm' },
        { label: 'Last activity', type: 't' },
      ],
      rows,
      foot: rows.length ? ['Total', r2(tb), r2(tp), r2(tbal), ''] : null,
      stats: [
        ['Total credit due', inr(tbal)],
        ['Customers owing', String(book.filter((c) => c.bal > 0.005).length)],
        ['Total billed', inr(tb)],
        ['Total collected', inr(tp)],
      ],
    };
  }

  if (type === 'expenses') {
    const L = (state.expenses || []).filter((x) => inR(x.ts));
    const rows = L.map((e) => [
      new Date(e.ts).toLocaleString(LOCALES[lang], { dateStyle: 'medium', timeStyle: 'short' }),
      e.cat,
      e.mode,
      e.note || '-',
      r2(e.amt),
    ]);
    const tot = sum(L, (e) => e.amt);
    const cashExp = sum(L.filter((e) => e.mode === 'Cash'), (e) => e.amt);
    const byCat: Record<string, number> = {};
    for (const e of L) byCat[e.cat] = (byCat[e.cat] || 0) + e.amt;
    return {
      id: 'expenses',
      title: 'Expense Report',
      rng,
      cols: [
        { label: 'Date & time', type: 't' },
        { label: 'Category', type: 't' },
        { label: 'Paid by', type: 't' },
        { label: 'Notes', type: 't' },
        { label: 'Amount', type: 'm' },
      ],
      rows,
      foot: rows.length ? ['Total', '', '', `${L.length} entries`, r2(tot)] : null,
      stats: [
        ['Total expenses', inr(tot)],
        ['Cash expenses', inr(cashExp)],
        ['Digital (UPI/Card)', inr(tot - cashExp)],
        ['Entries', String(L.length)],
      ],
      chart: Object.entries(byCat).map(([label, value]) => ({ label: label.split(' ')[0], value: r2(value) })),
    };
  }

  if (type === 'returns') {
    const L = state.returns.filter((x) => inR(x.ts));
    const rows = L.map((r) => [
      new Date(r.ts).toLocaleString(LOCALES[lang], { dateStyle: 'medium', timeStyle: 'short' }),
      `#${r.no}`,
      r.cust,
      r.items.map((i) => `${i.name} × ${i.qty}`).join(', '),
      r.reason,
      r.mode,
      r2(r.refund),
    ]);
    const tot = sum(L, (r) => r.refund);
    const tq = sum(L, (r) => r.items.reduce((a, i) => a + i.qty, 0));
    return {
      id: 'returns-refunds',
      title: 'Returns & Refunds Report',
      rng,
      cols: [
        { label: 'Date & time', type: 't' },
        { label: 'Bill', type: 't' },
        { label: 'Customer', type: 't' },
        { label: 'Items', type: 't' },
        { label: 'Reason', type: 't' },
        { label: 'Refund mode', type: 't' },
        { label: 'Refund amount', type: 'm' },
      ],
      rows,
      foot: rows.length ? ['Total', '', '', `${tq} bottles`, '', '', r2(tot)] : null,
      stats: [
        ['Returns count', String(L.length)],
        ['Bottles returned', String(tq)],
        ['Total refunded', inr(tot)],
      ],
    };
  }

  if (type === 'brk') {
    const L = state.breakage.filter((x) => inR(x.ts));
    const rows = L.map((x) => [
      new Date(x.ts).toLocaleString(LOCALES[lang], { dateStyle: 'medium', timeStyle: 'short' }),
      x.name + (x.size ? ' ' + x.size : ''),
      x.qty,
      x.reason + (x.note ? ' · ' + x.note : ''),
      r2(x.qty * (x.cost || 0)),
    ]);
    const tq = sum(L, (x) => x.qty);
    const tl = sum(L, (x) => x.qty * (x.cost || 0));
    return {
      id: 'breakage',
      title: 'Breakage Report',
      rng,
      cols: [
        { label: 'Date & time', type: 't' },
        { label: 'Brand', type: 't' },
        { label: 'Bottles', type: 'n' },
        { label: 'Reason', type: 't' },
        { label: 'Loss at cost', type: 'm' },
      ],
      rows,
      foot: rows.length ? ['Total', '', tq, '', r2(tl)] : null,
      stats: [
        ['Records', String(L.length)],
        ['Bottles', String(tq)],
        ['Loss at cost', inr(tl)],
      ],
    };
  }

  if (type === 'drawer') {
    const L = state.days.filter((d) => inR(d.openedAt)).slice().reverse();
    const rows = L.map((d) => {
      const s = d.closedAt && d.summary ? d.summary : daySummary(d, state);
      const closed = Boolean(d.closedAt && s.counted != null);
      return [
        dlabel(dkey(d.openedAt), lang),
        r2(s.openCash),
        r2(s.mm.Cash || 0),
        r2(s.credCash || 0),
        r2(s.expCash || 0),
        r2(s.expected),
        closed ? r2(s.counted!) : '',
        closed ? r2(s.diff || 0) : '',
      ];
    });
    const df = sum(rows, (r) => (r[7] === '' ? 0 : Number(r[7]) || 0));
    return {
      id: 'cash-drawer',
      title: 'Cash Drawer & Day Closing Report',
      rng,
      cols: [
        { label: 'Date', type: 't' },
        { label: 'Opening', type: 'm' },
        { label: 'Cash sales', type: 'm' },
        { label: 'Credit cash', type: 'm' },
        { label: 'Cash exp.', type: 'm' },
        { label: 'Expected', type: 'm' },
        { label: 'Counted', type: 'm' },
        { label: 'Difference', type: 'g' },
      ],
      rows,
      foot: null,
      stats: [
        ['Days', String(rows.length)],
        ['Total difference', (df < 0 ? '−' : df > 0 ? '+' : '') + inr(Math.abs(df))],
        ['Days short', String(rows.filter((r) => r[7] !== '' && Number(r[7]) < 0).length)],
      ],
    };
  }

  const L = state.rateLog.filter((x) => inR(x.ts)).slice().reverse();
  const up = L.filter((x) => x.to > x.from).length;
  const rows = L.map((x) => [
    new Date(x.ts).toLocaleString(LOCALES[lang], { dateStyle: 'medium', timeStyle: 'short' }),
    x.name,
    x.size || '',
    r2(x.from),
    r2(x.to),
    r2(x.to - x.from),
  ]);
  return {
    id: 'rate-change-sheet',
    title: 'Rate Change Sheet',
    rng,
    cols: [
      { label: 'Date & time', type: 't' },
      { label: 'Brand', type: 't' },
      { label: 'Size', type: 't' },
      { label: 'Old rate', type: 'm' },
      { label: 'New rate', type: 'm' },
      { label: 'Change', type: 'd' },
    ],
    rows,
    foot: rows.length ? [`Total changes: ${rows.length}`, '', '', '', '', ''] : null,
    stats: [
      ['Rate changes', String(L.length)],
      ['Increased', String(up)],
      ['Decreased', String(L.length - up)],
    ],
  };
}

export function exportReportCSV(rep: ReportResult, shopName: string, from: string, to: string, lang: Lang): void {
  const q = (v: string | number) => '"' + String(v).replace(/"/g, '""') + '"';
  const lines: (string | number)[][] = [
    [`${tr(rep.title, lang)} - ${shopName}`],
    [rep.rng],
    [],
    rep.cols.map((c) => tr(c.label, lang)),
    ...rep.rows.map((r) => r.map((v, i) => (rep.cols[i].type === 'p' ? Number(v).toFixed(1) : v))),
    ...(rep.foot ? [rep.foot] : []),
  ];
  const csv = '\ufeff' + lines.map((r) => r.map(q).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `quickbill-${rep.id}-${from}_to_${to}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
