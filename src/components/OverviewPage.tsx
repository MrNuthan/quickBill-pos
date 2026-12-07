import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CreditCard,
  LayoutDashboard,
  Package,
  PackagePlus,
  Plus,
  Receipt,
  Settings,
  Sparkles,
  TrendingUp,
  Truck,
  Wallet,
} from 'lucide-react';
import { dkey, formatINR, formatTime } from '../i18n';
import { usePOS } from '../store/usePOSStore';
import type { NavTab } from '../types';
import {
  creditBook,
  daySummary,
  lowLists,
  productStatus,
  retAmt,
  shopDisplayName,
} from '../utils/pos';

export const OverviewPage: React.FC = () => {
  const {
    state,
    lang,
    dayOpen,
    t,
    setTab,
    openStockFiltered,
    setModal,
    requirePin,
    loadSampleBrands,
  } = usePOS();

  const todayKey = dkey(new Date().toISOString());
  const todayBills = state.bills.filter((b) => dkey(b.date) === todayKey);
  const todayReturns = state.returns.filter((r) => dkey(r.ts) === todayKey);
  const todaySalesNet =
    todayBills.reduce((a, b) => a + b.total, 0) - retAmt(todayReturns);
  const todayExpenses = (state.expenses || [])
    .filter((e) => dkey(e.ts) === todayKey)
    .reduce((a, e) => a + e.amt, 0);

  const stockValue = state.products.reduce((a, p) => a + p.stock * p.price, 0);
  const totalBottles = state.products.reduce((a, p) => a + p.stock, 0);
  const { out, low } = lowLists(state.products);
  const alertItems = [...out, ...low];

  const credits = Object.values(creditBook(state));
  const outstandingCredit = credits.reduce((a, c) => a + Math.max(0, c.bal), 0);
  const owingCount = credits.filter((c) => c.bal > 0.005).length;

  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const shopName = shopDisplayName(state);
  const currentDay = state.days[0];
  const openSummary = dayOpen && currentDay ? daySummary(currentDay, state) : null;

  const modules: {
    id: NavTab;
    title: string;
    desc: string;
    meta: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'home',
      title: 'Dashboard',
      desc: 'Sales charts, payment mix, cash drawer balance, and daily performance.',
      meta: openSummary ? `Drawer ${formatINR(openSummary.expected, lang)}` : t('Day closed'),
      icon: LayoutDashboard,
    },
    {
      id: 'bill',
      title: 'Billing',
      desc: 'Fast barcode POS counter with multi-bill slots, split pay, and receipts.',
      meta: `${state.slots.filter((s) => s.cart.length > 0).length} open bills`,
      icon: Receipt,
    },
    {
      id: 'stock',
      title: 'Stock Management',
      desc: 'Track brands, bottle sizes, MRP, cost prices, barcodes, and alerts.',
      meta: `${state.products.length} brands · ${totalBottles} bottles`,
      icon: Package,
    },
    {
      id: 'buy',
      title: 'Purchase Management',
      desc: 'Log KSBCL or supplier invoices, cost per bottle, and instant restock.',
      meta: `${state.purchases.length} recorded invoices`,
      icon: Truck,
    },
    {
      id: 'credit',
      title: 'Credit Management',
      desc: 'Manage customer udhari ledgers, receive payments, and print statements.',
      meta: `${owingCount} customers owing`,
      icon: BookOpen,
    },
    {
      id: 'sales',
      title: 'Sales Management',
      desc: 'Inspect bill history, reprint receipts, and process returns or refunds.',
      meta: `${state.bills.length} total bills`,
      icon: TrendingUp,
    },
    {
      id: 'exp',
      title: 'Expenses',
      desc: 'Record daily cash or digital shop expenses by category and notes.',
      meta: `${formatINR(todayExpenses, lang)} today`,
      icon: Wallet,
    },
    {
      id: 'rep',
      title: 'Reports & Analytics',
      desc: 'Daily sales, item-wise, profit, inventory, credit, and cash closing sheets.',
      meta: 'CSV export & Print',
      icon: BarChart3,
    },
  ];

  const handleLoadSample = () => {
    if (state.products.length === 0) {
      loadSampleBrands();
      return;
    }
    setModal({
      type: 'confirm',
      title: 'Load sample brands',
      message:
        'Replace all current products and bills with the demo sample brands?',
      confirmLabel: 'Load sample brands',
      danger: true,
      onConfirm: () => {
        loadSampleBrands();
        setModal(null);
      },
    });
  };

  return (
    <div className="space-y-7 pb-6">
      {/* Welcome Banner */}
      <section
        className="relative overflow-hidden rounded-xl border border-[var(--qb-border)] p-6 sm:p-8"
        style={{
          background:
            'linear-gradient(125deg, var(--qb-sidebar) 0%, var(--qb-sidebar-deep) 100%)',
          color: '#FFFFFF',
        }}
      >
        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-white/75">
              <span>{t(greeting)}</span>
              <span aria-hidden="true">·</span>
              <span>
                {dayOpen && currentDay
                  ? `${t('Day open')} since ${formatTime(currentDay.openedAt, lang)}`
                  : t('Day closed')}
              </span>
              {state.shop.lic && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Lic. {state.shop.lic}</span>
                </>
              )}
            </div>

            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl text-balance">
              {shopName}
            </h2>

            <p className="max-w-xl text-sm leading-relaxed text-white/80">
              {state.shop.addr
                ? `${state.shop.addr} — `
                : ''}
              Manage counter billing, bottle inventory, supplier purchases, customer credit ledgers, daily expenses, and closing reports from one workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setTab('bill')}
              className="inline-flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-bold shadow-sm transition-transform hover:brightness-105 active:scale-[0.98] whitespace-nowrap"
              style={{
                backgroundColor: 'var(--qb-sidebar-accent)',
                color: '#221407',
              }}
            >
              <Receipt className="h-4 w-4" />
              <span>{t('Start Billing')}</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setTab('home')}
              className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/18 whitespace-nowrap"
            >
              <LayoutDashboard className="h-4 w-4" />
              <span>{t('Open Dashboard')}</span>
            </button>
          </div>
        </div>

        {/* Helpful first-run strip when shop profile or inventory is empty */}
        {(!state.shop.name.trim() || state.products.length === 0) && (
          <div className="relative z-10 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4 text-xs text-white/85">
            <span>
              {state.products.length === 0
                ? 'Your inventory is empty. Add your first bottle brand or load sample liquor brands to explore all billing and reporting features.'
                : 'Personalize your shop name, licence number, and owner PIN for receipts and day reports.'}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {state.products.length === 0 && (
                <button
                  type="button"
                  onClick={handleLoadSample}
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/25 bg-white/12 px-3 py-1.5 font-semibold text-white hover:bg-white/20"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t('Load sample brands (demo)')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  requirePin('Owner PIN needed for Settings', () =>
                    setModal({ type: 'settings', firstSetup: true })
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-md border border-white/25 bg-white/12 px-3 py-1.5 font-semibold text-white hover:bg-white/20"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>{t('Shop settings')}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Business Overview KPIs (6 real data-driven metrics) */}
      <section aria-labelledby="overview-metrics-heading">
        <div className="mb-3 flex items-center justify-between">
          <h3
            id="overview-metrics-heading"
            className="text-sm font-semibold text-[var(--qb-muted)]"
          >
            {t('Business Overview')}
          </h3>
          <span className="text-xs text-[var(--qb-muted)]">
            {t('Today')} · {new Date().toLocaleDateString()}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <button
            type="button"
            onClick={() => setTab('sales')}
            className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4 text-left transition-colors hover:border-[var(--qb-gold)]"
          >
            <div className="text-xs font-medium text-[var(--qb-muted)]">
              {t("Today's total sales")}
            </div>
            <div className="mt-1.5 font-mono-num text-xl font-bold text-[var(--qb-ok)]">
              {formatINR(todaySalesNet, lang)}
            </div>
            <div className="mt-1 text-xs text-[var(--qb-muted)]">
              {todayReturns.length > 0
                ? `${todayReturns.length} returns adjusted`
                : 'Net after returns'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTab('sales')}
            className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4 text-left transition-colors hover:border-[var(--qb-gold)]"
          >
            <div className="text-xs font-medium text-[var(--qb-muted)]">
              {t('Bills generated')}
            </div>
            <div className="mt-1.5 font-mono-num text-xl font-bold text-[var(--qb-ink)]">
              {todayBills.length}
            </div>
            <div className="mt-1 text-xs text-[var(--qb-muted)]">
              {state.bills.length} all-time bills
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTab('stock')}
            className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4 text-left transition-colors hover:border-[var(--qb-gold)]"
          >
            <div className="text-xs font-medium text-[var(--qb-muted)]">
              {t('Total stock value')}
            </div>
            <div className="mt-1.5 font-mono-num text-xl font-bold text-[var(--qb-ink)]">
              {formatINR(stockValue, lang)}
            </div>
            <div className="mt-1 text-xs text-[var(--qb-muted)]">
              {totalBottles} bottles in stock
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTab('credit')}
            className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4 text-left transition-colors hover:border-[var(--qb-gold)]"
          >
            <div className="text-xs font-medium text-[var(--qb-muted)]">
              {t('Outstanding credit')}
            </div>
            <div
              className={`mt-1.5 font-mono-num text-xl font-bold ${
                outstandingCredit > 0 ? 'text-[var(--qb-bad)]' : 'text-[var(--qb-ink)]'
              }`}
            >
              {formatINR(outstandingCredit, lang)}
            </div>
            <div className="mt-1 text-xs text-[var(--qb-muted)]">
              {owingCount} accounts
            </div>
          </button>

          <button
            type="button"
            onClick={() => openStockFiltered(out.length > 0 ? 'out' : 'low')}
            className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4 text-left transition-colors hover:border-[var(--qb-gold)]"
          >
            <div className="text-xs font-medium text-[var(--qb-muted)]">
              {t('Low-stock products')}
            </div>
            <div
              className={`mt-1.5 font-mono-num text-xl font-bold ${
                alertItems.length > 0 ? 'text-[var(--qb-warn)]' : 'text-[var(--qb-ok)]'
              }`}
            >
              {alertItems.length}
            </div>
            <div className="mt-1 text-xs text-[var(--qb-muted)]">
              {out.length} out · {low.length} low
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTab('exp')}
            className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4 text-left transition-colors hover:border-[var(--qb-gold)]"
          >
            <div className="text-xs font-medium text-[var(--qb-muted)]">
              {t("Today's expenses")}
            </div>
            <div className="mt-1.5 font-mono-num text-xl font-bold text-[var(--qb-ink)]">
              {formatINR(todayExpenses, lang)}
            </div>
            <div className="mt-1 text-xs text-[var(--qb-muted)]">
              {(state.expenses || []).filter((e) => dkey(e.ts) === todayKey).length} entries today
            </div>
          </button>
        </div>
      </section>

      {/* Quick Actions Bar */}
      <section aria-labelledby="quick-actions-heading">
        <h3
          id="quick-actions-heading"
          className="mb-3 text-sm font-semibold text-[var(--qb-muted)]"
        >
          {t('Quick Actions')}
        </h3>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <button
            type="button"
            onClick={() => setTab('bill')}
            className="flex items-center gap-2.5 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3.5 py-3 text-left text-sm font-semibold text-[var(--qb-ink)] transition-colors hover:border-[var(--qb-primary)] hover:bg-[var(--qb-surface-muted)]"
          >
            <Receipt className="h-4 w-4 shrink-0 text-[var(--qb-gold)]" />
            <span className="truncate">{t('Create new bill')}</span>
          </button>

          <button
            type="button"
            onClick={() => setModal({ type: 'product' })}
            className="flex items-center gap-2.5 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3.5 py-3 text-left text-sm font-semibold text-[var(--qb-ink)] transition-colors hover:border-[var(--qb-primary)] hover:bg-[var(--qb-surface-muted)]"
          >
            <PackagePlus className="h-4 w-4 shrink-0 text-[var(--qb-gold)]" />
            <span className="truncate">{t('Add new product')}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('buy')}
            className="flex items-center gap-2.5 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3.5 py-3 text-left text-sm font-semibold text-[var(--qb-ink)] transition-colors hover:border-[var(--qb-primary)] hover:bg-[var(--qb-surface-muted)]"
          >
            <Truck className="h-4 w-4 shrink-0 text-[var(--qb-gold)]" />
            <span className="truncate">{t('Record purchase')}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('credit')}
            className="flex items-center gap-2.5 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3.5 py-3 text-left text-sm font-semibold text-[var(--qb-ink)] transition-colors hover:border-[var(--qb-primary)] hover:bg-[var(--qb-surface-muted)]"
          >
            <CreditCard className="h-4 w-4 shrink-0 text-[var(--qb-gold)]" />
            <span className="truncate">{t('Receive credit payment')}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('exp')}
            className="flex items-center gap-2.5 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3.5 py-3 text-left text-sm font-semibold text-[var(--qb-ink)] transition-colors hover:border-[var(--qb-primary)] hover:bg-[var(--qb-surface-muted)]"
          >
            <Plus className="h-4 w-4 shrink-0 text-[var(--qb-gold)]" />
            <span className="truncate">{t('Add expense')}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('rep')}
            className="flex items-center gap-2.5 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3.5 py-3 text-left text-sm font-semibold text-[var(--qb-ink)] transition-colors hover:border-[var(--qb-primary)] hover:bg-[var(--qb-surface-muted)]"
          >
            <BarChart3 className="h-4 w-4 shrink-0 text-[var(--qb-gold)]" />
            <span className="truncate">{t('View reports')}</span>
          </button>
        </div>
      </section>

      {/* Quick Access Modules (8 Cards) */}
      <section aria-labelledby="modules-heading">
        <h3
          id="modules-heading"
          className="mb-3 text-sm font-semibold text-[var(--qb-muted)]"
        >
          {t('Quick Access Modules')}
        </h3>
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setTab(mod.id)}
                className="group flex flex-col justify-between rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-5 text-left transition-colors hover:border-[var(--qb-primary)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--qb-surface-muted)] text-[var(--qb-primary)] transition-colors group-hover:bg-[var(--qb-primary)] group-hover:text-[var(--qb-primary-ink)]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <ArrowRight className="h-4 w-4 text-[var(--qb-muted)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--qb-ink)]" />
                  </div>
                  <h4 className="mt-4 text-base font-bold text-[var(--qb-ink)]">
                    {t(mod.title)}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--qb-muted)]">
                    {mod.desc}
                  </p>
                </div>
                <div className="mt-4 border-t border-[var(--qb-border)] pt-3 text-xs font-medium text-[var(--qb-muted)]">
                  {mod.meta}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Recent Activity & Stock Alerts */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Recent Bills */}
        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-5">
          <div className="mb-3.5 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--qb-ink)]">
              {t('Recent bills')}
            </h3>
            <button
              type="button"
              onClick={() => setTab('sales')}
              className="text-xs font-semibold text-[var(--qb-gold)] hover:underline"
            >
              {t('View')}
            </button>
          </div>
          {state.bills.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--qb-muted)]">
              No bills yet. Start billing at the counter to see transactions here.
            </div>
          ) : (
            <div className="divide-y divide-[var(--qb-border)]">
              {state.bills.slice(0, 5).map((b) => (
                <button
                  key={b.no}
                  type="button"
                  onClick={() => setModal({ type: 'receipt', bill: b })}
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-[var(--qb-surface-muted)]/60"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[var(--qb-ink)]">
                      #{b.no} · {b.cust}
                    </div>
                    <div className="text-xs text-[var(--qb-muted)]">
                      {formatTime(b.date, lang)} · {b.pay}
                    </div>
                  </div>
                  <div className="font-mono-num shrink-0 text-sm font-bold text-[var(--qb-ink)]">
                    {formatINR(b.total, lang)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Recent Purchases & Expenses */}
        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-5">
          <div className="mb-3.5 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--qb-ink)]">
              {t('Recent purchases')} &amp; {t('Expenses')}
            </h3>
            <button
              type="button"
              onClick={() => setTab('buy')}
              className="text-xs font-semibold text-[var(--qb-gold)] hover:underline"
            >
              {t('View')}
            </button>
          </div>
          {state.purchases.length === 0 && (state.expenses || []).length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--qb-muted)]">
              No purchases or expenses recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-[var(--qb-border)]">
              {state.purchases.slice(0, 3).map((p) => (
                <button
                  key={`pur-${p.no}`}
                  type="button"
                  onClick={() => setModal({ type: 'purchaseView', no: p.no })}
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-[var(--qb-surface-muted)]/60"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[var(--qb-ink)]">
                      Purchase #{p.no} · {p.sup}
                    </div>
                    <div className="text-xs text-[var(--qb-muted)]">
                      {p.qty} bottles {p.inv ? `· Inv ${p.inv}` : ''}
                    </div>
                  </div>
                  <div className="font-mono-num shrink-0 text-sm font-bold text-[var(--qb-ink)]">
                    {formatINR(p.total, lang)}
                  </div>
                </button>
              ))}
              {(state.expenses || []).slice(0, 3).map((ex) => (
                <div
                  key={`exp-${ex.id}`}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-[var(--qb-ink)]">
                      {t(ex.cat)}
                    </div>
                    <div className="truncate text-xs text-[var(--qb-muted)]">
                      {ex.mode} {ex.note ? `· ${ex.note}` : ''}
                    </div>
                  </div>
                  <div className="font-mono-num shrink-0 text-sm font-semibold text-[var(--qb-bad)]">
                    −{formatINR(ex.amt, lang)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Important Stock Alerts */}
        <div className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-5">
          <div className="mb-3.5 flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-[var(--qb-ink)]">
              <AlertTriangle className="h-4 w-4 text-[var(--qb-warn)]" />
              <span>{t('Stock alerts')}</span>
            </h3>
            <button
              type="button"
              onClick={() => openStockFiltered(out.length > 0 ? 'out' : 'low')}
              className="text-xs font-semibold text-[var(--qb-gold)] hover:underline"
            >
              {t('Stock')}
            </button>
          </div>
          {alertItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--qb-muted)]">
              {state.products.length === 0
                ? 'Add products in Stock Management to monitor stock levels.'
                : 'All products are well stocked above alert thresholds.'}
            </div>
          ) : (
            <div className="divide-y divide-[var(--qb-border)]">
              {alertItems.slice(0, 5).map((p) => {
                const st = productStatus(p);
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[var(--qb-ink)]">
                        {p.name}{' '}
                        <span className="font-normal text-[var(--qb-muted)]">
                          {p.size}
                        </span>
                      </div>
                      <div
                        className={`text-xs font-medium ${
                          st.code === 'out'
                            ? 'text-[var(--qb-bad)]'
                            : 'text-[var(--qb-warn)]'
                        }`}
                      >
                        {st.code === 'out'
                          ? t('Out of stock')
                          : `${p.stock} left (alert at ${p.min})`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setModal({ type: 'restock', id: p.id })}
                      className="rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] px-2.5 py-1.5 text-xs font-semibold text-[var(--qb-ink)] hover:bg-[var(--qb-surface-muted)] whitespace-nowrap"
                    >
                      {t('Add stock')}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
