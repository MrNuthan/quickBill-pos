import React from 'react';
import {
  AlertOctagon,
  BarChart3,
  CreditCard,
  PackagePlus,
  Plus,
  Receipt,
  Truck,
  Wallet,
} from 'lucide-react';
import { dkey, formatINR, formatINRCompact, formatTime, LOCALES } from '../i18n';
import { usePOS } from '../store/usePOSStore';
import {
  byMethod,
  creditBook,
  daySummary,
  lowLists,
  PM,
  productStatus,
  retAmt,
} from '../utils/pos';

export const DashboardPage: React.FC = () => {
  const {
    state,
    lang,
    dayOpen,
    t,
    setTab,
    openStockFiltered,
    setModal,
    requirePin,
    notify,
  } = usePOS();

  const todayKey = dkey(new Date().toISOString());
  const todayBills = state.bills.filter((b) => dkey(b.date) === todayKey);
  const todayRets = state.returns.filter((r) => dkey(r.ts) === todayKey);
  const netSales = todayBills.reduce((a, b) => a + b.total, 0) - retAmt(todayRets);
  const payMix = byMethod(todayBills, todayRets);

  const todayExpenses = (state.expenses || [])
    .filter((e) => dkey(e.ts) === todayKey)
    .reduce((a, e) => a + e.amt, 0);

  const drawerBalance =
    dayOpen && state.days[0] ? daySummary(state.days[0], state).expected : null;

  const creditTotal = Object.values(creditBook(state)).reduce(
    (a, e) => a + Math.max(0, e.bal),
    0
  );

  const { out, low } = lowLists(state.products);
  const inStockCount = state.products.length - out.length - low.length;
  const alertList = [...out, ...low];
  const stockValue = state.products.reduce((a, p) => a + p.stock * p.price, 0);

  // Last 7 days sales
  const days7: { key: string; label: string; value: number; bills: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const dt = new Date(Date.now() - i * 86400000);
    const k = dkey(dt.toISOString());
    const bs = state.bills.filter((b) => dkey(b.date) === k);
    const rs = state.returns.filter((r) => dkey(r.ts) === k);
    const v = bs.reduce((a, b) => a + b.total, 0) - retAmt(rs);
    days7.push({
      key: k,
      label: dt.toLocaleDateString(LOCALES[lang], { weekday: 'short' }),
      value: Math.max(0, v),
      bills: bs.length,
    });
  }
  const maxDaySales = Math.max(1, ...days7.map((d) => d.value));
  const maxPay = Math.max(1, ...PM.map((m) => Math.max(0, payMix[m] || 0)));
  const totalPayPositive = PM.reduce((a, m) => a + Math.max(0, payMix[m] || 0), 0);

  const handleBreakage = () => {
    if (!state.products.length) {
      notify('Add products first');
      return;
    }
    requirePin('Owner PIN needed to record breakage', () =>
      setModal({ type: 'breakage' })
    );
  };

  return (
    <div className="space-y-6 pb-6">
      {/* KPI Grid */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4">
          <div className="text-xs font-medium text-[var(--qb-muted)]">{t("Today's sales")}</div>
          <div className="mt-1.5 font-mono-num text-xl font-bold text-[var(--qb-ok)]">
            {formatINR(netSales, lang)}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4">
          <div className="text-xs font-medium text-[var(--qb-muted)]">{t('Bills generated')}</div>
          <div className="mt-1.5 font-mono-num text-xl font-bold text-[var(--qb-ink)]">
            {todayBills.length}
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            dayOpen
              ? requirePin('Owner PIN needed', () => setModal({ type: 'editOpenCash' }))
              : setModal({ type: 'openDay' })
          }
          className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4 text-left transition-colors hover:border-[var(--qb-gold)]"
        >
          <div className="text-xs font-medium text-[var(--qb-muted)]">{t('Cash drawer balance')}</div>
          <div className="mt-1.5 font-mono-num text-xl font-bold text-[var(--qb-ink)]">
            {drawerBalance !== null ? formatINR(drawerBalance, lang) : '–'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab('credit')}
          className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4 text-left transition-colors hover:border-[var(--qb-gold)]"
        >
          <div className="text-xs font-medium text-[var(--qb-muted)]">{t('Credit outstanding')}</div>
          <div
            className={`mt-1.5 font-mono-num text-xl font-bold ${
              creditTotal > 0 ? 'text-[var(--qb-bad)]' : 'text-[var(--qb-ink)]'
            }`}
          >
            {formatINR(creditTotal, lang)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab('stock')}
          className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4 text-left transition-colors hover:border-[var(--qb-gold)]"
        >
          <div className="text-xs font-medium text-[var(--qb-muted)]">{t('Stock valuation')}</div>
          <div className="mt-1.5 font-mono-num text-xl font-bold text-[var(--qb-ink)]">
            {formatINR(stockValue, lang)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => openStockFiltered(out.length ? 'out' : 'low')}
          className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4 text-left transition-colors hover:border-[var(--qb-gold)]"
        >
          <div className="text-xs font-medium text-[var(--qb-muted)]">{t('Low-stock alerts')}</div>
          <div
            className={`mt-1.5 font-mono-num text-xl font-bold ${
              alertList.length > 0 ? 'text-[var(--qb-warn)]' : 'text-[var(--qb-ok)]'
            }`}
          >
            {alertList.length}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setTab('exp')}
          className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4 text-left transition-colors hover:border-[var(--qb-gold)]"
        >
          <div className="text-xs font-medium text-[var(--qb-muted)]">{t("Today's expenses")}</div>
          <div className="mt-1.5 font-mono-num text-xl font-bold text-[var(--qb-ink)]">
            {formatINR(todayExpenses, lang)}
          </div>
        </button>
      </section>

      {/* Quick Actions */}
      <section>
        <div className="mb-2.5 text-xs font-semibold text-[var(--qb-muted)]">
          {t('Quick actions')}
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          <button
            type="button"
            onClick={() => setTab('bill')}
            className="flex items-center gap-2 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3 py-2.5 text-xs font-semibold text-[var(--qb-ink)] transition-colors hover:border-[var(--qb-primary)] hover:bg-[var(--qb-surface-muted)]"
          >
            <Receipt className="h-4 w-4 shrink-0 text-[var(--qb-gold)]" />
            <span className="truncate">{t('New bill')}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('buy')}
            className="flex items-center gap-2 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3 py-2.5 text-xs font-semibold text-[var(--qb-ink)] transition-colors hover:border-[var(--qb-primary)] hover:bg-[var(--qb-surface-muted)]"
          >
            <Truck className="h-4 w-4 shrink-0 text-[var(--qb-gold)]" />
            <span className="truncate">{t('Purchase entry')}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('credit')}
            className="flex items-center gap-2 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3 py-2.5 text-xs font-semibold text-[var(--qb-ink)] transition-colors hover:border-[var(--qb-primary)] hover:bg-[var(--qb-surface-muted)]"
          >
            <CreditCard className="h-4 w-4 shrink-0 text-[var(--qb-gold)]" />
            <span className="truncate">{t('Receive payment')}</span>
          </button>

          <button
            type="button"
            onClick={() => setModal({ type: 'product' })}
            className="flex items-center gap-2 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3 py-2.5 text-xs font-semibold text-[var(--qb-ink)] transition-colors hover:border-[var(--qb-primary)] hover:bg-[var(--qb-surface-muted)]"
          >
            <PackagePlus className="h-4 w-4 shrink-0 text-[var(--qb-gold)]" />
            <span className="truncate">{t('Add product')}</span>
          </button>

          <button
            type="button"
            onClick={handleBreakage}
            className="flex items-center gap-2 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3 py-2.5 text-xs font-semibold text-[var(--qb-ink)] transition-colors hover:border-[var(--qb-primary)] hover:bg-[var(--qb-surface-muted)]"
          >
            <AlertOctagon className="h-4 w-4 shrink-0 text-[var(--qb-bad)]" />
            <span className="truncate">{t('Record breakage')}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('exp')}
            className="flex items-center gap-2 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3 py-2.5 text-xs font-semibold text-[var(--qb-ink)] transition-colors hover:border-[var(--qb-primary)] hover:bg-[var(--qb-surface-muted)]"
          >
            <Plus className="h-4 w-4 shrink-0 text-[var(--qb-gold)]" />
            <span className="truncate">{t('Add expense')}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('rep')}
            className="flex items-center gap-2 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3 py-2.5 text-xs font-semibold text-[var(--qb-ink)] transition-colors hover:border-[var(--qb-primary)] hover:bg-[var(--qb-surface-muted)]"
          >
            <BarChart3 className="h-4 w-4 shrink-0 text-[var(--qb-gold)]" />
            <span className="truncate">{t('Open reports')}</span>
          </button>
        </div>
      </section>

      {/* Visualizations Row */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Last 7 Days Sales Chart */}
        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[var(--qb-ink)]">
                {t('Last 7 days sales')}
              </h3>
              <p className="text-xs text-[var(--qb-muted)]">
                Net daily revenue after returns
              </p>
            </div>
            <div className="font-mono-num text-xs font-semibold text-[var(--qb-muted)]">
              7d total: {formatINR(days7.reduce((a, d) => a + d.value, 0), lang)}
            </div>
          </div>

          <div className="flex h-48 items-end gap-2.5 pt-4 sm:gap-4">
            {days7.map((d) => {
              const pct = d.value > 0 ? Math.max(6, Math.round((d.value / maxDaySales) * 100)) : 2;
              const isToday = d.key === todayKey;
              return (
                <div
                  key={d.key}
                  title={`${d.label}: ${formatINR(d.value, lang)} (${d.bills} bills)`}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <span className="font-mono-num truncate text-[10px] font-medium text-[var(--qb-muted)]">
                    {d.value > 0 ? formatINRCompact(d.value, lang) : ''}
                  </span>
                  <div className="flex h-full w-full items-end justify-center">
                    <div
                      className="w-full max-w-[44px] rounded-t-md transition-opacity hover:opacity-90"
                      style={{
                        height: `${pct}%`,
                        backgroundColor: isToday ? 'var(--qb-gold)' : 'var(--qb-primary)',
                        opacity: d.value > 0 ? 1 : 0.2,
                      }}
                    />
                  </div>
                  <span
                    className={`text-xs ${
                      isToday ? 'font-bold text-[var(--qb-ink)]' : 'text-[var(--qb-muted)]'
                    }`}
                  >
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Payment Method Breakdown + Stock Availability */}
        <div className="flex flex-col gap-5 lg:col-span-5">
          {/* Payment Methods */}
          <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-5">
            <h3 className="mb-3.5 text-sm font-bold text-[var(--qb-ink)]">
              {t('Sales by payment method')}
            </h3>
            <div className="space-y-3">
              {PM.map((m) => {
                const val = payMix[m] || 0;
                const widthPct = val > 0 ? Math.max(3, (val / maxPay) * 100) : 0;
                const share = totalPayPositive > 0 && val > 0 ? Math.round((val / totalPayPositive) * 100) : 0;
                return (
                  <div key={m} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--qb-ink)]">
                        {t(m)}
                        {share > 0 && (
                          <span className="ml-1.5 font-normal text-[var(--qb-muted)]">
                            {share}%
                          </span>
                        )}
                      </span>
                      <span className="font-mono-num font-semibold text-[var(--qb-ink)]">
                        {formatINR(val, lang)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--qb-surface-muted)]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor:
                            m === 'Cash'
                              ? 'var(--qb-ok)'
                              : m === 'Credit'
                              ? 'var(--qb-gold)'
                              : 'var(--qb-primary)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Stock Availability Overview */}
          <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--qb-ink)]">
                {t('Stock availability overview')}
              </h3>
              <span className="font-mono-num text-xs text-[var(--qb-muted)]">
                {state.products.length} {t('Brands')}
              </span>
            </div>
            {state.products.length === 0 ? (
              <p className="text-xs text-[var(--qb-muted)]">
                No products in catalog yet.
              </p>
            ) : (
              <>
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--qb-surface-muted)]">
                  {inStockCount > 0 && (
                    <div
                      style={{
                        width: `${(inStockCount / state.products.length) * 100}%`,
                        backgroundColor: 'var(--qb-ok)',
                      }}
                    />
                  )}
                  {low.length > 0 && (
                    <div
                      style={{
                        width: `${(low.length / state.products.length) * 100}%`,
                        backgroundColor: 'var(--qb-warn)',
                      }}
                    />
                  )}
                  {out.length > 0 && (
                    <div
                      style={{
                        width: `${(out.length / state.products.length) * 100}%`,
                        backgroundColor: 'var(--qb-bad)',
                      }}
                    />
                  )}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => openStockFiltered('all')}
                    className="font-medium text-[var(--qb-ok)] hover:underline"
                  >
                    {t('In stock')}: <span className="font-mono-num font-bold">{inStockCount}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openStockFiltered('low')}
                    className="font-medium text-[var(--qb-warn)] hover:underline"
                  >
                    {t('Running low')}: <span className="font-mono-num font-bold">{low.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openStockFiltered('out')}
                    className="font-medium text-[var(--qb-bad)] hover:underline"
                  >
                    {t('Out of stock')}: <span className="font-mono-num font-bold">{out.length}</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Bottom Tables: Low Stock & Recent Sales Activity */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)]">
          <div className="flex items-center justify-between border-b border-[var(--qb-border)] px-5 py-3.5">
            <h3 className="text-sm font-bold text-[var(--qb-ink)]">{t('Low-stock alerts')}</h3>
            <button
              type="button"
              onClick={() => openStockFiltered(out.length ? 'out' : 'low')}
              className="text-xs font-semibold text-[var(--qb-gold)] hover:underline"
            >
              {t('Stock')}
            </button>
          </div>
          {alertList.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--qb-muted)]">
              All products are above their low-stock alert threshold.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--qb-border)] text-xs font-semibold text-[var(--qb-muted)]">
                    <th className="px-5 py-2.5">{t('Brand name')}</th>
                    <th className="px-4 py-2.5 text-right">{t('Stock')}</th>
                    <th className="px-5 py-2.5 text-right">{t('Status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--qb-border)]">
                  {alertList.slice(0, 8).map((p) => {
                    const st = productStatus(p);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setModal({ type: 'product', id: p.id })}
                        className="cursor-pointer transition-colors hover:bg-[var(--qb-surface-muted)]/60"
                      >
                        <td className="px-5 py-2.5">
                          <div className="font-semibold text-[var(--qb-ink)]">{p.name}</div>
                          <div className="text-xs text-[var(--qb-muted)]">
                            {p.size} · {t(p.cat)}
                          </div>
                        </td>
                        <td className="font-mono-num px-4 py-2.5 text-right font-bold">
                          {p.stock}
                        </td>
                        <td className="px-5 py-2.5 text-right text-xs font-semibold">
                          <span
                            className={
                              st.code === 'out'
                                ? 'text-[var(--qb-bad)]'
                                : 'text-[var(--qb-warn)]'
                            }
                          >
                            {t(st.label)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)]">
          <div className="flex items-center justify-between border-b border-[var(--qb-border)] px-5 py-3.5">
            <h3 className="text-sm font-bold text-[var(--qb-ink)]">
              {t('Recent sales activity')}
            </h3>
            <button
              type="button"
              onClick={() => setTab('sales')}
              className="text-xs font-semibold text-[var(--qb-gold)] hover:underline"
            >
              {t('Sales')}
            </button>
          </div>
          {state.bills.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--qb-muted)]">
              No sales recorded yet. Complete a bill in the Billing tab.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--qb-border)] text-xs font-semibold text-[var(--qb-muted)]">
                    <th className="px-5 py-2.5">{t('Bill')}</th>
                    <th className="px-4 py-2.5">{t('Customer')}</th>
                    <th className="px-4 py-2.5">{t('Paid by')}</th>
                    <th className="px-5 py-2.5 text-right">{t('Total')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--qb-border)]">
                  {state.bills.slice(0, 8).map((b) => (
                    <tr
                      key={b.no}
                      onClick={() => setModal({ type: 'receipt', bill: b })}
                      className="cursor-pointer transition-colors hover:bg-[var(--qb-surface-muted)]/60"
                    >
                      <td className="px-5 py-2.5">
                        <div className="font-mono-num font-semibold text-[var(--qb-ink)]">
                          #{b.no}
                        </div>
                        <div className="text-xs text-[var(--qb-muted)]">
                          {formatTime(b.date, lang)}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-medium text-[var(--qb-ink)]">{b.cust}</td>
                      <td className="px-4 py-2.5 text-xs text-[var(--qb-muted)]">{b.pay}</td>
                      <td className="font-mono-num px-5 py-2.5 text-right font-bold text-[var(--qb-ink)]">
                        {formatINR(b.total, lang)}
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
