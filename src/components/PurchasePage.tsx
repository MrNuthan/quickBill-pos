import React, { useMemo, useState } from 'react';
import {
  Camera,
  Eye,
  PackagePlus,
  Plus,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { formatINR, LOCALES } from '../i18n';
import { usePOS } from '../store/usePOSStore';
import type { Product } from '../types';

export const PurchasePage: React.FC = () => {
  const {
    state,
    lang,
    purchaseDraft,
    setPurchaseDraft,
    t,
    setModal,
    savePurchase,
    notify,
  } = usePOS();

  const [query, setQuery] = useState('');

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return state.products
      .filter(
        (p) =>
          `${p.name} ${p.size} ${p.cat}`.toLowerCase().includes(q) ||
          p.code === query.trim()
      )
      .slice(0, 8);
  }, [state.products, query]);

  const addProductToDraft = (p: Product) => {
    setPurchaseDraft((prev) => {
      const exists = prev.items.find((x) => x.id === p.id);
      if (exists) {
        return {
          ...prev,
          items: prev.items.map((x) =>
            x.id === p.id ? { ...x, qty: x.qty + 1 } : x
          ),
        };
      }
      return {
        ...prev,
        items: [
          ...prev.items,
          { k: String(p.id), id: p.id, qty: 1, cost: p.cost || 0 },
        ],
      };
    });
    setQuery('');
    notify(`Added ${p.name}`);
  };

  const handleScanCode = (code: string) => {
    const trimmed = code.trim();
    const found = state.products.find((p) => p.code && p.code === trimmed);
    if (found) {
      addProductToDraft(found);
    } else {
      notify(`Barcode ${trimmed} not found. Create a new product to add it.`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const trimmed = query.trim();
      if (!trimmed) return;
      const byCode = state.products.find((p) => p.code && p.code === trimmed);
      if (byCode) {
        addProductToDraft(byCode);
      } else if (matches.length === 1) {
        addProductToDraft(matches[0]);
      }
    }
  };

  const updateLine = (k: string, field: 'qty' | 'cost', val: number) => {
    setPurchaseDraft((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.k === k
          ? {
              ...item,
              [field]:
                field === 'qty'
                  ? Math.max(0, Math.floor(val || 0))
                  : Math.max(0, val || 0),
            }
          : item
      ),
    }));
  };

  const removeLine = (k: string) => {
    setPurchaseDraft((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.k !== k),
    }));
  };

  const totalBottles = purchaseDraft.items.reduce((a, x) => a + x.qty, 0);
  const totalAmount = purchaseDraft.items.reduce(
    (a, x) => a + x.qty * x.cost,
    0
  );

  return (
    <div className="space-y-6 pb-6">
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left: Search, Scan, Draft Items */}
        <section className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--qb-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Scan barcode or search a brand to add…"
                className="w-full rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--qb-ink)] placeholder:text-[var(--qb-muted)] focus:border-[var(--qb-gold)] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                setModal({
                  type: 'camera',
                  continuous: false,
                  onScan: handleScanCode,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--qb-ink)] hover:bg-[var(--qb-surface-muted)] whitespace-nowrap"
            >
              <Camera className="h-4 w-4 text-[var(--qb-muted)]" />
              <span>{t('Scan barcode')}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setModal({
                  type: 'product',
                  onCreated: (newId) => {
                    setPurchaseDraft((prev) => ({
                      ...prev,
                      items: [
                        ...prev.items,
                        { k: String(newId), id: newId, qty: 1, cost: 0 },
                      ],
                    }));
                    setQuery('');
                  },
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--qb-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--qb-primary-ink)] hover:bg-[var(--qb-primary-hover)] whitespace-nowrap"
            >
              <PackagePlus className="h-4 w-4" />
              <span>{t('Create new item')}</span>
            </button>
          </div>

          {/* Search Results */}
          {query.trim() && (
            <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-3">
              {matches.length === 0 ? (
                <p className="py-4 text-center text-xs text-[var(--qb-muted)]">
                  No brand found. Click Create new item to add it.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {matches.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addProductToDraft(p)}
                      className="flex flex-col justify-between rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] p-3 text-left transition-colors hover:border-[var(--qb-primary)]"
                    >
                      <div>
                        <div className="text-xs font-bold text-[var(--qb-ink)]">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-[var(--qb-muted)]">
                          {p.size} · {t(p.cat)}
                        </div>
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--qb-muted)]">
                        <span>Stock: {p.stock}</span>
                        <Plus className="h-3.5 w-3.5 text-[var(--qb-primary)]" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Items in this purchase */}
          <div className="overflow-hidden rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)]">
            <div className="border-b border-[var(--qb-border)] px-4 py-3">
              <h3 className="text-sm font-bold text-[var(--qb-ink)]">
                {t('Items in this purchase')}
              </h3>
            </div>
            {purchaseDraft.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 p-10 text-center text-xs text-[var(--qb-muted)]">
                <Truck className="h-7 w-7 opacity-40" />
                <span>
                  Scan a barcode or search an existing brand above to add bottles to this purchase invoice.
                </span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--qb-border)] bg-[var(--qb-surface-muted)] text-xs font-semibold text-[var(--qb-muted)]">
                      <th className="px-4 py-2.5">{t('Brand name')}</th>
                      <th className="px-3 py-2.5">{t('Bottles')}</th>
                      <th className="px-3 py-2.5">{t('Cost / bottle (₹)')}</th>
                      <th className="px-4 py-2.5 text-right">{t('Amount')}</th>
                      <th className="w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--qb-border)]">
                    {purchaseDraft.items.map((line) => {
                      const prod = state.products.find((p) => p.id === line.id);
                      return (
                        <tr key={line.k}>
                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-[var(--qb-ink)]">
                              {prod ? prod.name : line.np?.name || 'New Item'}
                            </div>
                            <div className="text-xs text-[var(--qb-muted)]">
                              {prod ? `${prod.size} · Stock ${prod.stock}` : line.np?.size}
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <input
                              type="number"
                              min={0}
                              inputMode="numeric"
                              value={line.qty}
                              onFocus={(e) => e.currentTarget.select()}
                              onChange={(e) =>
                                updateLine(line.k, 'qty', Number(e.target.value))
                              }
                              className="font-mono-num w-24 rounded-lg border border-[var(--qb-primary)]/40 bg-[var(--qb-bg)] px-2.5 py-1.5 text-sm font-bold text-[var(--qb-ink)] focus:border-[var(--qb-primary)] focus:outline-none"
                            />
                          </td>
                          <td className="px-3 py-2.5">
                            <input
                              type="number"
                              min={0}
                              inputMode="decimal"
                              value={line.cost || ''}
                              placeholder="0"
                              onFocus={(e) => e.currentTarget.select()}
                              onChange={(e) =>
                                updateLine(line.k, 'cost', Number(e.target.value))
                              }
                              className="font-mono-num w-28 rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-2.5 py-1.5 text-sm text-[var(--qb-ink)] focus:border-[var(--qb-gold)] focus:outline-none"
                            />
                          </td>
                          <td className="font-mono-num px-4 py-2.5 text-right font-bold text-[var(--qb-ink)]">
                            {formatINR(line.qty * line.cost, lang)}
                          </td>
                          <td className="pr-3 py-2.5 text-right">
                            <button
                              type="button"
                              aria-label="Remove item"
                              onClick={() => removeLine(line.k)}
                              className="rounded p-1 text-[var(--qb-muted)] hover:bg-[var(--qb-bad-bg)] hover:text-[var(--qb-bad)]"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Right: Purchase Details Panel */}
        <aside className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-5">
          <h3 className="text-base font-bold text-[var(--qb-ink)]">
            {t('Purchase details')}
          </h3>

          <div className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="pur-sup"
                className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]"
              >
                {t('Supplier')}
              </label>
              <input
                id="pur-sup"
                type="text"
                value={purchaseDraft.sup}
                onChange={(e) =>
                  setPurchaseDraft((p) => ({ ...p, sup: e.target.value }))
                }
                className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm text-[var(--qb-ink)] focus:border-[var(--qb-gold)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="pur-inv"
                className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]"
              >
                {t('Invoice / challan no.')}
              </label>
              <input
                id="pur-inv"
                type="text"
                value={purchaseDraft.inv}
                placeholder="Optional"
                onChange={(e) =>
                  setPurchaseDraft((p) => ({ ...p, inv: e.target.value }))
                }
                className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm text-[var(--qb-ink)] focus:border-[var(--qb-gold)] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="pur-date"
                className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]"
              >
                {t('Date')}
              </label>
              <input
                id="pur-date"
                type="date"
                value={purchaseDraft.date}
                onChange={(e) =>
                  setPurchaseDraft((p) => ({ ...p, date: e.target.value }))
                }
                className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm text-[var(--qb-ink)] focus:border-[var(--qb-gold)] focus:outline-none"
              />
            </div>

            <div className="space-y-2 border-t border-[var(--qb-border)] pt-3.5 text-sm">
              <div className="flex items-center justify-between text-[var(--qb-muted)]">
                <span>{t('Total bottles')}</span>
                <span className="font-mono-num font-bold text-[var(--qb-ink)]">
                  {totalBottles}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[var(--qb-surface-muted)] px-3.5 py-2.5">
                <span className="font-bold text-[var(--qb-ink)]">{t('Total')}</span>
                <span className="font-mono-num text-xl font-extrabold text-[var(--qb-ink)]">
                  {formatINR(totalAmount, lang)}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={purchaseDraft.items.length === 0}
              onClick={() => savePurchase()}
              className="w-full rounded-lg bg-[var(--qb-primary)] px-4 py-3 text-sm font-bold text-[var(--qb-primary-ink)] transition-colors hover:bg-[var(--qb-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {t('Save purchase & add stock')}
            </button>
          </div>
        </aside>
      </div>

      {/* Purchase History */}
      <section className="overflow-hidden rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)]">
        <div className="border-b border-[var(--qb-border)] px-5 py-3.5">
          <h3 className="text-sm font-bold text-[var(--qb-ink)]">
            {t('Purchase history')}
          </h3>
        </div>
        {state.purchases.length === 0 ? (
          <div className="p-8 text-center text-xs text-[var(--qb-muted)]">
            No purchases recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--qb-border)] bg-[var(--qb-surface-muted)] text-xs font-semibold text-[var(--qb-muted)]">
                  <th className="px-5 py-3">No.</th>
                  <th className="px-4 py-3">{t('Date')}</th>
                  <th className="px-4 py-3">{t('Supplier')}</th>
                  <th className="px-4 py-3">Invoice</th>
                  <th className="px-4 py-3 text-right">{t('Bottles')}</th>
                  <th className="px-4 py-3 text-right">{t('Amount')}</th>
                  <th className="px-5 py-3 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--qb-border)]">
                {state.purchases.map((pur) => (
                  <tr
                    key={pur.no}
                    className="transition-colors hover:bg-[var(--qb-surface-muted)]/50"
                  >
                    <td className="font-mono-num px-5 py-3 font-semibold text-[var(--qb-ink)]">
                      #{pur.no}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--qb-muted)]">
                      {new Date(pur.date).toLocaleDateString(LOCALES[lang], {
                        dateStyle: 'medium',
                      })}
                    </td>
                    <td className="px-4 py-3 font-medium text-[var(--qb-ink)]">
                      {pur.sup}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--qb-muted)]">
                      {pur.inv || '–'}
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right font-semibold">
                      {pur.qty}
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right font-bold text-[var(--qb-ink)]">
                      {formatINR(pur.total, lang)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setModal({ type: 'purchaseView', no: pur.no })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3 py-1 text-xs font-semibold text-[var(--qb-ink)] hover:border-[var(--qb-primary)]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>{t('View')}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
