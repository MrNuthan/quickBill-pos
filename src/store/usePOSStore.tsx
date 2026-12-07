import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { dkey, tr } from '../i18n';
import type {
  ActiveModal,
  Bill,
  BillPaymentPart,
  DayRecord,
  ExpenseCategory,
  ExpensePaymentMethod,
  Lang,
  NavTab,
  PaletteKey,
  POSPersistedState,
  Product,
  PurchaseDraftItem,
  ReturnItem,
  ShopProfile,
  ThemeMode,
} from '../types';
import {
  beep,
  calcCart,
  daySummary,
  DEF_FOOT,
  hashPin,
  inCarts,
  r2,
  refundFor,
  SEED_PRODUCTS,
  shopDisplayName,
} from '../utils/pos';

const STORE_KEY = 'quickbill_data_v4';
const VALID_TABS: NavTab[] = ['overview', 'home', 'bill', 'stock', 'buy', 'credit', 'sales', 'exp', 'rep'];

function defaultState(): POSPersistedState {
  return {
    version: 4,
    shop: { name: '', addr: '', phone: '', lic: '', tax: '', foot: DEF_FOOT },
    pin: '',
    lastBackup: '',
    autoBackup: true,
    owner: '',
    rateLog: [],
    days: [],
    nextDay: 1,
    products: [],
    bills: [],
    nextBill: 1001,
    purchases: [],
    nextPur: 1,
    returns: [],
    nextRet: 1,
    credits: [],
    nextCr: 1,
    breakage: [],
    nextBrk: 1,
    expenses: [],
    nextExp: 1,
    slots: [{ id: 1, cart: [], disc: 0, cust: '' }],
    cur: 0,
    slotN: 1,
    tab: 'overview',
  };
}

function hydrateState(raw: unknown): POSPersistedState {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const d = raw as Partial<POSPersistedState>;
  if (!Array.isArray(d.products)) return base;

  const slots =
    Array.isArray(d.slots) && d.slots.length
      ? d.slots.map((x) => ({
          id: Number(x.id) || 1,
          cart: Array.isArray(x.cart) ? x.cart : [],
          disc: Math.max(0, Number(x.disc) || 0),
          cust: String(x.cust || ''),
        }))
      : [{ id: 1, cart: [], disc: 0, cust: '' }];

  const cur = Math.min(Math.max(0, Number(d.cur) || 0), slots.length - 1);
  const slotN = Math.max(Number(d.slotN) || 1, ...slots.map((x) => x.id));

  return {
    ...base,
    version: 4,
    products: d.products,
    bills: Array.isArray(d.bills) ? d.bills : [],
    nextBill: Number(d.nextBill) || 1001,
    purchases: Array.isArray(d.purchases) ? d.purchases : [],
    nextPur: Number(d.nextPur) || 1,
    days: Array.isArray(d.days) ? d.days : [],
    nextDay: Number(d.nextDay) || 1,
    owner: typeof d.owner === 'string' ? d.owner : '',
    shop: Object.assign({ name: '', addr: '', phone: '', lic: '', tax: '', foot: DEF_FOOT }, d.shop && typeof d.shop === 'object' ? d.shop : {}),
    pin: typeof d.pin === 'string' ? d.pin : '',
    lastBackup: typeof d.lastBackup === 'string' ? d.lastBackup : '',
    autoBackup: d.autoBackup !== false,
    rateLog: Array.isArray(d.rateLog) ? d.rateLog : [],
    returns: Array.isArray(d.returns) ? d.returns : [],
    nextRet: Number(d.nextRet) || 1,
    credits: Array.isArray(d.credits) ? d.credits : [],
    nextCr: Number(d.nextCr) || 1,
    breakage: Array.isArray(d.breakage) ? d.breakage : [],
    nextBrk: Number(d.nextBrk) || 1,
    expenses: Array.isArray(d.expenses) ? d.expenses : [],
    nextExp: Number(d.nextExp) || 1,
    slots,
    cur,
    slotN,
    tab: VALID_TABS.includes(d.tab as NavTab) ? (d.tab as NavTab) : 'overview',
  };
}

