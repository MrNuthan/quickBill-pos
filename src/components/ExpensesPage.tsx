import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, Wallet } from 'lucide-react';
import { dkey, formatDateTime, formatINR } from '../i18n';
import { usePOS } from '../store/usePOSStore';
import type { ExpenseCategory, ExpensePaymentMethod } from '../types';
import { EXP_CATS, EXP_MODES } from '../utils/pos';

export const ExpensesPage: React.FC = () => {
  const { state, lang, t, addExpense, deleteExpense, setModal } = usePOS();

  const [amt, setAmt] = useState('');
  const [cat, setCat] = useState<ExpenseCategory>('Ice / Supplies');
  const [mode, setMode] = useState<ExpensePaymentMethod>('Cash');
  const [dateTime, setDateTime] = useState(() => {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000;
    return new Date(now.getTime() - offset).toISOString().slice(0, 16);
  });
  const [note, setNote] = useState('');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'All' | ExpenseCategory>('All');

  const expenses = state.expenses || [];
  const todayKey = dkey(new Date().toISOString());
  const monthPrefix = todayKey.slice(0, 7);

  const todayTotal = useMemo(
    () =>
      expenses
        .filter((e) => dkey(e.ts) === todayKey)
        .reduce((a, e) => a + e.amt, 0),
    [expenses, todayKey]
  );

  const todayCash = useMemo(
    () =>
      expenses
        .filter((e) => dkey(e.ts) === todayKey && e.mode === 'Cash')
        .reduce((a, e) => a + e.amt, 0),
    [expenses, todayKey]
  );

  const monthTotal = useMemo(
    () =>
      expenses
        .filter((e) => dkey(e.ts).startsWith(monthPrefix))
        .reduce((a, e) => a + e.amt, 0),
    [expenses, monthPrefix]
  );

  const allTotal = useMemo(
    () => expenses.reduce((a, e) => a + e.amt, 0),
    [expenses]
  );

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of expenses) {
      map[e.cat] = (map[e.cat] || 0) + e.amt;
    }
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  const maxCatVal = Math.max(1, ...categoryBreakdown.map(([, v]) => v));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((e) => {
      if (catFilter !== 'All' && e.cat !== catFilter) return false;
      if (!q) return true;
      return `${e.cat} ${e.mode} ${e.note}`.toLowerCase().includes(q);
    });
  }, [expenses, catFilter, search]);

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const numeric = Number(amt);
    const iso = dateTime ? new Date(dateTime).toISOString() : new Date().toISOString();
    if (addExpense(numeric, cat, mode, note, iso)) {
      setAmt('');
      setNote('');
      const now = new Date();
      const offset = now.getTimezoneOffset() * 60000;
      setDateTime(new Date(now.getTime() - offset).toISOString().slice(0, 16));
    }
  };

  return (
    <div className="space-y-6 pb-6">
      {/* KPI Strip */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4">
          <div className="text-xs font-medium text-[var(--qb-muted)]">
            {t("Today's expenses")}
          </div>
          <div className="mt-1 font-mono-num text-xl font-bold text-[var(--qb-bad)]">
            {formatINR(todayTotal, lang)}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4">
          <div className="text-xs font-medium text-[var(--qb-muted)]">
            {t('Cash expenses')} ({t('Today')})
          </div>
          <div className="mt-1 font-mono-num text-xl font-bold text-[var(--qb-ink)]">
            {formatINR(todayCash, lang)}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4">
          <div className="text-xs font-medium text-[var(--qb-muted)]">
            {t('Monthly expenses')}
          </div>
          <div className="mt-1 font-mono-num text-xl font-bold text-[var(--qb-ink)]">
            {formatINR(monthTotal, lang)}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4">
          <div className="text-xs font-medium text-[var(--qb-muted)]">
            {t('Total expenses')}
          </div>
          <div className="mt-1 font-mono-num text-xl font-bold text-[var(--qb-ink)]">
            {formatINR(allTotal, lang)}
          </div>
        </div>
      </section>

      {/* Form + Breakdown */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-5 lg:col-span-5"
        >
          <h3 className="text-base font-bold text-[var(--qb-ink)]">
            {t('Add expense')}
          </h3>
          <p className="mt-0.5 text-xs text-[var(--qb-muted)]">
            Cash expenses recorded today are automatically factored into your expected cash drawer closing balance.
          </p>

          <div className="mt-4 space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="exp-amt"
                  className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]"
                >
                  {t('Amount')} (₹) *
                </label>
                <input
                  id="exp-amt"
                  type="number"
                  min={0}
                  step="any"
                  required
                  value={amt}
                  onChange={(e) => setAmt(e.target.value)}
                  placeholder="0.00"
                  className="font-mono-num w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm font-bold text-[var(--qb-ink)] focus:border-[var(--qb-gold)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="exp-mode"
                  className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]"
                >
                  {t('Paid by')}
                </label>
                <select
                  id="exp-mode"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as ExpensePaymentMethod)}
                  className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm text-[var(--qb-ink)] focus:border-[var(--qb-gold)] focus:outline-none"
                >
                  {EXP_MODES.map((m) => (
                    <option key={m} value={m}>
                      {t(m)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="exp-cat"
                  className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]"
                >
                  {t('Category')}
                </label>
                <select
                  id="exp-cat"
                  value={cat}
                  onChange={(e) => setCat(e.target.value as ExpenseCategory)}
                  className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm text-[var(--qb-ink)] focus:border-[var(--qb-gold)] focus:outline-none"
                >
                  {EXP_CATS.map((c) => (
                    <option key={c} value={c}>
                      {t(c)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="exp-dt"
                  className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]"
                >
                  {t('Date')} &amp; {t('Time')}
                </label>
                <input
                  id="exp-dt"
                  type="datetime-local"
                  value={dateTime}
                  onChange={(e) => setDateTime(e.target.value)}
                  className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm text-[var(--qb-ink)] focus:border-[var(--qb-gold)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="exp-note"
                className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]"
              >
                {t('Notes (optional)')}
              </label>
              <input
                id="exp-note"
                type="text"
                maxLength={100}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Vendor, staff member, or detail"
                className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm text-[var(--qb-ink)] focus:border-[var(--qb-gold)] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--qb-primary)] px-4 py-2.5 text-sm font-bold text-[var(--qb-primary-ink)] hover:bg-[var(--qb-primary-hover)]"
            >
              <Plus className="h-4 w-4" />
              <span>{t('Add expense')}</span>
            </button>
          </div>
        </form>

        {/* Category Breakdown */}
        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--qb-ink)]">
              {t('Expense Category Breakdown')}
            </h3>
            <span className="font-mono-num text-xs text-[var(--qb-muted)]">
              {expenses.length} entries
            </span>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center gap-2 text-center text-xs text-[var(--qb-muted)]">
              <Wallet className="h-7 w-7 opacity-40" />
              <span>Record your first shop expense to view category totals here.</span>
            </div>
          ) : (
            <div className="space-y-3.5">
              {categoryBreakdown.map(([c, val]) => {
                const share = allTotal > 0 ? Math.round((val / allTotal) * 100) : 0;
                return (
                  <div key={c} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--qb-ink)]">
                        {t(c)}{' '}
                        <span className="font-normal text-[var(--qb-muted)]">
                          {share}%
                        </span>
                      </span>
                      <span className="font-mono-num font-bold text-[var(--qb-ink)]">
                        {formatINR(val, lang)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--qb-surface-muted)]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(4, (val / maxCatVal) * 100)}%`,
                          backgroundColor: 'var(--qb-primary)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Expense History */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h3 className="text-sm font-bold text-[var(--qb-ink)]">
            {t('Expense History')}
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--qb-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search notes or category…"
                className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--qb-ink)] focus:border-[var(--qb-gold)] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter category"
              value={catFilter}
              onChange={(e) =>
                setCatFilter(e.target.value as 'All' | ExpenseCategory)
              }
              className="rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--qb-ink)]"
            >
              <option value="All">{t('All')}</option>
              {EXP_CATS.map((c) => (
                <option key={c} value={c}>
                  {t(c)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)]">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--qb-muted)]">
              No expenses recorded matching this filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--qb-border)] bg-[var(--qb-surface-muted)] text-xs font-semibold text-[var(--qb-muted)]">
                    <th className="px-4 py-3">{t('Date')} &amp; {t('Time')}</th>
                    <th className="px-3 py-3">{t('Category')}</th>
                    <th className="px-3 py-3">{t('Paid by')}</th>
                    <th className="px-3 py-3">Notes</th>
                    <th className="px-4 py-3 text-right">{t('Amount')}</th>
                    <th className="w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--qb-border)]">
                  {filtered.map((ex) => (
                    <tr
                      key={ex.id}
                      className="transition-colors hover:bg-[var(--qb-surface-muted)]/50"
                    >
                      <td className="px-4 py-3 text-xs text-[var(--qb-muted)] whitespace-nowrap">
                        {formatDateTime(ex.ts, lang)}
                      </td>
                      <td className="px-3 py-3 font-semibold text-[var(--qb-ink)]">
                        {t(ex.cat)}
                      </td>
                      <td className="px-3 py-3 text-xs text-[var(--qb-muted)]">
                        {t(ex.mode)}
                      </td>
                      <td className="px-3 py-3 text-xs text-[var(--qb-muted)]">
                        {ex.note || '–'}
                      </td>
                      <td className="font-mono-num px-4 py-3 text-right font-bold text-[var(--qb-bad)]">
                        {formatINR(ex.amt, lang)}
                      </td>
                      <td className="pr-3 py-3 text-right">
                        <button
                          type="button"
                          aria-label="Delete expense"
                          onClick={() =>
                            setModal({
                              type: 'confirm',
                              title: 'Delete expense',
                              message: `Remove ${t(ex.cat)} expense of ${formatINR(ex.amt, lang)}?`,
                              confirmLabel: 'Delete',
                              danger: true,
                              onConfirm: () => {
                                deleteExpense(ex.id);
                                setModal(null);
                              },
                            })
                          }
                          className="rounded p-1.5 text-[var(--qb-muted)] hover:bg-[var(--qb-bad-bg)] hover:text-[var(--qb-bad)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
