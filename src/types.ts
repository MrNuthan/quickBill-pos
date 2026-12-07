export type Lang = 'en' | 'kn';
export type ThemeMode = 'light' | 'dark';
export type PaletteKey = 'wine' | 'emerald' | 'charcoal';

export type NavTab =
  | 'overview'
  | 'home'
  | 'bill'
  | 'stock'
  | 'buy'
  | 'credit'
  | 'sales'
  | 'exp'
  | 'rep';

export type ProductCategory =
  | 'Whisky'
  | 'Rum'
  | 'Vodka'
  | 'Brandy'
  | 'Beer'
  | 'Wine'
  | 'Other';

export type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Credit';
export type CheckoutPaymentMethod = PaymentMethod | 'Split';
export type ExpensePaymentMethod = 'Cash' | 'UPI' | 'Card';

export type ExpenseCategory =
  | 'Rent'
  | 'Electricity / Utility'
  | 'Staff Salary'
  | 'Transport / Delivery'
  | 'Ice / Supplies'
  | 'Maintenance'
  | 'Licence / Govt Fee'
  | 'Miscellaneous';

export interface ShopProfile {
  name: string;
  addr: string;
  phone: string;
  lic: string;
  tax: string;
  foot: string;
}

export interface Product {
  id: number;
  name: string;
  cat: ProductCategory;
  size: string;
  price: number;
  gst: number;
  stock: number;
  code: string;
  min: number;
  cost?: number;
}

export interface CartLine {
  id: number;
  name: string;
  price: number;
  gst: number;
  qty: number;
}

export interface BillSlot {
  id: number;
  cart: CartLine[];
  disc: number;
  cust: string;
}

export interface BillPaymentPart {
  m: PaymentMethod;
  amt: number;
}

export interface BillItem extends CartLine {
  cost?: number;
}

export interface Bill {
  dayId: number;
  no: number;
  date: string;
  cust: string;
  pay: string;
  parts: BillPaymentPart[];
  items: BillItem[];
  sub: number;
  d: number;
  tax: number;
  total: number;
}

export interface PurchaseItem {
  id: number;
  name: string;
  size: string;
  qty: number;
  cost: number;
}

export interface Purchase {
  no: number;
  date: string;
  sup: string;
  inv: string;
  items: PurchaseItem[];
  qty: number;
  total: number;
}

export interface PurchaseDraftItem {
  k: string;
  id?: number;
  qty: number;
  cost: number;
  np?: {
    name: string;
    size: string;
    cat: ProductCategory;
    price: number;
    code: string;
  };
}

export interface ReturnItem {
  id: number;
  name: string;
  qty: number;
  price: number;
  cost: number;
}

export interface ReturnRecord {
  id: number;
  no: number;
  ts: string;
  dayId: number;
  cust: string;
  items: ReturnItem[];
  refund: number;
  mode: 'Cash' | 'Credit';
  restock: boolean;
  reason: string;
}

export interface CreditRecord {
  id: number;
  ts: string;
  dayId: number;
  cust: string;
  amt: number;
  mode?: ExpensePaymentMethod;
  kind: 'pay' | 'old';
  note: string;
}

export interface BreakageRecord {
  id: number;
  ts: string;
  dayId: number;
  pid: number;
  name: string;
  size: string;
  qty: number;
  cost: number;
  reason: string;
  note: string;
}

export interface ExpenseRecord {
  id: number;
  ts: string;
  dayId: number;
  amt: number;
  cat: ExpenseCategory;
  mode: ExpensePaymentMethod;
  note: string;
}

export interface RateLogEntry {
  ts: string;
  name: string;
  size: string;
  from: number;
  to: number;
}

export interface DaySummary {
  bills: number;
  gross: number;
  ret: number;
  total: number;
  mm: Record<PaymentMethod, number>;
  openCash: number;
  credIn: number;
  credCash: number;
  credOther: number;
  expTotal: number;
  expCash: number;
  expOther: number;
  expected: number;
  counted?: number;
  diff?: number;
}

export interface DayRecord {
  id: number;
  openedAt: string;
  closedAt: string | null;
  openCash: number;
  closeCash?: number;
  summary?: DaySummary;
}

export interface POSPersistedState {
  version: number;
  savedAt?: string;
  exportedAt?: string;
  app?: string;
  shop: ShopProfile;
  pin: string;
  lastBackup: string;
  autoBackup: boolean;
  owner: string;
  rateLog: RateLogEntry[];
  days: DayRecord[];
  nextDay: number;
  products: Product[];
  bills: Bill[];
  nextBill: number;
  purchases: Purchase[];
  nextPur: number;
  returns: ReturnRecord[];
  nextRet: number;
  credits: CreditRecord[];
  nextCr: number;
  breakage: BreakageRecord[];
  nextBrk: number;
  expenses: ExpenseRecord[];
  nextExp: number;
  slots: BillSlot[];
  cur: number;
  slotN: number;
  tab: NavTab;
}

export type ReportType =
  | 'daily'
  | 'items'
  | 'profit'
  | 'stock'
  | 'purchases'
  | 'credit'
  | 'expenses'
  | 'returns'
  | 'brk'
  | 'drawer'
  | 'rates';

export interface CreditCustomerSummary {
  k: string;
  name: string;
  billed: number;
  paid: number;
  bal: number;
  last: string;
  ev: { ts: string; t: string; dr: number; cr: number }[];
}

export type ActiveModal =
  | null
  | { type: 'pay' }
  | { type: 'receipt'; bill: Bill }
  | { type: 'product'; id?: number; onCreated?: (id: number) => void }
  | { type: 'restock'; id: number }
  | { type: 'camera'; continuous: boolean; onScan: (code: string) => void }
  | { type: 'openDay' }
  | { type: 'editOpenCash' }
  | { type: 'closeDay' }
  | { type: 'dayReport'; day: DayRecord }
  | { type: 'returnBill'; billNo: number }
  | { type: 'creditPay'; customerKey: string }
  | { type: 'oldBalance' }
  | { type: 'creditStmt'; customerKey: string }
  | { type: 'breakage' }
  | { type: 'purchaseView'; no: number }
  | { type: 'settings'; firstSetup?: boolean }
  | { type: 'pin'; title: string; onSuccess: () => void }
  | {
      type: 'confirm';
      title: string;
      message: string;
      confirmLabel: string;
      danger?: boolean;
      requireText?: string;
      onConfirm: () => void;
    };