function loadInitialState(): POSPersistedState {
  try {
    let raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (!raw) raw = JSON.parse(localStorage.getItem('qb3') || localStorage.getItem('qb2') || 'null');
    const st = hydrateState(raw);
    // Always land on Overview on fresh page load (Prompt §1 & §3: dedicated landing/overview page as main entry point)
    st.tab = 'overview';
    // Auto-open business day if none is open, carrying over last closing cash (exact legacy behavior)
    const isOpen = Boolean(st.days[0] && !st.days[0].closedAt);
    if (!isOpen) {
      const prev = st.days.find((x) => x.closedAt && x.closeCash != null);
      st.days = [
        {
          id: st.nextDay,
          openedAt: new Date().toISOString(),
          closedAt: null,
          openCash: prev ? prev.closeCash || 0 : 0,
        },
        ...st.days,
      ];
      st.nextDay += 1;
    }
    return st;
  } catch {
    const st = defaultState();
    st.days = [
      {
        id: 1,
        openedAt: new Date().toISOString(),
        closedAt: null,
        openCash: 0,
      },
    ];
    st.nextDay = 2;
    return st;
  }
}

function persistNow(state: POSPersistedState): boolean {
  try {
    const payload = JSON.stringify({ ...state, version: 4, savedAt: new Date().toISOString() });
    localStorage.setItem(STORE_KEY, payload);
    localStorage.setItem('qb3', payload);
    return true;
  } catch {
    return false;
  }
}

interface PurchaseDraftState {
  items: PurchaseDraftItem[];
  sup: string;
  inv: string;
  date: string;
}

interface POSContextValue {
  state: POSPersistedState;
  lang: Lang;
  theme: ThemeMode;
  pal: PaletteKey;
  modal: ActiveModal;
  toastMsg: string | null;
  dayOpen: boolean;
  currentSlot: POSPersistedState['slots'][number];
  stockFilterPreset: 'all' | 'low' | 'out';
  purchaseDraft: PurchaseDraftState;
  setPurchaseDraft: React.Dispatch<React.SetStateAction<PurchaseDraftState>>;
  t: (s: string) => string;
  setLang: (l: Lang) => void;
  setTheme: (th: ThemeMode) => void;
  toggleTheme: () => void;
  setPal: (p: PaletteKey) => void;
  setTab: (tab: NavTab) => void;
  setStockFilterPreset: (f: 'all' | 'low' | 'out') => void;
  openStockFiltered: (f: 'all' | 'low' | 'out') => void;
  setModal: (m: ActiveModal) => void;
  closeModal: () => void;
  notify: (msg: string) => void;
  requirePin: (title: string, onSuccess: () => void) => void;
  // Billing actions
  addToCart: (productId: number, withBeep?: boolean) => boolean;
  scanBarcodeToCart: (code: string) => void;
  changeCartQty: (productId: number, delta: number) => void;
  setCartQty: (productId: number, qty: number) => void;
  setSlotCust: (cust: string) => void;
  setSlotDisc: (disc: number) => void;
  newSlot: () => void;
  switchSlot: (index: number) => void;
  dropSlot: () => void;
  completeBill: (payLabel: string, parts: BillPaymentPart[]) => Bill | null;
  // Product & Stock actions
  saveProduct: (id: number | undefined, data: Omit<Product, 'id'>, onCreated?: (newId: number) => void) => boolean;
  deleteProduct: (id: number) => void;
  restockProduct: (id: number, qty: number) => void;
  recordBreakage: (productId: number, qty: number, reason: string, note: string) => boolean;
  // Purchase actions
  savePurchase: () => boolean;
  // Credit actions
  receiveCreditPayment: (customerName: string, amt: number, mode: ExpensePaymentMethod, note: string) => boolean;
  addOldBalance: (customerName: string, amt: number, note: string) => boolean;
  // Returns actions
  confirmReturn: (billNo: number, sel: ReturnItem[], mode: 'Cash' | 'Credit', restock: boolean, reason: string) => boolean;
  // Expense actions
  addExpense: (amt: number, cat: ExpenseCategory, mode: ExpensePaymentMethod, note: string, ts?: string) => boolean;
  deleteExpense: (id: number) => void;
  // Day actions
  openDay: (cash: number, quiet?: boolean) => void;
  updateOpeningCash: (cash: number) => void;
  closeDay: (countedCash: number) => DayRecord | null;
  // Settings & Data actions
  updateSettings: (shop: ShopProfile, owner: string, autoBackup: boolean, newPin?: string) => void;
  updateOwnerPhone: (phone: string) => void;
  exportBackup: () => void;
  importBackupFile: (file: File) => void;
  loadSampleBrands: () => void;
  eraseAllData: () => void;
}

const POSContext = createContext<POSContextValue | null>(null);

