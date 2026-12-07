import React, { useEffect, useRef, useState } from 'react';
import {
  Banknote,
  BookOpen,
  Camera,
  CreditCard,
  Printer,
  Smartphone,
  Split,
  X,
} from 'lucide-react';
import { formatDateTime, formatINR, LOCALES } from '../i18n';
import { usePOS } from '../store/usePOSStore';
import type {
  Bill,
  BillPaymentPart,
  CheckoutPaymentMethod,
  ExpensePaymentMethod,
  ProductCategory,
  ReturnItem,
} from '../types';
import {
  beep,
  billLeft,
  BRK_REASONS,
  calcCart,
  CATS,
  ckey,
  creditBook,
  DEF_FOOT,
  r2,
  refundFor,
  remQty,
  RET_REASONS,
  shopDisplayName,
  soldQty,
} from '../utils/pos';

export const ModalShell: React.FC<{
  title?: string;
  subtitle?: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ title, subtitle, onClose, maxWidth = 'max-w-md', children }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className={`relative max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-2xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-5 shadow-2xl`}
      >
        {title && (
          <div className="no-print mb-4 flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[var(--qb-ink)]">{title}</h3>
              {subtitle && (
                <p className="mt-0.5 text-xs text-[var(--qb-muted)]">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-lg p-1.5 text-[var(--qb-muted)] hover:bg-[var(--qb-surface-muted)] hover:text-[var(--qb-ink)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>
  );
};

/* ---------- Payment Modal ---------- */
const PayModal: React.FC = () => {
  const { currentSlot, lang, t, closeModal, completeBill, setSlotCust, notify } = usePOS();
  const totals = calcCart(currentSlot.cart, currentSlot.disc);
  const bottleCount = currentSlot.cart.reduce((a, l) => a + l.qty, 0);

  const [method, setMethod] = useState<CheckoutPaymentMethod>('Cash');
  const [cashRcv, setCashRcv] = useState<string>(String(r2(totals.total)));
  const [splitVals, setSplitVals] = useState<{ Cash: string; UPI: string; Card: string }>({
    Cash: '',
    UPI: '',
    Card: '',
  });

  const cashInputRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (method === 'Cash') {
      cashInputRef.current?.focus();
      cashInputRef.current?.select();
    }
  }, [method]);

  const cashNum = Number(cashRcv) || 0;
  const cashChange = r2(cashNum - totals.total);
  const cashShort = cashRcv !== '' && cashChange < -0.005;

  const spCash = Number(splitVals.Cash) || 0;
  const spUpi = Number(splitVals.UPI) || 0;
  const spCard = Number(splitVals.Card) || 0;
  const spPaid = r2(spCash + spUpi + spCard);
  const spDiff = r2(spPaid - totals.total);
  const spTooMuch = spDiff > spCash + 0.005;
  const spValid = spPaid > 0 && spDiff >= -0.005 && !spTooMuch;

  const fillRest = (k: 'Cash' | 'UPI' | 'Card') => {
    const others =
      (k !== 'Cash' ? spCash : 0) +
      (k !== 'UPI' ? spUpi : 0) +
      (k !== 'Card' ? spCard : 0);
    const rem = Math.max(0, r2(totals.total - others));
    setSplitVals((prev) => ({ ...prev, [k]: rem ? String(rem) : '' }));
  };

  const canConfirm =
    method === 'Cash'
      ? Number.isFinite(Number(cashRcv)) && cashRcv !== '' && cashChange >= -0.005
      : method === 'Split'
      ? spValid
      : method === 'Credit'
      ? Boolean(currentSlot.cust.trim())
      : true;

  const handleConfirm = () => {
    if (method === 'Cash') {
      if (cashRcv === '' || cashChange < -0.005) {
        notify('Enter the full cash amount received before confirming');
        return;
      }
      completeBill('Cash', [{ m: 'Cash', amt: totals.total }]);
      return;
    }
    if (method === 'Split') {
      if (!spValid) {
        notify('Split payment must match the bill total');
        return;
      }
      const change = Math.max(0, spDiff);
      const raw: BillPaymentPart[] = [
        { m: 'Cash', amt: r2(Math.max(0, spCash - change)) },
        { m: 'UPI', amt: r2(spUpi) },
        { m: 'Card', amt: r2(spCard) },
      ];
      const parts = raw.filter((p) => p.amt > 0.005);
      completeBill(parts.map((p) => p.m).join(' + '), parts);
      return;
    }
    if (method === 'Credit' && !currentSlot.cust.trim()) {
      notify('Enter the customer name for credit sales');
      return;
    }
    completeBill(method, [{ m: method, amt: totals.total }]);
  };

  const methods: { id: CheckoutPaymentMethod; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'Cash', label: 'Cash', icon: Banknote },
    { id: 'UPI', label: 'UPI', icon: Smartphone },
    { id: 'Card', label: 'Card', icon: CreditCard },
    { id: 'Credit', label: 'Credit', icon: BookOpen },
    { id: 'Split', label: 'Split', icon: Split },
  ];

  return (
    <ModalShell
      title={t('Take payment')}
      subtitle={`${bottleCount} bottles · choose how the customer pays`}
      onClose={closeModal}
      maxWidth="max-w-lg"
    >
      <div className="mb-4 rounded-xl bg-[var(--qb-surface-muted)] px-4 py-3 text-center">
        <div className="text-xs font-medium text-[var(--qb-muted)]">{t('Grand total')}</div>
        <div className="font-mono-num text-3xl font-extrabold text-[var(--qb-ink)]">
          {formatINR(totals.total, lang)}
        </div>
      </div>

      {/* Method Selector */}
      <div className="mb-4 grid grid-cols-5 gap-1.5">
        {methods.map((m) => {
          const Icon = m.icon;
          const active = method === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => setMethod(m.id)}
              className={`flex flex-col items-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[var(--qb-primary)] bg-[var(--qb-primary)] text-[var(--qb-primary-ink)]'
                  : 'border-[var(--qb-border)] bg-[var(--qb-surface)] text-[var(--qb-ink)] hover:border-[var(--qb-gold)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t(m.label)}</span>
            </button>
          );
        })}
      </div>

      {/* Method Details */}
      {method === 'Cash' && (
        <div className="space-y-3">
          <div>
            <label
              htmlFor="pay-cash-rcv"
              className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]"
            >
              {t('Cash received (₹)')}
            </label>
            <input
              ref={cashInputRef}
              id="pay-cash-rcv"
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              value={cashRcv}
              onChange={(e) => setCashRcv(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && canConfirm) handleConfirm();
              }}
              className="font-mono-num w-full rounded-xl border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3.5 py-2.5 text-lg font-bold text-[var(--qb-ink)] focus:border-[var(--qb-gold)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => setCashRcv(String(Math.ceil(totals.total)))}
              className="rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface-muted)] py-2 text-xs font-semibold text-[var(--qb-ink)] hover:border-[var(--qb-primary)]"
            >
              {t('Exact')}
            </button>
            {[500, 1000, 2000].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setCashRcv(String(amt))}
                className="font-mono-num rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface-muted)] py-2 text-xs font-semibold text-[var(--qb-ink)] hover:border-[var(--qb-primary)]"
              >
                ₹{amt}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-xl border border-[var(--qb-border)] px-3.5 py-2.5 text-sm">
            <span className="font-semibold text-[var(--qb-muted)]">
              {t('Change to return')}
            </span>
            <span
              className={`font-mono-num text-base font-bold ${
                cashShort ? 'text-[var(--qb-bad)]' : 'text-[var(--qb-ok)]'
              }`}
            >
              {cashShort
                ? `Short by ${formatINR(-cashChange, lang)}`
                : formatINR(Math.max(0, cashChange), lang)}
            </span>
          </div>
        </div>
      )}

      {method === 'Split' && (
        <div className="space-y-2.5">
          <p className="text-xs text-[var(--qb-muted)]">
            Enter how much the customer pays by each method.
          </p>
          {(['Cash', 'UPI', 'Card'] as const).map((k) => (
            <div key={k} className="grid grid-cols-[64px_1fr_auto] items-center gap-2">
              <span className="text-sm font-semibold text-[var(--qb-ink)]">{t(k)}</span>
              <input
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                placeholder="0"
                value={splitVals[k]}
                onChange={(e) =>
                  setSplitVals((prev) => ({ ...prev, [k]: e.target.value }))
                }
                className="font-mono-num rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm font-semibold text-[var(--qb-ink)] focus:border-[var(--qb-gold)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => fillRest(k)}
                className="rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface-muted)] px-3 py-2 text-xs font-semibold text-[var(--qb-ink)] hover:border-[var(--qb-primary)]"
              >
                {t('Rest')}
              </button>
            </div>
          ))}
          <div className="flex items-center justify-between rounded-xl border border-[var(--qb-border)] px-3.5 py-2.5 text-sm">
            <span className="font-semibold text-[var(--qb-muted)]">
              {spDiff < -0.005
                ? t('Remaining')
                : spTooMuch
                ? t('Too much (more than cash)')
                : spDiff > 0.005
                ? t('Change to return')
                : t('Fully paid')}
            </span>
            <span
              className={`font-mono-num font-bold ${
                spDiff < -0.005 || spTooMuch
                  ? 'text-[var(--qb-bad)]'
                  : 'text-[var(--qb-ok)]'
              }`}
            >
              {spDiff < -0.005
                ? formatINR(-spDiff, lang)
                : spDiff > 0.005
                ? formatINR(spDiff, lang)
                : 'OK'}
            </span>
          </div>
        </div>
      )}

      {method === 'UPI' && (
        <p className="rounded-xl bg-[var(--qb-surface-muted)] p-4 text-center text-xs leading-relaxed text-[var(--qb-muted)]">
          Ask the customer to scan your UPI QR code. Confirm once the payment shows as received.
        </p>
      )}

      {method === 'Card' && (
        <p className="rounded-xl bg-[var(--qb-surface-muted)] p-4 text-center text-xs leading-relaxed text-[var(--qb-muted)]">
          Swipe or tap the card on your terminal. Confirm once the payment is approved.
        </p>
      )}

      {method === 'Credit' && (
        <div className="space-y-3 rounded-xl bg-[var(--qb-surface-muted)] p-4">
          <p className="text-xs text-[var(--qb-muted)]">
            Amount will be recorded in the customer credit ledger. Customer name is required.
          </p>
          <div>
            <label
              htmlFor="credit-cust-name"
              className="mb-1 block text-xs font-semibold text-[var(--qb-ink)]"
            >
              {t('Customer')} *
            </label>
            <input
              id="credit-cust-name"
              type="text"
              value={currentSlot.cust}
              onChange={(e) => setSlotCust(e.target.value)}
              placeholder="Enter customer name"
              className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3 py-2 text-sm text-[var(--qb-ink)] focus:border-[var(--qb-gold)] focus:outline-none"
            />
          </div>
        </div>
      )}

      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={closeModal}
          className="rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] py-2.5 text-sm font-semibold text-[var(--qb-ink)] hover:bg-[var(--qb-surface-muted)]"
        >
          {t('Back to bill')}
        </button>
        <button
          type="button"
          disabled={!canConfirm}
          onClick={handleConfirm}
          className="rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)] hover:bg-[var(--qb-primary-hover)] disabled:opacity-45"
        >
          {t('Confirm payment')}
        </button>
      </div>
    </ModalShell>
  );
};

/* ---------- Receipt Modal ---------- */
const ReceiptModal: React.FC<{ bill: Bill }> = ({ bill }) => {
  const { state, lang, t, closeModal } = usePOS();
  const returns = state.returns.filter((r) => r.no === bill.no);
  const s = state.shop;

  return (
    <ModalShell onClose={closeModal} maxWidth="max-w-md">
      <div className="print-area font-mono-num rounded-xl border border-dashed border-[#d4cab8] bg-[#fffdf7] p-5 text-xs text-[#1f1c17]">
        <div className="text-center leading-relaxed">
          <div className="text-base font-bold">{shopDisplayName(state)}</div>
          {s.addr && <div>{s.addr}</div>}
          {s.phone && <div>Ph: {s.phone}</div>}
          {s.lic && <div>Licence No: {s.lic}</div>}
          {s.tax && <div>GSTIN: {s.tax}</div>}
          <div className="mt-1.5 text-[11px] text-[#5e564a]">
            Bill #{bill.no} · {formatDateTime(bill.date, lang)}
          </div>
          <div>Customer: {bill.cust}</div>
        </div>

        <hr className="my-3 border-dashed border-[#cfc5b2]" />

        <div className="space-y-1">
          {bill.items.map((l, i) => (
            <div key={i} className="flex justify-between gap-2">
              <span>
                {l.name} × {l.qty}
              </span>
              <span>{formatINR(l.price * l.qty, lang)}</span>
            </div>
          ))}
        </div>

        <hr className="my-3 border-dashed border-[#cfc5b2]" />

        <div className="space-y-1">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{formatINR(bill.sub, lang)}</span>
          </div>
          {bill.d > 0 && (
            <div className="flex justify-between">
              <span>Discount</span>
              <span>−{formatINR(bill.d, lang)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Tax</span>
            <span>{formatINR(bill.tax, lang)}</span>
          </div>
          <div className="flex justify-between pt-1 text-sm font-bold">
            <span>Total</span>
            <span>{formatINR(bill.total, lang)}</span>
          </div>
        </div>

        <div className="mt-2 space-y-0.5 text-[11px] text-[#5e564a]">
          {(bill.parts || [{ m: bill.pay, amt: bill.total }]).map((p, idx) => (
            <div key={idx} className="flex justify-between">
              <span>Paid by {p.m}</span>
              <span>{formatINR(p.amt, lang)}</span>
            </div>
          ))}
        </div>

        {returns.length > 0 && (
          <>
            <hr className="my-3 border-dashed border-[#cfc5b2]" />
            <div className="space-y-1 text-[#a52234]">
              {returns.map((r) => (
                <div key={r.id} className="flex justify-between gap-2">
                  <span>
                    Returned: {r.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}
                  </span>
                  <span>−{formatINR(r.refund, lang)}</span>
                </div>
              ))}
              <div className="flex justify-between font-bold text-[#1f1c17]">
                <span>Net total</span>
                <span>{formatINR(billLeft(bill, state.returns), lang)}</span>
              </div>
            </div>
          </>
        )}

        <p className="mt-4 text-center text-[11px] text-[#5e564a]">
          {s.foot != null ? s.foot : DEF_FOOT}
        </p>
      </div>

      <div className="no-print mt-4 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] py-2.5 text-sm font-semibold text-[var(--qb-ink)] hover:bg-[var(--qb-surface-muted)]"
        >
          <Printer className="h-4 w-4" />
          <span>{t('Print bill')}</span>
        </button>
        <button
          type="button"
          onClick={closeModal}
          className="rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)] hover:bg-[var(--qb-primary-hover)]"
        >
          {t('Done')}
        </button>
      </div>
    </ModalShell>
  );
};

/* ---------- Product Add/Edit Modal ---------- */
const ProductModal: React.FC<{ id?: number; onCreated?: (newId: number) => void }> = ({
  id,
  onCreated,
}) => {
  const { state, t, closeModal, saveProduct, deleteProduct, setModal } = usePOS();
  const existing = id ? state.products.find((x) => x.id === id) : undefined;

  const [name, setName] = useState(existing?.name || '');
  const [cat, setCat] = useState<ProductCategory>(existing?.cat || 'Whisky');
  const [size, setSize] = useState(existing?.size || '750ml');
  const [code, setCode] = useState(existing?.code || '');
  const [price, setPrice] = useState(existing ? String(existing.price) : '');
  const [gst, setGst] = useState(existing ? String(existing.gst) : '0');
  const [cost, setCost] = useState(existing?.cost ? String(existing.cost) : '');
  const [stock, setStock] = useState(existing ? String(existing.stock) : '0');
  const [min, setMin] = useState(existing ? String(existing.min) : '6');
  const [scanningCode, setScanningCode] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = saveProduct(
      id,
      {
        name,
        cat,
        size: size.trim() || '750ml',
        code,
        price: Number(price),
        gst: Number(gst) || 0,
        cost: Number(cost) || 0,
        stock: Math.max(0, Math.floor(Number(stock) || 0)),
        min: Math.max(0, Math.floor(Number(min) || 0)),
      },
      onCreated
    );
    if (ok) closeModal();
  };

  return (
    <ModalShell
      title={id ? t('Edit product') : t('Add product')}
      onClose={closeModal}
      maxWidth="max-w-lg"
    >
      {scanningCode ? (
        <CameraScannerInline
          continuous={false}
          onScan={(c) => {
            setCode(c);
            setScanningCode(false);
          }}
          onDone={() => setScanningCode(false)}
        />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
              {t('Brand name')} *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm text-[var(--qb-ink)] focus:border-[var(--qb-gold)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
                {t('Category')}
              </label>
              <select
                value={cat}
                onChange={(e) => setCat(e.target.value as ProductCategory)}
                className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm text-[var(--qb-ink)]"
              >
                {CATS.map((c) => (
                  <option key={c} value={c}>
                    {t(c)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
                {t('Bottle size')}
              </label>
              <input
                type="text"
                value={size}
                onChange={(e) => setSize(e.target.value)}
                className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm text-[var(--qb-ink)]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
              {t('Barcode')}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                autoComplete="off"
                placeholder="Scan or type barcode"
                className="font-mono-num flex-1 rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm text-[var(--qb-ink)]"
              />
              <button
                type="button"
                onClick={() => setScanningCode(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface-muted)] px-3 py-2 text-xs font-semibold text-[var(--qb-ink)]"
              >
                <Camera className="h-4 w-4" />
                <span>Scan</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
                {t('MRP (₹)')} *
              </label>
              <input
                type="number"
                min={0}
                step="any"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm font-bold text-[var(--qb-ink)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
                {t('Cost price (₹)')}
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm text-[var(--qb-ink)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
                {t('Extra tax %')}
              </label>
              <select
                value={gst}
                onChange={(e) => setGst(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm text-[var(--qb-ink)]"
              >
                {[0, 5, 12, 18, 28].map((g) => (
                  <option key={g} value={g}>
                    {g}%
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
                {t('Bottles in stock')}
              </label>
              <input
                type="number"
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm font-bold text-[var(--qb-ink)]"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
                {t('Low-stock alert at')}
              </label>
              <input
                type="number"
                min={0}
                value={min}
                onChange={(e) => setMin(e.target.value)}
                className="font-mono-num w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm text-[var(--qb-ink)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={closeModal}
              className="rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] py-2.5 text-sm font-semibold text-[var(--qb-ink)]"
            >
              {t('Cancel')}
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)] hover:bg-[var(--qb-primary-hover)]"
            >
              {t('Save product')}
            </button>
          </div>

          {id && existing && (
            <button
              type="button"
              onClick={() =>
                setModal({
                  type: 'confirm',
                  title: 'Delete product',
                  message: `Delete "${existing.name} ${existing.size}" from your inventory?`,
                  confirmLabel: 'Delete',
                  danger: true,
                  onConfirm: () => {
                    deleteProduct(id);
                    closeModal();
                  },
                })
              }
              className="w-full rounded-lg border border-[var(--qb-bad)]/35 py-2 text-xs font-semibold text-[var(--qb-bad)] hover:bg-[var(--qb-bad-bg)]"
            >
              {t('Delete this brand')}
            </button>
          )}
        </form>
      )}
    </ModalShell>
  );
};

/* ---------- Restock Modal ---------- */
const RestockModal: React.FC<{ id: number }> = ({ id }) => {
  const { state, t, closeModal, restockProduct } = usePOS();
  const prod = state.products.find((p) => p.id === id);
  const [qty, setQty] = useState('12');

  if (!prod) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseInt(qty, 10);
    if (n > 0) {
      restockProduct(id, n);
      closeModal();
    }
  };

  return (
    <ModalShell
      title={t('Add stock')}
      subtitle={`${prod.name} ${prod.size} · Current stock: ${prod.stock}`}
      onClose={closeModal}
    >
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            How many bottles did you receive?
          </label>
          <input
            type="number"
            min={1}
            autoFocus
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="font-mono-num w-full rounded-xl border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3.5 py-2.5 text-lg font-bold text-[var(--qb-ink)]"
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg border border-[var(--qb-border)] py-2.5 text-sm font-semibold"
          >
            {t('Cancel')}
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)]"
          >
            {t('Add stock')}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ---------- Camera Barcode Scanner ---------- */
const CameraScannerInline: React.FC<{
  continuous: boolean;
  onScan: (code: string) => void;
  onDone: () => void;
}> = ({ continuous, onScan, onDone }) => {
  const { t } = usePOS();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [statusText, setStatusText] = useState('Starting camera…');

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: number | null = null;
    let active = true;

    async function start() {
      if (!('BarcodeDetector' in window)) {
        setStatusText(
          'This browser does not support camera barcode detection. Use a USB/Bluetooth scanner or type the barcode.'
        );
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (!active) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        const v = videoRef.current;
        if (!v) return;
        v.srcObject = stream;
        await v.play();
        const Detector = (window as unknown as {
          BarcodeDetector: new (opts: { formats: string[] }) => {
            detect: (el: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
          };
        }).BarcodeDetector;
        const det = new Detector({
          formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'],
        });
        let last = '';
        let lastTime = 0;
        setStatusText('Point the camera at the barcode');
        timer = window.setInterval(async () => {
          try {
            const res = await det.detect(v);
            if (res.length) {
              const code = res[0].rawValue;
              const now = Date.now();
              if (code !== last || now - lastTime > 2000) {
                last = code;
                lastTime = now;
                onScan(code);
                if (continuous) {
                  setStatusText(`Scanned ${code}. Scan the next bottle.`);
                } else {
                  beep();
                  onDone();
                }
              }
            }
          } catch {
            // ignore detection frame error
          }
        }, 300);
      } catch {
        setStatusText(
          'Camera is blocked or unavailable. Allow camera permission, or use a barcode scanner.'
        );
      }
    }

    start();
    return () => {
      active = false;
      if (timer) window.clearInterval(timer);
      if (stream) stream.getTracks().forEach((tr) => tr.stop());
    };
  }, [continuous, onScan, onDone]);

  return (
    <div className="space-y-3">
      <video
        ref={videoRef}
        playsInline
        muted
        className="aspect-[4/3] w-full rounded-xl bg-black object-cover"
      />
      <p className="text-xs text-[var(--qb-muted)]">{statusText}</p>
      <button
        type="button"
        onClick={onDone}
        className="w-full rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)]"
      >
        {t('Done')}
      </button>
    </div>
  );
};

/* ---------- Return / Refund Modal ---------- */
const ReturnBillModal: React.FC<{ billNo: number }> = ({ billNo }) => {
  const { state, lang, t, closeModal, confirmReturn } = usePOS();
  const bill = state.bills.find((b) => b.no === billNo);
  const itemsLeft = bill ? bill.items.filter((l) => remQty(bill, l.id, state.returns) > 0) : [];

  const [qtys, setQtys] = useState<Record<number, number>>(() => {
    const map: Record<number, number> = {};
    if (bill) {
      for (const l of itemsLeft) map[l.id] = remQty(bill, l.id, state.returns);
    }
    return map;
  });
  const [reason, setReason] = useState(RET_REASONS[0]);
  const [restock, setRestock] = useState(true);
  const [mode, setMode] = useState<'Cash' | 'Credit'>('Cash');

  if (!bill || !itemsLeft.length) {
    return (
      <ModalShell title="Return / cancel bill" onClose={closeModal}>
        <p className="text-sm text-[var(--qb-muted)]">This bill is already fully returned.</p>
        <button
          type="button"
          onClick={closeModal}
          className="mt-4 w-full rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)]"
        >
          {t('Close')}
        </button>
      </ModalShell>
    );
  }

  const hasCredit =
    (bill.parts || []).some((p) => p.m === 'Credit' && p.amt > 0) &&
    ckey(bill.cust) &&
    ckey(bill.cust) !== 'walk-in';

  const selected: ReturnItem[] = itemsLeft
    .map((l) => ({
      id: l.id,
      name: l.name,
      qty: Math.max(0, Math.min(Math.floor(qtys[l.id] || 0), remQty(bill, l.id, state.returns))),
      price: l.price,
      cost: l.cost || 0,
    }))
    .filter((x) => x.qty > 0);

  const refundAmount = refundFor(bill, selected, state.returns);

  const handleConfirm = () => {
    if (confirmReturn(billNo, selected, mode, restock, reason)) {
      closeModal();
    }
  };

  return (
    <ModalShell
      title={`Return / cancel bill #${bill.no}`}
      subtitle={`${bill.cust} · ${formatDateTime(bill.date, lang)}`}
      onClose={closeModal}
      maxWidth="max-w-lg"
    >
      <div className="space-y-3.5">
        <div className="divide-y divide-[var(--qb-border)] rounded-xl border border-[var(--qb-border)]">
          {itemsLeft.map((l) => {
            const max = remQty(bill, l.id, state.returns);
            return (
              <div key={l.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--qb-ink)]">{l.name}</div>
                  <div className="font-mono-num text-xs text-[var(--qb-muted)]">
                    {formatINR(l.price, lang)} each · sold {soldQty(bill, l.id)}
                  </div>
                </div>
                <input
                  type="number"
                  min={0}
                  max={max}
                  value={qtys[l.id] ?? 0}
                  onChange={(e) =>
                    setQtys((prev) => ({ ...prev, [l.id]: Number(e.target.value) || 0 }))
                  }
                  className="font-mono-num w-20 rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-2.5 py-1.5 text-right text-sm font-bold"
                />
              </div>
            );
          })}
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            {t('Reason')}
          </label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
          >
            {RET_REASONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2 text-sm text-[var(--qb-ink)]">
          <input
            type="checkbox"
            checked={restock}
            onChange={(e) => setRestock(e.target.checked)}
            className="h-4 w-4 rounded"
          />
          <span>Put returned bottles back in stock</span>
        </label>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            Refund method
          </label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as 'Cash' | 'Credit')}
            className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
          >
            <option value="Cash">Give cash back</option>
            {hasCredit && <option value="Credit">Reduce customer credit due</option>}
          </select>
        </div>

        <div className="flex items-center justify-between rounded-xl bg-[var(--qb-surface-muted)] px-4 py-3">
          <span className="text-sm font-bold text-[var(--qb-ink)]">Refund amount</span>
          <span className="font-mono-num text-xl font-extrabold text-[var(--qb-bad)]">
            {formatINR(refundAmount, lang)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg border border-[var(--qb-border)] py-2.5 text-sm font-semibold"
          >
            {t('Cancel')}
          </button>
          <button
            type="button"
            disabled={selected.length === 0}
            onClick={handleConfirm}
            className="rounded-lg bg-[var(--qb-bad)] py-2.5 text-sm font-bold text-white disabled:opacity-45"
          >
            Confirm return
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

/* ---------- Credit Payment, Old Balance, Statement ---------- */
const CreditPayModal: React.FC<{ customerKey: string }> = ({ customerKey }) => {
  const { state, lang, t, closeModal, receiveCreditPayment, notify } = usePOS();
  const entry = creditBook(state)[customerKey];
  const [amt, setAmt] = useState(entry ? String(entry.bal) : '');
  const [mode, setMode] = useState<ExpensePaymentMethod>('Cash');
  const [note, setNote] = useState('');

  if (!entry) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = r2(Number(amt));
    if (num > entry.bal + 0.005) {
      notify('Amount is more than the balance due');
      return;
    }
    if (receiveCreditPayment(entry.name, num, mode, note)) closeModal();
  };

  return (
    <ModalShell
      title={t('Receive payment')}
      subtitle={`${entry.name} · Due: ${formatINR(entry.bal, lang)}`}
      onClose={closeModal}
    >
      <form onSubmit={submit} className="space-y-3.5">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            Amount received (₹)
          </label>
          <input
            type="number"
            min={0}
            step="any"
            autoFocus
            value={amt}
            onChange={(e) => setAmt(e.target.value)}
            className="font-mono-num w-full rounded-xl border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3.5 py-2.5 text-lg font-bold"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            {t('Paid by')}
          </label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as ExpensePaymentMethod)}
            className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
          >
            <option value="Cash">{t('Cash')}</option>
            <option value="UPI">UPI</option>
            <option value="Card">{t('Card')}</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            {t('Note (optional)')}
          </label>
          <input
            type="text"
            maxLength={60}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg border border-[var(--qb-border)] py-2.5 text-sm font-semibold"
          >
            {t('Cancel')}
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)]"
          >
            {t('Save')}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

const OldBalanceModal: React.FC = () => {
  const { state, t, closeModal, addOldBalance } = usePOS();
  const names = Object.values(creditBook(state)).map((e) => e.name);
  const [name, setName] = useState('');
  const [amt, setAmt] = useState('');
  const [note, setNote] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (addOldBalance(name, Number(amt), note)) closeModal();
  };

  return (
    <ModalShell
      title={t('Add old balance')}
      subtitle="Record balances customers already owed before using QuickBill."
      onClose={closeModal}
    >
      <form onSubmit={submit} className="space-y-3.5">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            {t('Customer')} *
          </label>
          <input
            type="text"
            list="qb-cust-list"
            autoFocus
            required
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
          />
          <datalist id="qb-cust-list">
            {names.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            Old balance amount (₹) *
          </label>
          <input
            type="number"
            min={0}
            step="any"
            required
            value={amt}
            onChange={(e) => setAmt(e.target.value)}
            className="font-mono-num w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm font-bold"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            {t('Note (optional)')}
          </label>
          <input
            type="text"
            maxLength={60}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg border border-[var(--qb-border)] py-2.5 text-sm font-semibold"
          >
            {t('Cancel')}
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)]"
          >
            {t('Save')}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

const CreditStatementModal: React.FC<{ customerKey: string }> = ({ customerKey }) => {
  const { state, lang, t, closeModal } = usePOS();
  const entry = creditBook(state)[customerKey];
  if (!entry) return null;

  return (
    <ModalShell onClose={closeModal} maxWidth="max-w-md">
      <div className="print-area font-mono-num rounded-xl border border-dashed border-[#d4cab8] bg-[#fffdf7] p-5 text-xs text-[#1f1c17]">
        <div className="text-center">
          <div className="text-base font-bold">{shopDisplayName(state)}</div>
          <div className="mt-1 text-sm font-bold">{entry.name}</div>
          <div className="text-[11px] text-[#5e564a]">Account Statement</div>
        </div>
        <hr className="my-3 border-dashed border-[#cfc5b2]" />
        <div className="space-y-1.5">
          {entry.ev.map((ev, i) => (
            <div key={i} className="flex justify-between gap-2">
              <span>
                {new Date(ev.ts).toLocaleDateString(LOCALES[lang], {
                  day: 'numeric',
                  month: 'short',
                  year: '2-digit',
                })}{' '}
                · {ev.t}
              </span>
              <span className={ev.dr ? 'text-[#a52234]' : 'text-[#127351]'}>
                {ev.dr ? '+' + formatINR(ev.dr, lang) : '−' + formatINR(ev.cr, lang)}
              </span>
            </div>
          ))}
        </div>
        <hr className="my-3 border-dashed border-[#cfc5b2]" />
        <div className="flex justify-between text-sm font-bold">
          <span>{t('Balance due')}</span>
          <span>{formatINR(entry.bal, lang)}</span>
        </div>
      </div>

      <div className="no-print mt-4 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--qb-border)] py-2.5 text-sm font-semibold"
        >
          <Printer className="h-4 w-4" />
          <span>{t('Print')}</span>
        </button>
        <button
          type="button"
          onClick={closeModal}
          className="rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)]"
        >
          {t('Close')}
        </button>
      </div>
    </ModalShell>
  );
};

/* ---------- Breakage Modal ---------- */
const BreakageModal: React.FC = () => {
  const { state, t, closeModal, recordBreakage } = usePOS();
  const [pid, setPid] = useState(state.products[0]?.id || 0);
  const [qty, setQty] = useState('1');
  const [reason, setReason] = useState(BRK_REASONS[0]);
  const [note, setNote] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (recordBreakage(pid, Math.floor(Number(qty) || 0), reason, note)) {
      closeModal();
    }
  };

  return (
    <ModalShell
      title={t('Record breakage')}
      subtitle="Removes damaged or wasted bottles from stock and logs the loss."
      onClose={closeModal}
    >
      <form onSubmit={submit} className="space-y-3.5">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            {t('Brand name')}
          </label>
          <select
            value={pid}
            onChange={(e) => setPid(Number(e.target.value))}
            className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
          >
            {state.products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} {p.size} ({p.stock} in stock)
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
              {t('Bottles')}
            </label>
            <input
              type="number"
              min={1}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="font-mono-num w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm font-bold"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
              {t('Reason')}
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
            >
              {BRK_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            {t('Note (optional)')}
          </label>
          <input
            type="text"
            maxLength={80}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg border border-[var(--qb-border)] py-2.5 text-sm font-semibold"
          >
            {t('Cancel')}
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)]"
          >
            {t('Save')}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ---------- Purchase View Modal ---------- */
const PurchaseViewModal: React.FC<{ no: number }> = ({ no }) => {
  const { state, lang, t, closeModal } = usePOS();
  const pur = state.purchases.find((p) => p.no === no);
  if (!pur) return null;

  return (
    <ModalShell
      title={`Purchase #${pur.no}`}
      subtitle={`${pur.sup}${pur.inv ? ` · Invoice ${pur.inv}` : ''} · ${new Date(
        pur.date
      ).toLocaleDateString(LOCALES[lang], { dateStyle: 'medium' })}`}
      onClose={closeModal}
    >
      <div className="divide-y divide-[var(--qb-border)] text-sm">
        {pur.items.map((item, i) => (
          <div key={i} className="flex items-center justify-between py-2">
            <span>
              {item.name} <span className="text-xs text-[var(--qb-muted)]">{item.size}</span> ×{' '}
              {item.qty}
            </span>
            <span className="font-mono-num font-semibold">
              {formatINR(item.qty * item.cost, lang)}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between rounded-xl bg-[var(--qb-surface-muted)] px-4 py-3 text-sm font-bold">
        <span>Total ({pur.qty} bottles)</span>
        <span className="font-mono-num text-base">{formatINR(pur.total, lang)}</span>
      </div>
      <button
        type="button"
        onClick={closeModal}
        className="mt-4 w-full rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)]"
      >
        {t('Close')}
      </button>
    </ModalShell>
  );
};

export const POSModals: React.FC = () => {
  const { modal, t, closeModal } = usePOS();
  if (!modal) return null;

  switch (modal.type) {
    case 'pay':
      return <PayModal />;
    case 'receipt':
      return <ReceiptModal bill={modal.bill} />;
    case 'product':
      return <ProductModal id={modal.id} onCreated={modal.onCreated} />;
    case 'restock':
      return <RestockModal id={modal.id} />;
    case 'camera':
      return (
        <ModalShell title={t('Scan barcode')} onClose={closeModal}>
          <CameraScannerInline
            continuous={modal.continuous}
            onScan={modal.onScan}
            onDone={closeModal}
          />
        </ModalShell>
      );
    case 'returnBill':
      return <ReturnBillModal billNo={modal.billNo} />;
    case 'creditPay':
      return <CreditPayModal customerKey={modal.customerKey} />;
    case 'oldBalance':
      return <OldBalanceModal />;
    case 'creditStmt':
      return <CreditStatementModal customerKey={modal.customerKey} />;
    case 'breakage':
      return <BreakageModal />;
    case 'purchaseView':
      return <PurchaseViewModal no={modal.no} />;
    default:
      return null;
  }
};
