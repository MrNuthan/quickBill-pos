import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  Camera,
  Edit3,
  PackagePlus,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { formatINR } from '../i18n';
import { usePOS } from '../store/usePOSStore';
import type { ProductCategory } from '../types';
import { CATS, lowLists, productStatus } from '../utils/pos';

export const StockPage: React.FC = () => {
  const {
    state,
    lang,
    stockFilterPreset,
    setStockFilterPreset,
    t,
    setModal,
    requirePin,
    deleteProduct,
    notify,
  } = usePOS();

  const [search, setSearch] = useState('');
  const [cat, setCat] = useState<'All' | ProductCategory>('All');

  const { out, low } = useMemo(() => lowLists(state.products), [state.products]);
  const totalBottles = useMemo(
    () => state.products.reduce((a, p) => a + p.stock, 0),
    [state.products]
  );
  const retailValue = useMemo(
    () => state.products.reduce((a, p) => a + p.stock * p.price, 0),
    [state.products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.products.filter((p) => {
      if (cat !== 'All' && p.cat !== cat) return false;
      const st = productStatus(p).code;
      if (stockFilterPreset === 'low' && st !== 'low') return false;
      if (stockFilterPreset === 'out' && st !== 'out') return false;
      if (!q) return true;
      return `${p.name} ${p.cat} ${p.size} ${p.code}`.toLowerCase().includes(q);
    });
  }, [state.products, cat, stockFilterPreset, search]);

  const handleBreakage = () => {
    if (!state.products.length) {
      notify('Add products first');
      return;
    }
    requirePin('Owner PIN needed to record breakage', () =>
      setModal({ type: 'breakage' })
    );
  };

  const handleBarcodeLookup = (code: string) => {
    const found = state.products.find((p) => p.code === code.trim());
    if (found) {
      setModal({ type: 'product', id: found.id });
    } else {
      setSearch(code.trim());
      notify(`No product found for barcode ${code.trim()}`);
    }
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Stock KPIs */}
      <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
        <button
          type="button"
          onClick={() => setStockFilterPreset('all')}
          className={`rounded-xl border bg-[var(--qb-surface)] p-4 text-left transition-colors ${
            stockFilterPreset === 'all'
              ? 'border-[var(--qb-primary)]'
              : 'border-[var(--qb-border)] hover:border-[var(--qb-gold)]'
          }`}
        >
          <div className="text-xs font-medium text-[var(--qb-muted)]">{t('Brands')}</div>
          <div className="mt-1 font-mono-num text-xl font-bold text-[var(--qb-ink)]">
            {state.products.length}
          </div>
        </button>

        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4">
          <div className="text-xs font-medium text-[var(--qb-muted)]">
            {t('Bottles in stock')}
          </div>
          <div className="mt-1 font-mono-num text-xl font-bold text-[var(--qb-ink)]">
            {totalBottles}
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            setStockFilterPreset(stockFilterPreset === 'low' ? 'all' : 'low')
          }
          className={`rounded-xl border bg-[var(--qb-surface)] p-4 text-left transition-colors ${
            stockFilterPreset === 'low'
              ? 'border-[var(--qb-warn)]'
              : 'border-[var(--qb-border)] hover:border-[var(--qb-warn)]'
          }`}
        >
          <div className="text-xs font-medium text-[var(--qb-muted)]">
            {t('Running low')}
          </div>
          <div className="mt-1 font-mono-num text-xl font-bold text-[var(--qb-warn)]">
            {low.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setStockFilterPreset(stockFilterPreset === 'out' ? 'all' : 'out')
          }
          className={`rounded-xl border bg-[var(--qb-surface)] p-4 text-left transition-colors ${
            stockFilterPreset === 'out'
              ? 'border-[var(--qb-bad)]'
              : 'border-[var(--qb-border)] hover:border-[var(--qb-bad)]'
          }`}
        >
          <div className="text-xs font-medium text-[var(--qb-muted)]">
            {t('Out of stock')}
          </div>
          <div className="mt-1 font-mono-num text-xl font-bold text-[var(--qb-bad)]">
            {out.length}
          </div>
        </button>

        <div className="col-span-2 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4 sm:col-span-1">
          <div className="text-xs font-medium text-[var(--qb-muted)]">
            {t('Stock retail value')}
          </div>
          <div className="mt-1 font-mono-num text-xl font-bold text-[var(--qb-ink)]">
            {formatINR(retailValue, lang)}
          </div>
        </div>
      </section>

      {/* Toolbar: Search, Scan, Status Filter, Actions */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--qb-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('Search products…')}
              className="w-full rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--qb-ink)] placeholder:text-[var(--qb-muted)] focus:border-[var(--qb-gold)] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              setModal({
                type: 'camera',
                continuous: false,
                onScan: handleBarcodeLookup,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--qb-ink)] hover:bg-[var(--qb-surface-muted)] whitespace-nowrap"
          >
            <Camera className="h-4 w-4 text-[var(--qb-muted)]" />
            <span>{t('Scan barcode')}</span>
          </button>

          <button
            type="button"
            onClick={handleBreakage}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--qb-ink)] hover:bg-[var(--qb-surface-muted)] whitespace-nowrap"
          >
            <AlertOctagon className="h-4 w-4 text-[var(--qb-bad)]" />
            <span>{t('Breakage')}</span>
          </button>

          <button
            type="button"
            onClick={() => setModal({ type: 'product' })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--qb-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--qb-primary-ink)] hover:bg-[var(--qb-primary-hover)] whitespace-nowrap"
          >
            <PackagePlus className="h-4 w-4" />
            <span>{t('Add product')}</span>
          </button>
        </div>

        {/* Category + Stock Status Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(['All', ...CATS] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  cat === c
                    ? 'bg-[var(--qb-primary)] text-[var(--qb-primary-ink)]'
                    : 'border border-[var(--qb-border)] bg-[var(--qb-surface)] text-[var(--qb-muted)] hover:text-[var(--qb-ink)]'
                }`}
              >
                {t(c)}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface-muted)] p-1">
            {(
              [
                ['all', 'All'],
                ['low', 'Running low'],
                ['out', 'Out of stock'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setStockFilterPreset(k)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  stockFilterPreset === k
                    ? 'bg-[var(--qb-surface)] text-[var(--qb-ink)] shadow-xs'
                    : 'text-[var(--qb-muted)] hover:text-[var(--qb-ink)]'
                }`}
              >
                {t(label)}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Inventory Table */}
      <section className="overflow-hidden rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)]">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--qb-muted)]">
            {state.products.length === 0
              ? 'No brands yet. Click Add product to add your first brand.'
              : 'No products match the current search or filter.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--qb-border)] bg-[var(--qb-surface-muted)] text-xs font-semibold text-[var(--qb-muted)]">
                  <th className="px-4 py-3">{t('Brand name')}</th>
                  <th className="px-3 py-3">{t('Category')}</th>
                  <th className="px-3 py-3">{t('Bottle size')}</th>
                  <th className="px-3 py-3 text-right">{t('MRP (₹)')}</th>
                  <th className="px-3 py-3 text-right">{t('Cost price (₹)')}</th>
                  <th className="px-3 py-3 text-right">{t('Tax %')}</th>
                  <th className="px-3 py-3 text-right">{t('Stock')}</th>
                  <th className="px-3 py-3 text-right">Alert</th>
                  <th className="px-3 py-3">{t('Status')}</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--qb-border)]">
                {filtered.map((p) => {
                  const st = productStatus(p);
                  return (
                    <tr
                      key={p.id}
                      className="transition-colors hover:bg-[var(--qb-surface-muted)]/50"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--qb-ink)]">
                          {p.name}
                        </div>
                        <div className="font-mono-num text-xs text-[var(--qb-muted)]">
                          {p.code || t('No barcode')}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs font-medium text-[var(--qb-muted)]">
                        {t(p.cat)}
                      </td>
                      <td className="px-3 py-3 text-xs text-[var(--qb-ink)]">
                        {p.size}
                      </td>
                      <td className="font-mono-num px-3 py-3 text-right font-semibold text-[var(--qb-ink)]">
                        {formatINR(p.price, lang)}
                      </td>
                      <td className="font-mono-num px-3 py-3 text-right text-xs text-[var(--qb-muted)]">
                        {p.cost ? formatINR(p.cost, lang) : '–'}
                      </td>
                      <td className="font-mono-num px-3 py-3 text-right text-xs text-[var(--qb-muted)]">
                        {p.gst}%
                      </td>
                      <td className="font-mono-num px-3 py-3 text-right font-bold text-[var(--qb-ink)]">
                        {p.stock}
                      </td>
                      <td className="font-mono-num px-3 py-3 text-right text-xs text-[var(--qb-muted)]">
                        {p.min}
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold">
                        <span
                          className={
                            st.code === 'out'
                              ? 'text-[var(--qb-bad)]'
                              : st.code === 'low'
                              ? 'text-[var(--qb-warn)]'
                              : 'text-[var(--qb-ok)]'
                          }
                        >
                          {t(st.label)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setModal({ type: 'restock', id: p.id })}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--qb-ink)] hover:border-[var(--qb-primary)]"
                          >
                            <Plus className="h-3 w-3" />
                            <span>{t('Stock')}</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Edit ${p.name}`}
                            onClick={() => setModal({ type: 'product', id: p.id })}
                            className="rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] p-1.5 text-[var(--qb-muted)] hover:border-[var(--qb-primary)] hover:text-[var(--qb-ink)]"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${p.name}`}
                            onClick={() =>
                              setModal({
                                type: 'confirm',
                                title: 'Delete product',
                                message: `Delete "${p.name} ${p.size}" from your inventory?`,
                                confirmLabel: 'Delete',
                                danger: true,
                                onConfirm: () => {
                                  deleteProduct(p.id);
                                  setModal(null);
                                },
                              })
                            }
                            className="rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] p-1.5 text-[var(--qb-muted)] hover:border-[var(--qb-bad)] hover:text-[var(--qb-bad)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