export const POSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<POSPersistedState>(loadInitialState);
  const [lang, setLangState] = useState<Lang>(() => {
    try {
      return localStorage.getItem('quickbill_lang') === 'kn' ? 'kn' : 'en';
    } catch {
      return 'en';
    }
  });
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    try {
      return localStorage.getItem('quickbill_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [pal, setPalState] = useState<PaletteKey>(() => {
    try {
      const p = localStorage.getItem('quickbill_pal') as PaletteKey | null;
      return p === 'emerald' || p === 'charcoal' ? p : 'wine';
    } catch {
      return 'wine';
    }
  });

  const [modal, setModal] = useState<ActiveModal>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [stockFilterPreset, setStockFilterPreset] = useState<'all' | 'low' | 'out'>('all');
  const [purchaseDraft, setPurchaseDraft] = useState<PurchaseDraftState>({
    items: [],
    sup: 'KSBCL',
    inv: '',
    date: dkey(new Date().toISOString()),
  });

  const toastTimer = useRef<number | null>(null);
  const saveTimer = useRef<number | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const t = useCallback((s: string) => tr(s, lang), [lang]);

  const notify = useCallback(
    (msg: string) => {
      setToastMsg(tr(msg, lang));
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      toastTimer.current = window.setTimeout(() => setToastMsg(null), 2600);
    },
    [lang]
  );

  // Sync HTML attributes for theme, palette, language, and page title
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.pal = pal;
    root.dataset.theme = theme;
    root.classList.toggle('dark', theme === 'dark');
    root.lang = lang;
    try {
      localStorage.setItem('quickbill_pal', pal);
      localStorage.setItem('quickbill_theme', theme);
      localStorage.setItem('quickbill_lang', lang);
    } catch {
      // ignore storage errors
    }
  }, [pal, theme, lang]);

  useEffect(() => {
    document.title = `${shopDisplayName(state)} · QuickBill POS`;
  }, [state.shop.name]);

  // Debounced auto-save + pagehide flush
  useEffect(() => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      if (!persistNow(stateRef.current)) {
        notify('Could not save all data. Export a backup and check browser storage.');
      }
    }, 220);
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
  }, [state, notify]);

  useEffect(() => {
    const flush = () => persistNow(stateRef.current);
    window.addEventListener('pagehide', flush);
    const onVis = () => {
      if (document.hidden) flush();
    };
    document.addEventListener('visibilitychange', onVis);
    try {
      navigator.storage?.persist?.();
    } catch {
      // ignore
    }
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const dayOpen = Boolean(state.days[0] && !state.days[0].closedAt);
  const currentSlot = state.slots[state.cur] || state.slots[0] || { id: 1, cart: [], disc: 0, cust: '' };

  const setLang = useCallback((l: Lang) => setLangState(l === 'kn' ? 'kn' : 'en'), []);
  const setTheme = useCallback((th: ThemeMode) => setThemeState(th), []);
  const toggleTheme = useCallback(() => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark')), []);
  const setPal = useCallback((p: PaletteKey) => setPalState(p), []);
  const closeModal = useCallback(() => setModal(null), []);

  const setTab = useCallback((tab: NavTab) => {
    setState((prev) => ({ ...prev, tab }));
  }, []);

  const openStockFiltered = useCallback((f: 'all' | 'low' | 'out') => {
    setStockFilterPreset(f);
    setState((prev) => ({ ...prev, tab: 'stock' }));
  }, []);

  const requirePin = useCallback((title: string, onSuccess: () => void) => {
    if (!stateRef.current.pin) {
      onSuccess();
      return;
    }
    setModal({ type: 'pin', title, onSuccess });
  }, []);

  // --- Billing ---
  const addToCart = useCallback(
    (productId: number, withBeep = false): boolean => {
      const s = stateRef.current;
      if (!(s.days[0] && !s.days[0].closedAt)) {
        notify('Open the day first');
        return false;
      }
      const p = s.products.find((x) => x.id === productId);
      if (!p) return false;
      if (inCarts(s.slots, productId) >= p.stock) {
        notify(`Only ${p.stock} left in stock`);
        return false;
      }
      setState((prev) => {
        const slots = prev.slots.map((slot, idx) => {
          if (idx !== prev.cur) return slot;
          const existing = slot.cart.find((l) => l.id === productId);
          const cart = existing
            ? slot.cart.map((l) => (l.id === productId ? { ...l, qty: l.qty + 1 } : l))
            : [...slot.cart, { id: p.id, name: `${p.name} ${p.size}`.trim(), price: p.price, gst: p.gst, qty: 1 }];
          return { ...slot, cart };
        });
        return { ...prev, slots };
      });
      if (withBeep) beep();
      return true;
    },
    [notify]
  );

  const scanBarcodeToCart = useCallback(
    (rawCode: string) => {
      const code = String(rawCode || '').trim();
      if (!code) return;
      const p = stateRef.current.products.find((x) => x.code && x.code === code);
      if (!p) {
        notify(`Barcode ${code} not found. Add it in Stock Management.`);
        return;
      }
      if (p.stock <= 0) {
        notify(`${p.name} is out of stock`);
        return;
      }
      if (addToCart(p.id, true)) {
        notify(`Added ${p.name} ${p.size}`);
      }
    },
    [addToCart, notify]
  );

  const changeCartQty = useCallback(
    (productId: number, delta: number) => {
      const s = stateRef.current;
      const p = s.products.find((x) => x.id === productId);
      if (!p) return;
      if (delta > 0 && inCarts(s.slots, productId) >= p.stock) {
        notify(`Only ${p.stock} left in stock`);
        return;
      }
      setState((prev) => {
        const slots = prev.slots.map((slot, idx) => {
          if (idx !== prev.cur) return slot;
          const cart = slot.cart
            .map((l) => (l.id === productId ? { ...l, qty: l.qty + delta } : l))
            .filter((l) => l.qty > 0);
          return { ...slot, cart };
        });
        return { ...prev, slots };
      });
    },
    [notify]
  );

  const setCartQty = useCallback(
    (productId: number, rawQty: number) => {
      const s = stateRef.current;
      const p = s.products.find((x) => x.id === productId);
      const curSlot = s.slots[s.cur];
      const line = curSlot?.cart.find((l) => l.id === productId);
      if (!p || !line) return;
      let n = Math.floor(rawQty) || 0;
      if (n <= 0) {
        setState((prev) => ({
          ...prev,
          slots: prev.slots.map((slot, idx) =>
            idx === prev.cur ? { ...slot, cart: slot.cart.filter((l) => l.id !== productId) } : slot
          ),
        }));
        return;
      }
      const max = p.stock - (inCarts(s.slots, productId) - line.qty);
      if (n > max) {
        n = Math.max(0, max);
        notify(`Only ${p.stock} in stock`);
      }
      setState((prev) => ({
        ...prev,
        slots: prev.slots.map((slot, idx) =>
          idx === prev.cur
            ? { ...slot, cart: slot.cart.map((l) => (l.id === productId ? { ...l, qty: n } : l)).filter((l) => l.qty > 0) }
            : slot
        ),
      }));
    },
    [notify]
  );

  const setSlotCust = useCallback((cust: string) => {
    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((slot, idx) => (idx === prev.cur ? { ...slot, cust } : slot)),
    }));
  }, []);

  const setSlotDisc = useCallback((disc: number) => {
    setState((prev) => ({
      ...prev,
      slots: prev.slots.map((slot, idx) => (idx === prev.cur ? { ...slot, disc: Math.max(0, disc || 0) } : slot)),
    }));
  }, []);

  const newSlot = useCallback(() => {
    setState((prev) => {
      const nextId = prev.slotN + 1;
      const slots = [...prev.slots, { id: nextId, cart: [], disc: 0, cust: '' }];
      return { ...prev, slotN: nextId, slots, cur: slots.length - 1 };
    });
  }, []);

  const switchSlot = useCallback((index: number) => {
    setState((prev) => ({ ...prev, cur: Math.min(Math.max(0, index), prev.slots.length - 1) }));
  }, []);

  const dropSlot = useCallback(() => {
    setState((prev) => {
      if (prev.slots.length > 1) {
        const slots = prev.slots.filter((_, i) => i !== prev.cur);
        return { ...prev, slots, cur: Math.max(0, prev.cur - 1) };
      }
      const nextId = prev.slotN + 1;
      return { ...prev, slotN: nextId, slots: [{ id: nextId, cart: [], disc: 0, cust: '' }], cur: 0 };
    });
  }, []);

  const completeBill = useCallback(
    (payLabel: string, parts: BillPaymentPart[]): Bill | null => {
      const s = stateRef.current;
      if (!(s.days[0] && !s.days[0].closedAt)) {
        notify('The day is closed. Open the day to bill.');
        return null;
      }
      const slot = s.slots[s.cur];
      if (!slot || !slot.cart.length) return null;
      if (parts.some((x) => x.m === 'Credit' && x.amt > 0) && !slot.cust.trim()) {
        notify('Enter the customer name for credit sales');
        return null;
      }
      const c = calcCart(slot.cart, slot.disc);
      const bill: Bill = {
        dayId: s.days[0].id,
        no: s.nextBill,
        date: new Date().toISOString(),
        cust: slot.cust.trim() || 'Walk-in',
        pay: payLabel,
        parts,
        items: slot.cart.map((l) => ({
          ...l,
          cost: s.products.find((p) => p.id === l.id)?.cost || 0,
        })),
        ...c,
      };

      const nextProducts = s.products.map((p) => {
        const line = slot.cart.find((l) => l.id === p.id);
        return line ? { ...p, stock: Math.max(0, p.stock - line.qty) } : p;
      });

      let nextSlots = s.slots;
      let nextCur = s.cur;
      let nextSlotN = s.slotN;
      if (s.slots.length > 1) {
        nextSlots = s.slots.filter((_, i) => i !== s.cur);
        nextCur = Math.max(0, s.cur - 1);
      } else {
        nextSlotN = s.slotN + 1;
        nextSlots = [{ id: nextSlotN, cart: [], disc: 0, cust: '' }];
        nextCur = 0;
      }

      const nextState: POSPersistedState = {
        ...s,
        products: nextProducts,
        bills: [bill, ...s.bills],
        nextBill: s.nextBill + 1,
        slots: nextSlots,
        cur: nextCur,
        slotN: nextSlotN,
      };
      setState(nextState);
      persistNow(nextState);
      setModal({ type: 'receipt', bill });
      return bill;
    },
    [notify]
  );

  // --- Products & Stock ---
  const saveProduct = useCallback(
    (id: number | undefined, data: Omit<Product, 'id'>, onCreated?: (newId: number) => void): boolean => {
      const s = stateRef.current;
      const name = data.name.trim();
      if (!name || !Number.isFinite(data.price) || data.price < 0) {
        notify('Enter a valid name and price');
        return false;
      }
      const code = data.code.trim();
      if (code && s.products.some((x) => x.code === code && x.id !== id)) {
        notify('This barcode is already used by another brand');
        return false;
      }

      const createdId = id ? 0 : Math.max(0, ...s.products.map((p) => p.id)) + 1;
      setState((prev) => {
        if (id) {
          const old = prev.products.find((x) => x.id === id);
          const rateLog =
            old && old.price !== data.price
              ? [{ ts: new Date().toISOString(), name: old.name, size: data.size || old.size, from: old.price, to: data.price }, ...prev.rateLog]
              : prev.rateLog;
          return {
            ...prev,
            rateLog,
            products: prev.products.map((x) => (x.id === id ? { ...x, ...data, name, code } : x)),
          };
        }
        return {
          ...prev,
          products: [...prev.products, { id: createdId, ...data, name, code }],
        };
      });
      if (!id && createdId && onCreated) {
        onCreated(createdId);
      }
      notify('Product saved');
      return true;
    },
    [notify]
  );

  const deleteProduct = useCallback(
    (id: number) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
      }));
      notify('Product deleted');
    },
    [notify]
  );

  const restockProduct = useCallback(
    (id: number, qty: number) => {
      if (!(qty > 0)) return;
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === id ? { ...p, stock: p.stock + qty } : p)),
      }));
      notify('Stock updated');
    },
    [notify]
  );

  const recordBreakage = useCallback(
    (productId: number, qty: number, reason: string, note: string): boolean => {
      const s = stateRef.current;
      const p = s.products.find((x) => x.id === productId);
      if (!p || qty < 1) {
        notify('Enter a valid amount');
        return false;
      }
      if (qty > p.stock) {
        notify('Not enough stock for that quantity');
        return false;
      }
      const nextState: POSPersistedState = {
        ...s,
        products: s.products.map((x) => (x.id === productId ? { ...x, stock: x.stock - qty } : x)),
        breakage: [
          {
            id: s.nextBrk,
            ts: new Date().toISOString(),
            dayId: s.days[0] ? s.days[0].id : 0,
            pid: p.id,
            name: p.name,
            size: p.size || '',
            qty,
            cost: p.cost || 0,
            reason,
            note: note.trim(),
          },
          ...s.breakage,
        ],
        nextBrk: s.nextBrk + 1,
      };
      setState(nextState);
      persistNow(nextState);
      notify('Breakage recorded');
      return true;
    },
    [notify]
  );

  // --- Purchase ---
  const savePurchase = useCallback((): boolean => {
    const valid = purchaseDraft.items.filter((x) => x.qty > 0);
    if (!valid.length) {
      notify('Add at least one item with quantity');
      return false;
    }
    if (valid.some((l) => l.np && !l.np.name.trim())) {
      notify('Give every new item a name');
      return false;
    }
    const s = stateRef.current;
    const products = s.products.map((p) => ({ ...p }));
    let maxId = Math.max(0, ...products.map((p) => p.id));
    let tq = 0;
    let ta = 0;

    const items = valid.map((l) => {
      let p: Product | undefined;
      if (l.np) {
        const dup = l.np.code && products.some((x) => x.code === l.np!.code);
        maxId += 1;
        p = {
          id: maxId,
          name: l.np.name.trim(),
          cat: l.np.cat,
          size: l.np.size.trim() || '750ml',
          price: l.np.price || 0,
          gst: 0,
          stock: 0,
          code: dup ? '' : l.np.code,
          min: 6,
          cost: l.cost || 0,
        };
        products.push(p);
      } else {
        p = products.find((x) => x.id === l.id);
      }
      if (!p) throw new Error('Product missing');
      p.stock += l.qty;
      if (l.cost > 0) p.cost = l.cost;
      tq += l.qty;
      ta += l.qty * l.cost;
      return { id: p.id, name: p.name, size: p.size, qty: l.qty, cost: l.cost };
    });

    const dateIso = new Date((purchaseDraft.date || dkey(new Date().toISOString())) + 'T12:00:00').toISOString();
    const nextState: POSPersistedState = {
      ...s,
      products,
      purchases: [
        {
          no: s.nextPur,
          date: dateIso,
          sup: purchaseDraft.sup.trim() || 'Supplier',
          inv: purchaseDraft.inv.trim(),
          items,
          qty: tq,
          total: r2(ta),
        },
        ...s.purchases,
      ],
      nextPur: s.nextPur + 1,
    };
    setState(nextState);
    persistNow(nextState);
    setPurchaseDraft((prev) => ({ ...prev, items: [], inv: '' }));
    notify('Purchase saved. Stock updated.');
    return true;
  }, [purchaseDraft, notify]);

  // --- Credit ---
  const receiveCreditPayment = useCallback(
    (customerName: string, amt: number, mode: ExpensePaymentMethod, note: string): boolean => {
      const s = stateRef.current;
      if (!(s.days[0] && !s.days[0].closedAt)) {
        notify('Open the day first');
        return false;
      }
      const a = r2(amt);
      if (!(a > 0)) {
        notify('Enter a valid amount');
        return false;
      }
      const nextState: POSPersistedState = {
        ...s,
        credits: [
          {
            id: s.nextCr,
            ts: new Date().toISOString(),
            dayId: s.days[0].id,
            cust: customerName,
            amt: a,
            mode,
            kind: 'pay',
            note: note.trim(),
          },
          ...s.credits,
        ],
        nextCr: s.nextCr + 1,
      };
      setState(nextState);
      persistNow(nextState);
      notify('Payment received');
      return true;
    },
    [notify]
  );

  const addOldBalance = useCallback(
    (customerName: string, amt: number, note: string): boolean => {
      const n = customerName.trim();
      const a = r2(amt);
      if (!n) {
        notify('Enter a customer name');
        return false;
      }
      if (!(a > 0)) {
        notify('Enter a valid amount');
        return false;
      }
      const s = stateRef.current;
      const nextState: POSPersistedState = {
        ...s,
        credits: [
          {
            id: s.nextCr,
            ts: new Date().toISOString(),
            dayId: s.days[0] ? s.days[0].id : 0,
            cust: n,
            amt: a,
            kind: 'old',
            note: note.trim(),
          },
          ...s.credits,
        ],
        nextCr: s.nextCr + 1,
      };
      setState(nextState);
      persistNow(nextState);
      notify('Old balance saved');
      return true;
    },
    [notify]
  );

  // --- Returns ---
  const confirmReturn = useCallback(
    (billNo: number, sel: ReturnItem[], mode: 'Cash' | 'Credit', restock: boolean, reason: string): boolean => {
      const s = stateRef.current;
      if (!(s.days[0] && !s.days[0].closedAt)) {
        notify('Open the day first');
        return false;
      }
      const b = s.bills.find((x) => x.no === billNo);
      if (!b || !sel.length) {
        notify('Enter how many bottles are being returned');
        return false;
      }
      const refund = refundFor(b, sel, s.returns);
      const nextProducts = restock
        ? s.products.map((p) => {
            const retItem = sel.find((x) => x.id === p.id);
            return retItem ? { ...p, stock: p.stock + retItem.qty } : p;
          })
        : s.products;

      const nextState: POSPersistedState = {
        ...s,
        products: nextProducts,
        returns: [
          {
            id: s.nextRet,
            no: b.no,
            ts: new Date().toISOString(),
            dayId: s.days[0].id,
            cust: b.cust,
            items: sel,
            refund,
            mode,
            restock,
            reason,
          },
          ...s.returns,
        ],
        nextRet: s.nextRet + 1,
      };
      setState(nextState);
      persistNow(nextState);
      notify(`Return recorded. Refund ₹${refund.toFixed(2)}`);
      return true;
    },
    [notify]
  );

  // --- Expenses ---
  const addExpense = useCallback(
    (amt: number, cat: ExpenseCategory, mode: ExpensePaymentMethod, note: string, ts?: string): boolean => {
      const a = r2(amt);
      if (!(a > 0)) {
        notify('Enter a valid amount');
        return false;
      }
      const s = stateRef.current;
      const nextState: POSPersistedState = {
        ...s,
        expenses: [
          {
            id: s.nextExp,
            ts: ts || new Date().toISOString(),
            dayId: s.days[0] ? s.days[0].id : 0,
            amt: a,
            cat,
            mode,
            note: note.trim(),
          },
          ...(s.expenses || []),
        ],
        nextExp: (s.nextExp || 1) + 1,
      };
      setState(nextState);
      persistNow(nextState);
      notify('Expense added');
      return true;
    },
    [notify]
  );

  const deleteExpense = useCallback(
    (id: number) => {
      const s = stateRef.current;
      const nextState: POSPersistedState = {
        ...s,
        expenses: (s.expenses || []).filter((e) => e.id !== id),
      };
      setState(nextState);
      persistNow(nextState);
      notify('Expense deleted');
    },
    [notify]
  );

  // --- Backup ---
  const triggerBackupDownload = useCallback((st: POSPersistedState) => {
    const exportedAt = new Date().toISOString();
    const updated: POSPersistedState = { ...st, lastBackup: exportedAt };
    setState(updated);
    persistNow(updated);
    const payload = { ...updated, app: 'QuickBill', version: 4, exportedAt };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quickbill-backup-${dkey(exportedAt)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, []);

  const exportBackup = useCallback(() => {
    triggerBackupDownload(stateRef.current);
    notify('Backup downloaded');
  }, [triggerBackupDownload, notify]);

  // --- Day Open & Close ---
  const openDay = useCallback(
    (cash: number, quiet = false) => {
      setState((prev) => {
        const next: POSPersistedState = {
          ...prev,
          days: [{ id: prev.nextDay, openedAt: new Date().toISOString(), closedAt: null, openCash: cash || 0 }, ...prev.days],
          nextDay: prev.nextDay + 1,
        };
        persistNow(next);
        return next;
      });
      if (!quiet) notify('Day started. You can bill now.');
    },
    [notify]
  );

  const updateOpeningCash = useCallback(
    (cash: number) => {
      setState((prev) => {
        if (!prev.days[0]) return prev;
        const days = [{ ...prev.days[0], openCash: Math.max(0, cash || 0) }, ...prev.days.slice(1)];
        const next = { ...prev, days };
        persistNow(next);
        return next;
      });
      notify('Opening cash saved');
    },
    [notify]
  );

  const closeDay = useCallback(
    (countedCash: number): DayRecord | null => {
      const s = stateRef.current;
      const d0 = s.days[0];
      if (!d0 || d0.closedAt) return null;
      const sumData = daySummary(d0, s);
      const summary = { ...sumData, counted: countedCash, diff: r2(countedCash - sumData.expected) };
      const closedDay: DayRecord = {
        ...d0,
        closeCash: countedCash,
        closedAt: new Date().toISOString(),
        summary,
      };
      // Automatically start the next business day with openingCash = countedCash (matches original workflow)
      const newDay: DayRecord = {
        id: s.nextDay,
        openedAt: new Date().toISOString(),
        closedAt: null,
        openCash: countedCash,
      };
      const nextState: POSPersistedState = {
        ...s,
        days: [newDay, closedDay, ...s.days.slice(1)],
        nextDay: s.nextDay + 1,
      };
      setState(nextState);
      persistNow(nextState);
      if (s.autoBackup !== false) {
        triggerBackupDownload(nextState);
      }
      setModal({ type: 'dayReport', day: closedDay });
      return closedDay;
    },
    [triggerBackupDownload]
  );

  // --- Settings & Data Management ---
  const updateSettings = useCallback(
    (shop: ShopProfile, owner: string, autoBackup: boolean, newPin?: string) => {
      setState((prev) => {
        const next: POSPersistedState = {
          ...prev,
          shop,
          owner: owner.trim(),
          autoBackup,
          pin: newPin ? hashPin(newPin) : prev.pin,
        };
        persistNow(next);
        return next;
      });
      notify(newPin ? 'Saved. Owner PIN is set.' : 'Settings saved');
    },
    [notify]
  );

  const updateOwnerPhone = useCallback((phone: string) => {
    setState((prev) => ({ ...prev, owner: phone }));
  }, []);

  const importBackupFile = useCallback(
    (file: File) => {
      file
        .text()
        .then((txt) => {
          const parsed = JSON.parse(txt);
          if (!parsed || !Array.isArray(parsed.products) || !Array.isArray(parsed.bills)) {
            throw new Error('Invalid backup');
          }
          setModal({
            type: 'confirm',
            title: 'Restore backup',
            message: 'Restore this backup? Current shop data on this device will be replaced.',
            confirmLabel: 'Restore backup',
            danger: true,
            onConfirm: () => {
              const restored = hydrateState(parsed);
              if (!(restored.days[0] && !restored.days[0].closedAt)) {
                const prev = restored.days.find((x) => x.closedAt && x.closeCash != null);
                restored.days = [
                  { id: restored.nextDay, openedAt: new Date().toISOString(), closedAt: null, openCash: prev ? prev.closeCash || 0 : 0 },
                  ...restored.days,
                ];
                restored.nextDay += 1;
              }
              setState(restored);
              persistNow(restored);
              setPurchaseDraft((p) => ({ ...p, items: [] }));
              setModal(null);
              notify('Backup restored successfully');
            },
          });
        })
        .catch(() => {
          notify('Could not restore: invalid or damaged backup');
        });
    },
    [notify]
  );

  const wipeAndReset = useCallback((products: Product[]) => {
    const s = stateRef.current;
    const next: POSPersistedState = {
      ...defaultState(),
      shop: s.shop,
      pin: s.pin,
      owner: s.owner,
      autoBackup: s.autoBackup,
      products,
      days: [{ id: 1, openedAt: new Date().toISOString(), closedAt: null, openCash: 0 }],
      nextDay: 2,
      tab: s.tab,
    };
    setState(next);
    persistNow(next);
    setPurchaseDraft({ items: [], sup: 'KSBCL', inv: '', date: dkey(new Date().toISOString()) });
  }, []);

  const loadSampleBrands = useCallback(() => {
    wipeAndReset(JSON.parse(JSON.stringify(SEED_PRODUCTS)));
    notify('Sample brands loaded');
  }, [wipeAndReset, notify]);

  const eraseAllData = useCallback(() => {
    wipeAndReset([]);
    notify('All data erased');
  }, [wipeAndReset, notify]);

  const value = useMemo<POSContextValue>(
    () => ({
      state,
      lang,
      theme,
      pal,
      modal,
      toastMsg,
      dayOpen,
      currentSlot,
      stockFilterPreset,
      purchaseDraft,
      setPurchaseDraft,
      t,
      setLang,
      setTheme,
      toggleTheme,
      setPal,
      setTab,
      setStockFilterPreset,
      openStockFiltered,
      setModal,
      closeModal,
      notify,
      requirePin,
      addToCart,
      scanBarcodeToCart,
      changeCartQty,
      setCartQty,
      setSlotCust,
      setSlotDisc,
      newSlot,
      switchSlot,
      dropSlot,
      completeBill,
      saveProduct,
      deleteProduct,
      restockProduct,
      recordBreakage,
      savePurchase,
      receiveCreditPayment,
      addOldBalance,
      confirmReturn,
      addExpense,
      deleteExpense,
      openDay,
      updateOpeningCash,
      closeDay,
      updateSettings,
      updateOwnerPhone,
      exportBackup,
      importBackupFile,
      loadSampleBrands,
      eraseAllData,
    }),
    [
      state,
      lang,
      theme,
      pal,
      modal,
      toastMsg,
      dayOpen,
      currentSlot,
      stockFilterPreset,
      purchaseDraft,
      t,
      setLang,
      setTheme,
      toggleTheme,
      setPal,
      setTab,
      openStockFiltered,
      closeModal,
      notify,
      requirePin,
      addToCart,
      scanBarcodeToCart,
      changeCartQty,
      setCartQty,
      setSlotCust,
      setSlotDisc,
      newSlot,
      switchSlot,
      dropSlot,
      completeBill,
      saveProduct,
      deleteProduct,
      restockProduct,
      recordBreakage,
      savePurchase,
      receiveCreditPayment,
      addOldBalance,
      confirmReturn,
      addExpense,
      deleteExpense,
      openDay,
      updateOpeningCash,
      closeDay,
      updateSettings,
      updateOwnerPhone,
      exportBackup,
      importBackupFile,
      loadSampleBrands,
      eraseAllData,
    ]
  );

  return <POSContext.Provider value={value}>{children}</POSContext.Provider>;
};

export function usePOS(): POSContextValue {
  const ctx = useContext(POSContext);
  if (!ctx) throw new Error('usePOS must be used inside POSProvider');
  return ctx;
}
