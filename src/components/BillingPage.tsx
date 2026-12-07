import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Lock,
  Minus,
  Plus,
  ScanBarcode,
  Search,
  ShoppingBag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { formatINR, LOCALES } from '../i18n';
import { usePOS } from '../store/usePOSStore';
import type { ProductCategory } from '../types';
import { calcCart, CATS, inCarts, productStatus } from '../utils/pos';

export const BillingPage: React.FC = () => {
  const {
    state,
    lang,
    dayOpen,
    currentSlot,
    modal,
    t,
    setModal,
    addToCart,
    scanBarcodeToCart,
    changeCartQty,
    setCartQty,
    setSlotCust,
    setSlotDisc,
    newSlot,
    switchSlot,
    dropSlot,
  } = usePOS();

  const [barcode, setBarcode] = useState('');
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState<'All' | ProductCategory>('All');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const scanRef = useRef<HTMLInputElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products.filter(
      (p) =>
        (cat === 'All' || p.cat === cat) &&
        (!q ||
          `${p.name} ${p.size} ${p.cat} ${p.code}`.toLowerCase().includes(q))
    );
  }, [state.products, cat, search]);

  const totals = useMemo(
    () => calcCart(currentSlot.cart, currentSlot.disc),
    [currentSlot.cart, currentSlot.disc]
  );

  const cartItemCount = currentSlot.cart.reduce((a, l) => a + l.qty, 0);

  // Focus barcode scanner when entering Billing on desktop & after closing modals
  useEffect(() => {
    if (!modal && window.matchMedia('(pointer: fine)').matches) {
      scanRef.current?.focus();
    }
  }, [modal]);

  // POS keyboard shortcuts (F2 Search, F3 Barcode, F4/Ctrl+Enter Pay, F6 New Bill, / Search)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (modal) return;
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      const typing = ['input', 'textarea', 'select'].includes(tag);

      if (e.key === 'F2') {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      } else if (e.key === 'F3') {
        e.preventDefault();
        scanRef.current?.focus();
        scanRef.current?.select();
      } else if (e.key === 'F4' || (e.ctrlKey && e.key === 'Enter')) {
        if (dayOpen && currentSlot.cart.length > 0) {
          e.preventDefault();
          setModal({ type: 'pay' });
        }
      } else if (e.key === 'F6') {
        if (dayOpen && currentSlot.cart.length > 0) {
          e.preventDefault();
          newSlot();
        }
      } else if (e.key === '/' && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal, dayOpen, currentSlot.cart.length, setModal, newSlot]);

  const handleBarcodeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (barcode.trim()) {
        scanBarcodeToCart(barcode);
        setBarcode('');
      }
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!filteredProducts.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((i) => Math.min(filteredProducts.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target =
        filteredProducts[Math.min(highlightIdx, filteredProducts.length - 1)];
      if (target && target.stock > 0) {
        if (addToCart(target.id, true)) {
          setSearch('');
          setHighlightIdx(0);
        }
      }
    }
  };

  const cartPanel = (
    <div className="flex flex-col rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4 sm:p-5">
      {/* Multi-Bill Open Slots */}
      <div
        className="mb-3 flex flex-wrap items-center gap-1.5"
        role="tablist"
        aria-label={t('Open bills')}
      >
        {state.slots.map((slot, idx) => {
          const active = idx === state.cur;
          const cnt = slot.cart.reduce((a, l) => a + l.qty, 0);
          return (
            <button
              key={slot.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => switchSlot(idx)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                active
                  ? 'bg-[var(--qb-primary)] text-[var(--qb-primary-ink)]'
                  : 'border border-[var(--qb-border)] bg-[var(--qb-surface-muted)] text-[var(--qb-ink)] hover:border-[var(--qb-gold)]'
              }`}
            >
              {slot.cust.trim() || `Bill ${slot.id}`}
              {cnt > 0 ? ` · ${cnt}` : ''}
            </button>
          );
        })}
        <button
          type="button"
          onClick={newSlot}
          title="Start another open bill (F6)"
          className="inline-flex items-center gap-1 rounded-lg border border-dashed border-[var(--qb-border)] px-2.5 py-1.5 text-xs font-semibold text-[var(--qb-muted)] transition-colors hover:border-[var(--qb-primary)] hover:text-[var(--qb-ink)] whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t('New bill')}</span>
        </button>
      </div>

      {/* Bill Meta Header */}
      <div className="mb-3 flex items-center justify-between border-b border-[var(--qb-border)] pb-2.5 text-sm">
        <div className="font-bold text-[var(--qb-ink)]">
          <span className="font-normal text-[var(--qb-muted)]">{t('Bill No.')} </span>
          <span className="font-mono-num">#{state.nextBill}</span>
        </div>
        <span className="text-xs text-[var(--qb-muted)] tabular-nums">
          {new Date().toLocaleDateString(LOCALES[lang], {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      </div>

      {/* Customer Name Input */}
      <div className="relative mb-3">
        <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--qb-muted)]" />
        <input
          type="text"
          value={currentSlot.cust}
          onChange={(e) => setSlotCust(e.target.value)}
          placeholder={t('Customer name (optional)')}
          className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] py-2 pl-9 pr-3 text-sm text-[var(--qb-ink)] placeholder:text-[var(--qb-muted)] focus:border-[var(--qb-gold)] focus:outline-none"
        />
      </div>

      {/* Selected Products List */}
      <div className="max-h-[340px] min-h-[160px] overflow-y-auto rounded-lg border border-[var(--qb-border)]">
        {currentSlot.cart.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center gap-2 px-4 text-center text-xs text-[var(--qb-muted)]">
            <ShoppingBag className="h-7 w-7 opacity-40" />
            <span>{t('Tap an item to start the bill')}</span>
          </div>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="sticky top-0 bg-[var(--qb-surface-muted)] text-[11px] font-semibold text-[var(--qb-muted)]">
              <tr>
                <th className="px-2.5 py-2">Item</th>
                <th className="px-2 py-2 text-center">Qty</th>
                <th className="px-2.5 py-2 text-right">{t('Amount')}</th>
                <th className="w-7 pr-1.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--qb-border)]">
              {currentSlot.cart.map((line) => (
                <tr key={line.id}>
                  <td className="px-2.5 py-2">
                    <div className="font-semibold leading-tight text-[var(--qb-ink)]">
                      {line.name}
                    </div>
                    <div className="font-mono-num text-[11px] text-[var(--qb-muted)]">
                      {formatINR(line.price, lang)}
                      {line.gst > 0 ? ` · +${line.gst}% tax` : ''}
                    </div>
                  </td>
                  <td className="px-1.5 py-2">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => changeCartQty(line.id, -1)}
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--qb-border)] bg-[var(--qb-surface-muted)] text-[var(--qb-ink)] hover:border-[var(--qb-primary)]"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        inputMode="numeric"
                        aria-label="Quantity"
                        value={line.qty}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => setCartQty(line.id, Number(e.target.value))}
                        className="font-mono-num h-7 w-11 rounded-md border border-[var(--qb-border)] bg-[var(--qb-surface)] text-center text-xs font-bold text-[var(--qb-ink)] focus:border-[var(--qb-gold)] focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => changeCartQty(line.id, 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-md border border-[var(--qb-border)] bg-[var(--qb-surface-muted)] text-[var(--qb-ink)] hover:border-[var(--qb-primary)]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                  <td className="font-mono-num px-2.5 py-2 text-right font-bold text-[var(--qb-ink)]">
                    {formatINR(line.price * line.qty, lang)}
                  </td>
                  <td className="pr-1.5 py-2 text-right">
                    <button
                      type="button"
                      aria-label="Remove item"
                      onClick={() => setCartQty(line.id, 0)}
                      className="rounded p-1 text-[var(--qb-muted)] hover:bg-[var(--qb-bad-bg)] hover:text-[var(--qb-bad)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Totals Breakdown */}
      <div className="mt-3.5 space-y-2 text-sm">
        <div className="flex items-center justify-between text-[var(--qb-muted)]">
          <span>
            {t('Subtotal')} ({cartItemCount})
          </span>
          <span className="font-mono-num font-semibold text-[var(--qb-ink)]">
            {formatINR(totals.sub, lang)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-[var(--qb-muted)]">
          <label htmlFor="bill-discount">{t('Discount (₹)')}</label>
          <input
            id="bill-discount"
            type="number"
            min={0}
            inputMode="decimal"
            value={currentSlot.disc || ''}
            placeholder="0"
            onChange={(e) => setSlotDisc(Number(e.target.value) || 0)}
            className="font-mono-num w-24 rounded-md border border-[var(--qb-border)] bg-[var(--qb-bg)] px-2.5 py-1 text-right text-sm font-semibold text-[var(--qb-ink)] focus:border-[var(--qb-gold)] focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-between text-[var(--qb-muted)]">
          <span>{t('Tax')}</span>
          <span className="font-mono-num font-semibold text-[var(--qb-ink)]">
            {formatINR(totals.tax, lang)}
          </span>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface-muted)] px-3.5 py-3">
          <span className="text-base font-bold text-[var(--qb-ink)]">
            {t('Grand total')}
          </span>
          <span className="font-mono-num text-2xl font-extrabold text-[var(--qb-ink)]">
            {formatINR(totals.total, lang)}
          </span>
        </div>
      </div>

      {/* Primary Payment CTA + Clear/Delete */}
      <div className="mt-4 space-y-2">
        <button
          type="button"
          disabled={!dayOpen || currentSlot.cart.length === 0}
          onClick={() => setModal({ type: 'pay' })}
          className="w-full rounded-lg bg-[var(--qb-primary)] px-4 py-3.5 text-sm font-bold text-[var(--qb-primary-ink)] transition-colors hover:bg-[var(--qb-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45"
        >
          {t('Complete bill')} · {formatINR(totals.total, lang)}
        </button>

        {(currentSlot.cart.length > 0 || state.slots.length > 1) && (
          <button
            type="button"
            onClick={dropSlot}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3 py-2 text-xs font-semibold text-[var(--qb-muted)] transition-colors hover:border-[var(--qb-bad)] hover:text-[var(--qb-bad)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>
              {state.slots.length > 1 ? t('Delete this bill') : t('Clear bill')}
            </span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4 pb-20 lg:pb-4">
      {/* Day-Open Restriction Alert */}
      {!dayOpen && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--qb-warn)]/40 bg-[var(--qb-warn-bg)] px-4 py-3 text-sm text-[var(--qb-warn)]">
          <div className="flex items-center gap-2.5 font-semibold">
            <Lock className="h-4 w-4 shrink-0" />
            <span>Day is closed. Open the business day to start billing.</span>
          </div>
          <button
            type="button"
            onClick={() => setModal({ type: 'openDay' })}
            className="rounded-lg bg-[var(--qb-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--qb-primary-ink)]"
          >
            {t('Open day')}
          </button>
        </div>
      )}

      {/* Main Two-Column POS Layout */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_430px] xl:grid-cols-[minmax(0,1fr)_460px]">
        {/* LEFT SECTION: Scanner, Search, Filters, Catalog */}
        <section className="space-y-3.5">
          {/* Barcode Scan Row */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <ScanBarcode className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--qb-gold)]" />
              <input
                ref={scanRef}
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                onKeyDown={handleBarcodeKeyDown}
                autoComplete="off"
                placeholder={t('Scan barcode here, or type code and press Enter')}
                aria-label={t('Barcode')}
                className="w-full rounded-xl border-2 border-[var(--qb-primary)]/40 bg-[var(--qb-surface)] py-2.5 pl-10 pr-3.5 text-sm font-semibold text-[var(--qb-ink)] placeholder:font-normal placeholder:text-[var(--qb-muted)] focus:border-[var(--qb-primary)] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                setModal({
                  type: 'camera',
                  continuous: true,
                  onScan: scanBarcodeToCart,
                })
              }
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[var(--qb-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--qb-primary-ink)] transition-colors hover:bg-[var(--qb-primary-hover)] whitespace-nowrap"
            >
              <Camera className="h-4 w-4" />
              <span className="hidden sm:inline">{t('Camera scan')}</span>
            </button>
          </div>

          {/* Search & Category Filters */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--qb-muted)]" />
              <input
                ref={searchRef}
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setHighlightIdx(0);
                }}
                onKeyDown={handleSearchKeyDown}
                placeholder={t('Search brand, size, or barcode…')}
                aria-label="Search products"
                className="w-full rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] py-2.5 pl-10 pr-9 text-sm text-[var(--qb-ink)] placeholder:text-[var(--qb-muted)] focus:border-[var(--qb-gold)] focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setHighlightIdx(0);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--qb-muted)] hover:text-[var(--qb-ink)]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(['All', ...CATS] as const).map((c) => {
                const active = cat === c;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setCat(c);
                      setHighlightIdx(0);
                    }}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[var(--qb-primary)] text-[var(--qb-primary-ink)]'
                        : 'border border-[var(--qb-border)] bg-[var(--qb-surface)] text-[var(--qb-muted)] hover:border-[var(--qb-primary)] hover:text-[var(--qb-ink)]'
                    }`}
                  >
                    {t(c)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Product Grid */}
          {filteredProducts.length === 0 ? (
            <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-10 text-center">
              <p className="text-sm font-medium text-[var(--qb-muted)]">
                {t('No brand found. Add it in Stock Management.')}
              </p>
              <button
                type="button"
                onClick={() => setModal({ type: 'product' })}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[var(--qb-primary)] px-4 py-2 text-xs font-semibold text-[var(--qb-primary-ink)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{t('Add product')}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
              {filteredProducts.map((p, idx) => {
                const st = productStatus(p);
                const qtyInBill =
                  currentSlot.cart.find((l) => l.id === p.id)?.qty || 0;
                const reserved = inCarts(state.slots, p.id);
                const available = Math.max(0, p.stock - reserved);
                const isHighlighted = Boolean(search.trim()) && idx === highlightIdx;
                const disabled = p.stock <= 0 || !dayOpen;

                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => addToCart(p.id, true)}
                    className={`relative flex min-h-[112px] flex-col justify-between rounded-xl border p-3.5 text-left transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${
                      isHighlighted
                        ? 'border-[var(--qb-primary)] bg-[var(--qb-surface-muted)] ring-2 ring-[var(--qb-primary)]/25'
                        : qtyInBill > 0
                        ? 'border-[var(--qb-gold)] bg-[var(--qb-surface)]'
                        : 'border-[var(--qb-border)] bg-[var(--qb-surface)] hover:border-[var(--qb-primary)]'
                    }`}
                  >
                    {qtyInBill > 0 && (
                      <span
                        className="font-mono-num absolute right-2.5 top-2.5 rounded-md px-2 py-0.5 text-xs font-bold"
                        style={{
                          backgroundColor: 'var(--qb-primary)',
                          color: 'var(--qb-primary-ink)',
                        }}
                      >
                        ×{qtyInBill}
                      </span>
                    )}

                    <div className="pr-9">
                      <div className="line-clamp-2 text-sm font-bold leading-snug text-[var(--qb-ink)]">
                        {p.name}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--qb-muted)]">
                        {p.size} · {t(p.cat)}
                      </div>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between gap-2 border-t border-[var(--qb-border)]/70 pt-2">
                      <span className="font-mono-num text-base font-extrabold text-[var(--qb-ink)]">
                        {formatINR(p.price, lang)}
                      </span>
                      <span
                        className={`text-[11px] font-semibold whitespace-nowrap ${
                          st.code === 'out'
                            ? 'text-[var(--qb-bad)]'
                            : st.code === 'low'
                            ? 'text-[var(--qb-warn)]'
                            : 'text-[var(--qb-ok)]'
                        }`}
                      >
                        {p.stock <= 0
                          ? t('Out of stock')
                          : `${available} left`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* RIGHT SECTION: Sticky Current Bill Cart (Desktop) */}
        <aside className="hidden lg:sticky lg:top-0 lg:block">
          {cartPanel}
        </aside>
      </div>

      {/* Mobile Floating Cart Bar & Drawer */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--qb-border)] bg-[var(--qb-surface)] px-4 py-2.5 shadow-lg lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="flex flex-1 items-center justify-between rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface-muted)] px-3.5 py-2.5 text-left"
          >
            <span className="flex items-center gap-2 text-xs font-bold text-[var(--qb-ink)]">
              <ShoppingBag className="h-4 w-4 text-[var(--qb-gold)]" />
              <span>
                {t('Current bill')} ({cartItemCount})
              </span>
            </span>
            <span className="font-mono-num text-sm font-extrabold text-[var(--qb-ink)]">
              {formatINR(totals.total, lang)}
            </span>
          </button>

          <button
            type="button"
            disabled={!dayOpen || currentSlot.cart.length === 0}
            onClick={() => setModal({ type: 'pay' })}
            className="rounded-lg bg-[var(--qb-primary)] px-4 py-2.5 text-xs font-bold text-[var(--qb-primary-ink)] disabled:opacity-45 whitespace-nowrap"
          >
            {t('Complete bill')}
          </button>
        </div>
      </div>

      {mobileCartOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/50 lg:hidden">
          <div className="max-h-[90vh] overflow-y-auto rounded-t-2xl bg-[var(--qb-bg)] p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--qb-ink)]">
                {t('Current bill')}
              </h3>
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {cartPanel}
          </div>
        </div>
      )}
    </div>
  );
};
