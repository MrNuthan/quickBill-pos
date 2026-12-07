import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CreditCard,
  FileText,
  Plus,
  Search,
} from 'lucide-react';
import { dkey, formatINR, LOCALES } from '../i18n';
import { usePOS } from '../store/usePOSStore';
import { creditBook } from '../utils/pos';

export const CreditPage: React.FC = () => {
  const { state, lang, dayOpen, t, setModal, notify } = usePOS();
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);

  const book = useMemo(() => Object.values(creditBook(state)), [state]);
  const owing = useMemo(() => book.filter((e) => e.bal > 0.005), [book]);
  const totalDue = useMemo(
    () => owing.reduce((a, e) => a + e.bal, 0),
    [owing]
  );

  const todayKey = dkey(new Date().toISOString());
  const receivedToday = useMemo(
    () =>
      state.credits
        .filter((p) => p.kind !== 'old' && dkey(p.ts) === todayKey)
        .reduce((a, p) => a + p.amt, 0),
    [state.credits, todayKey]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return book
      .filter(
        (e) =>
          e.name.toLowerCase().includes(q) && (showAll || e.bal > 0.005)
      )
      .sort((a, b) => b.bal - a.bal);
  }, [book, search, showAll]);

  const handleReceive = (customerKey: string) => {
    if (!dayOpen) {
      notify('Open the day first');
      return;
    }
    setModal({ type: 'creditPay', customerKey });
  };

  return (
    <div className="space-y-5 pb-6">
      {/* Credit Summary KPIs */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4">
          <div className="text-xs font-medium text-[var(--qb-muted)]">
            {t('Total credit due')}
          </div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-[var(--qb-bad)]">
            {formatINR(totalDue, lang)}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4">
          <div className="text-xs font-medium text-[var(--qb-muted)]">
            {t('Customers who owe')}
          </div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-[var(--qb-ink)]">
            {owing.length}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4">
          <div className="text-xs font-medium text-[var(--qb-muted)]">
            {t('Received today')}
          </div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-[var(--qb-ok)]">
            {formatINR(receivedToday, lang)}
          </div>
        </div>
      </section>

      {/* Toolbar */}
      <section className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--qb-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Search customers…')}
            className="w-full rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] py-2.5 pl-10 pr-3.5 text-sm text-[var(--qb-ink)] placeholder:text-[var(--qb-muted)] focus:border-[var(--qb-gold)] focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowAll((s) => !s)}
          className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3.5 py-2.5 text-xs font-semibold text-[var(--qb-ink)] hover:bg-[var(--qb-surface-muted)] whitespace-nowrap"
        >
          {showAll ? t('Only customers who owe') : t('Show all customers')}
        </button>

        <button
          type="button"
          onClick={() => setModal({ type: 'oldBalance' })}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--qb-primary)] px-4 py-2.5 text-xs font-semibold text-[var(--qb-primary-ink)] hover:bg-[var(--qb-primary-hover)] whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>{t('Add old balance')}</span>
        </button>
      </section>

      {/* Customer Credit Ledger Table */}
      <section className="overflow-hidden rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)]">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 p-10 text-center text-sm text-[var(--qb-muted)]">
            <BookOpen className="h-8 w-8 opacity-40" />
            <p>
              No credit customers to show. Choose Credit while billing (with a customer name) or add an old balance.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--qb-border)] bg-[var(--qb-surface-muted)] text-xs font-semibold text-[var(--qb-muted)]">
                  <th className="px-5 py-3">{t('Customer')}</th>
                  <th className="px-4 py-3 text-right">{t('Billed')}</th>
                  <th className="px-4 py-3 text-right">{t('Received')}</th>
                  <th className="px-4 py-3 text-right">{t('Balance due')}</th>
                  <th className="px-4 py-3">{t('Last activity')}</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--qb-border)]">
                {filtered.map((entry) => (
                  <tr
                    key={entry.k}
                    className="transition-colors hover:bg-[var(--qb-surface-muted)]/50"
                  >
                    <td className="px-5 py-3 font-semibold text-[var(--qb-ink)]">
                      {entry.name}
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right text-[var(--qb-muted)]">
                      {formatINR(entry.billed, lang)}
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right text-[var(--qb-muted)]">
                      {formatINR(entry.paid, lang)}
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right font-bold">
                      <span
                        className={
                          entry.bal > 0.005
                            ? 'text-[var(--qb-bad)]'
                            : 'text-[var(--qb-ok)]'
                        }
                      >
                        {formatINR(entry.bal, lang)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--qb-muted)]">
                      {entry.last
                        ? new Date(entry.last).toLocaleDateString(LOCALES[lang], {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '–'}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {entry.bal > 0.005 && (
                          <button
                            type="button"
                            onClick={() => handleReceive(entry.k)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[var(--qb-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--qb-primary-ink)] hover:bg-[var(--qb-primary-hover)]"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            <span>{t('Receive payment')}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setModal({ type: 'creditStmt', customerKey: entry.k })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--qb-ink)] hover:border-[var(--qb-primary)]"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          <span>{t('Statement')}</span>
                        </button>
                      </div>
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
