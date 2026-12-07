import React, { useMemo, useState } from 'react';
import {
  Banknote,
  BookOpen,
  CreditCard,
  Eye,
  RotateCcw,
  Search,
  Smartphone,
  X,
} from 'lucide-react';
import { dkey, dlabel, formatDateTime, formatINR } from '../i18n';
import { usePOS } from '../store/usePOSStore';
import type { Bill, PaymentMethod } from '../types';
import { billState, byMethod, PM, retAmt } from '../utils/pos';

const PM_ICONS: Record<PaymentMethod, React.ComponentType<{ className?: string }>> = {
  Cash: Banknote,
  UPI: Smartphone,
  Card: CreditCard,
  Credit: BookOpen,
};

export const SalesPage: React.FC = () => {
  const { state, lang, dayOpen, t, setModal, requirePin, notify } = usePOS();

  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [payFilter, setPayFilter] = useState<'All' | PaymentMethod>('All');
  const [limit, setLimit] = useState(100);

  const todayKey = dkey(new Date().toISOString());
  const todayBills = useMemo(
    () => state.bills.filter((b) => dkey(b.date) === todayKey),
    [state.bills, todayKey]
  );
  const todayRets = useMemo(
    () => state.returns.filter((r) => dkey(r.ts) === todayKey),
    [state.returns, todayKey]
  );

  const todaySalesNet =
    todayBills.reduce((a, b) => a + b.total, 0) - retAmt(todayRets);
  const allTimeSalesNet =
    state.bills.reduce((a, b) => a + b.total, 0) - retAmt(state.returns);
  const todayByPay = useMemo(
    () => byMethod(todayBills, todayRets),
    [todayBills, todayRets]
  );

  const dayRows = useMemo(() => {
    const map: Record<string, Bill[]> = {};
    for (const b of state.bills) {
      const k = dkey(b.date);
      (map[k] = map[k] || []).push(b);
    }
    for (const r of state.returns) {
      const k = dkey(r.ts);
      map[k] = map[k] || [];
    }
    return Object.keys(map)
      .sort()
      .reverse()
      .map((k) => {
        const bs = map[k];
        const rr = state.returns.filter((r) => dkey(r.ts) === k);
        const mm = byMethod(bs, rr);
        const total = bs.reduce((a, b) => a + b.total, 0) - retAmt(rr);
        return { key: k, bills: bs.length, mm, total };
      });
  }, [state.bills, state.returns]);

  const filteredBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.bills.filter((b) => {
      if (selectedDay && dkey(b.date) !== selectedDay) return false;
      if (payFilter !== 'All') {
        const hasMode = (b.parts || [{ m: b.pay as PaymentMethod, amt: b.total }]).some(
          (p) => p.m === payFilter && p.amt > 0
        );
        if (!hasMode) return false;
      }
      if (!q) return true;
      const itemsText = b.items.map((i) => i.name).join(' ');
      return `#${b.no} ${b.cust} ${b.pay} ${itemsText}`.toLowerCase().includes(q);
    });
  }, [state.bills, selectedDay, payFilter, search]);

  const shownBills = filteredBills.slice(0, limit);

  const handleReturn = (billNo: number) => {
    if (!dayOpen) {
      notify('Open the day first');
      return;
    }
    requirePin('Owner PIN needed to cancel or return a bill', () =>
      setModal({ type: 'returnBill', billNo })
    );
  };

  return (
    <div className="space-y-6 pb-6">
      {/* Top Stats */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4">
          <div className="text-xs font-medium text-[var(--qb-muted)]">
            {t("Today's sales")}
          </div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-[var(--qb-ok)]">
            {formatINR(todaySalesNet, lang)}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4">
          <div className="text-xs font-medium text-[var(--qb-muted)]">
            {t('Bills today')}
          </div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-[var(--qb-ink)]">
            {todayBills.length}
          </div>
        </div>
        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4">
          <div className="text-xs font-medium text-[var(--qb-muted)]">
            {t('All-time sales')}
          </div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-[var(--qb-ink)]">
            {formatINR(allTimeSalesNet, lang)}
          </div>
        </div>
      </section>

      {/* Today by Payment Method */}
      <section>
        <h3 className="mb-2.5 text-sm font-bold text-[var(--qb-ink)]">
          {t('Today by payment method')}
        </h3>
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          {PM.map((m) => {
            const Icon = PM_ICONS[m];
            return (
              <div
                key={m}
                className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--qb-muted)]">
                    {t(m)}
                  </span>
                  <Icon className="h-4 w-4 text-[var(--qb-gold)]" />
                </div>
                <div className="mt-2 font-mono-num text-lg font-bold text-[var(--qb-ink)]">
                  {formatINR(todayByPay[m] || 0, lang)}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sales Per Day */}
      <section className="overflow-hidden rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)]">
        <div className="flex items-center justify-between border-b border-[var(--qb-border)] px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-[var(--qb-ink)]">
              {t('Sales per day')}
            </h3>
            <p className="text-xs text-[var(--qb-muted)]">
              Select a day to filter bills below
            </p>
          </div>
          {selectedDay && (
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--qb-border)] px-2.5 py-1 text-xs font-semibold text-[var(--qb-ink)] hover:bg-[var(--qb-surface-muted)]"
            >
              <X className="h-3.5 w-3.5" />
              <span>{t('Show all bills')}</span>
            </button>
          )}
        </div>

        {dayRows.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--qb-muted)]">
            No sales yet. Complete your first bill in the Billing tab.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--qb-border)] bg-[var(--qb-surface-muted)] text-xs font-semibold text-[var(--qb-muted)]">
                  <th className="px-5 py-3">{t('Date')}</th>
                  <th className="px-3 py-3 text-right">{t('Bills')}</th>
                  {PM.map((m) => (
                    <th key={m} className="px-3 py-3 text-right">
                      {t(m)}
                    </th>
                  ))}
                  <th className="px-5 py-3 text-right">{t('Total')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--qb-border)]">
                {dayRows.map((row) => {
                  const active = selectedDay === row.key;
                  return (
                    <tr
                      key={row.key}
                      onClick={() =>
                        setSelectedDay(active ? null : row.key)
                      }
                      className={`cursor-pointer transition-colors ${
                        active
                          ? 'bg-[var(--qb-gold-soft)]'
                          : 'hover:bg-[var(--qb-surface-muted)]/60'
                      }`}
                    >
                      <td className="px-5 py-3 font-semibold text-[var(--qb-ink)]">
                        {dlabel(row.key, lang)}
                        {row.key === todayKey && (
                          <span className="ml-2 text-xs font-semibold text-[var(--qb-ok)]">
                            · {t('Today')}
                          </span>
                        )}
                      </td>
                      <td className="font-mono-num px-3 py-3 text-right">
                        {row.bills}
                      </td>
                      {PM.map((m) => (
                        <td
                          key={m}
                          className="font-mono-num px-3 py-3 text-right text-xs text-[var(--qb-muted)]"
                        >
                          {formatINR(row.mm[m] || 0, lang)}
                        </td>
                      ))}
                      <td className="font-mono-num px-5 py-3 text-right font-bold text-[var(--qb-ink)]">
                        {formatINR(row.total, lang)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Bills Transaction History */}
      {state.bills.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <h3 className="text-sm font-bold text-[var(--qb-ink)]">
              {selectedDay
                ? `Bills on ${dlabel(selectedDay, lang)}`
                : t('All bills')}{' '}
              <span className="font-mono-num font-normal text-[var(--qb-muted)]">
                ({filteredBills.length})
              </span>
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--qb-muted)]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Bill #, customer, product…"
                  className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--qb-ink)] placeholder:text-[var(--qb-muted)] focus:border-[var(--qb-gold)] focus:outline-none"
                />
              </div>

              <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface-muted)] p-0.5">
                {(['All', ...PM] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPayFilter(m)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                      payFilter === m
                        ? 'bg-[var(--qb-surface)] text-[var(--qb-ink)] shadow-xs'
                        : 'text-[var(--qb-muted)] hover:text-[var(--qb-ink)]'
                    }`}
                  >
                    {t(m)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--qb-border)] bg-[var(--qb-surface-muted)] text-xs font-semibold text-[var(--qb-muted)]">
                    <th className="px-4 py-3">{t('Bill')}</th>
                    <th className="px-3 py-3">{t('Time')}</th>
                    <th className="px-3 py-3">{t('Customer')}</th>
                    <th className="px-3 py-3">Items</th>
                    <th className="px-3 py-3">{t('Paid by')}</th>
                    <th className="px-3 py-3 text-right">{t('Total')}</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--qb-border)]">
                  {shownBills.map((b) => {
                    const st = billState(b, state.returns);
                    const returnedSum = retAmt(
                      state.returns.filter((r) => r.no === b.no)
                    );
                    const qtySum = b.items.reduce((a, i) => a + i.qty, 0);
                    return (
                      <tr
                        key={b.no}
                        className="transition-colors hover:bg-[var(--qb-surface-muted)]/50"
                      >
                        <td className="font-mono-num px-4 py-3 font-bold text-[var(--qb-ink)]">
                          #{b.no}
                        </td>
                        <td className="px-3 py-3 text-xs text-[var(--qb-muted)] whitespace-nowrap">
                          {formatDateTime(b.date, lang)}
                        </td>
                        <td className="px-3 py-3 font-medium text-[var(--qb-ink)]">
                          {b.cust}
                        </td>
                        <td className="max-w-[220px] truncate px-3 py-3 text-xs text-[var(--qb-muted)]">
                          {qtySum} btl · {b.items.map((i) => i.name).join(', ')}
                        </td>
                        <td className="px-3 py-3 text-xs text-[var(--qb-muted)]">
                          {(b.parts || [{ m: b.pay as PaymentMethod, amt: b.total }])
                            .map((x) => `${t(x.m)} ${formatINR(x.amt, lang)}`)
                            .join(' + ')}
                        </td>
                        <td className="font-mono-num px-3 py-3 text-right">
                          <div className="font-bold text-[var(--qb-ink)]">
                            {formatINR(b.total, lang)}
                          </div>
                          {st && (
                            <div className="text-[11px] font-semibold text-[var(--qb-bad)]">
                              {st === 'cancelled'
                                ? t('Cancelled')
                                : t('Returned')}{' '}
                              −{formatINR(returnedSum, lang)}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setModal({ type: 'receipt', bill: b })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--qb-ink)] hover:border-[var(--qb-primary)]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>{t('View')}</span>
                            </button>
                            {st !== 'cancelled' && (
                              <button
                                type="button"
                                onClick={() => handleReturn(b.no)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--qb-bad)] hover:border-[var(--qb-bad)]"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>{t('Return')}</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {filteredBills.length > limit && (
            <button
              type="button"
              onClick={() => setLimit((l) => l + 100)}
              className="w-full rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] py-2.5 text-xs font-semibold text-[var(--qb-ink)] hover:bg-[var(--qb-surface-muted)]"
            >
              Show older bills ({filteredBills.length - limit} more)
            </button>
          )}
        </section>
      )}
    </div>
  );
};
