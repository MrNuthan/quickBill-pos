import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  Globe,
  LayoutDashboard,
  Lock,
  Menu,
  Moon,
  Package,
  Receipt,
  Settings,
  Sun,
  TrendingUp,
  Truck,
  Unlock,
  Upload,
  Wallet,
  Wine,
  X,
} from 'lucide-react';
import { dkey, dlabel, formatINR, formatTime, LOCALES } from '../i18n';
import { usePOS } from '../store/usePOSStore';
import type { NavTab, PaletteKey } from '../types';
import { PALETTES, shopDisplayName } from '../utils/pos';

export const NAV_ITEMS: {
  id: NavTab;
  label: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}[] = [
  { id: 'overview', label: 'Overview', icon: Compass },
  { id: 'home', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'bill', label: 'Billing', icon: Receipt },
  { id: 'stock', label: 'Stock', icon: Package },
  { id: 'buy', label: 'Purchase', icon: Truck },
  { id: 'credit', label: 'Credit', icon: BookOpen },
  { id: 'sales', label: 'Sales', icon: TrendingUp },
  { id: 'exp', label: 'Expenses', icon: Wallet },
  { id: 'rep', label: 'Reports', icon: BarChart3 },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    lang,
    theme,
    pal,
    dayOpen,
    toastMsg,
    t,
    setLang,
    toggleTheme,
    setPal,
    setTab,
    setModal,
    requirePin,
    exportBackup,
    importBackupFile,
  } = usePOS();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleString(LOCALES[lang], {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    })
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const updateClock = () =>
      setClockText(
        new Date().toLocaleString(LOCALES[lang], {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })
      );
    updateClock();
    const id = window.setInterval(updateClock, 20000);
    return () => window.clearInterval(id);
  }, [lang]);

  // Global keyboard shortcuts (Alt+1..9, F2, F3, F4, F6)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && /^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        if (NAV_ITEMS[idx]) {
          e.preventDefault();
          setTab(NAV_ITEMS[idx].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setTab]);

  const activeNav = NAV_ITEMS.find((n) => n.id === state.tab) || NAV_ITEMS[0];
  const shopName = shopDisplayName(state);
  const needsBackup =
    (state.bills.length > 0 || state.purchases.length > 0 || state.products.length > 0) &&
    (!state.lastBackup || dkey(state.lastBackup) !== dkey(new Date().toISOString()));

  const handleNavClick = (tab: NavTab) => {
    setTab(tab);
    setMobileOpen(false);
  };

  const openSettings = () => {
    setMobileOpen(false);
    requirePin('Owner PIN needed for Settings', () => setModal({ type: 'settings' }));
  };

  const handleRestoreClick = () => {
    setMobileOpen(false);
    requirePin('Owner PIN needed', () => fileInputRef.current?.click());
  };

  const sidebarContent = (isMobile: boolean) => (
    <div
      className="flex h-full flex-col select-none"
      style={{
        background: 'linear-gradient(180deg, var(--qb-sidebar) 0%, var(--qb-sidebar-deep) 100%)',
        color: 'var(--qb-sidebar-text)',
      }}
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-4">
        <button
          type="button"
          onClick={() => handleNavClick('overview')}
          className="flex min-w-0 items-center gap-3 text-left focus-visible:outline-none"
        >
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15"
            style={{ backgroundColor: 'rgba(230, 187, 92, 0.14)', color: 'var(--qb-sidebar-accent)' }}
          >
            <Wine className="h-5 w-5" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="truncate text-sm font-bold tracking-tight text-white">QuickBill</div>
              <div className="truncate text-xs" style={{ color: 'var(--qb-sidebar-muted)' }}>
                {shopName}
              </div>
            </div>
          )}
        </button>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label={t('Close')}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-white/80 hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white lg:flex"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Main navigation" className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3">
        {NAV_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          const active = state.tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              title={collapsed && !isMobile ? t(item.label) : undefined}
              className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white/14 text-white font-semibold'
                  : 'text-white/78 hover:bg-white/8 hover:text-white'
              }`}
              style={active ? { boxShadow: 'inset 0 0 0 1px rgba(230, 187, 92, 0.35)' } : undefined}
            >
              <Icon
                className="h-[18px] w-[18px] shrink-0"
                style={{ color: active ? 'var(--qb-sidebar-accent)' : 'rgba(255,255,255,0.72)' }}
              />
              {(!collapsed || isMobile) && (
                <>
                  <span className="flex-1 truncate text-left">{t(item.label)}</span>
                  <span className="font-mono-num text-[11px] opacity-40 group-hover:opacity-70">
                    Alt+{idx + 1}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </nav>

      {/* Secondary Utilities Footer */}
      <div className="space-y-2.5 border-t border-white/10 p-3">
        {(!collapsed || isMobile) && (
          <>
            {/* Language + Light/Dark */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Globe className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/60" />
                <select
                  aria-label={t('Language')}
                  value={lang}
                  onChange={(e) => setLang(e.target.value as 'en' | 'kn')}
                  className="w-full appearance-none rounded-lg border border-white/15 bg-white/8 py-1.5 pl-8 pr-2.5 text-xs font-medium text-white outline-none transition-colors hover:bg-white/12 focus:border-[var(--qb-sidebar-accent)]"
                >
                  <option value="en" className="text-neutral-900">
                    English
                  </option>
                  <option value="kn" className="text-neutral-900">
                    ಕನ್ನಡ
                  </option>
                </select>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                title={t('Light / Dark')}
                aria-label={t('Light / Dark')}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/8 text-white/90 transition-colors hover:bg-white/15"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            </div>

            {/* Palette Selector */}
            <div className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5">
              <span className="text-xs text-white/70">{t('Colour theme')}</span>
              <div className="flex items-center gap-1.5" role="group" aria-label={t('Colour theme')}>
                {(Object.keys(PALETTES) as PaletteKey[]).map((key) => {
                  const p = PALETTES[key];
                  const active = pal === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPal(key)}
                      title={t(p.label)}
                      aria-label={t(p.label)}
                      aria-pressed={active}
                      className={`h-5 w-5 rounded-full border-2 transition-transform ${
                        active ? 'scale-110 border-white' : 'border-white/30 hover:scale-105'
                      }`}
                      style={{
                        background: `linear-gradient(135deg, ${p.primary} 52%, ${p.gold} 52%)`,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Action Links: Backup, Restore, Settings */}
        <div className={collapsed && !isMobile ? 'flex flex-col items-center gap-1.5' : 'grid grid-cols-2 gap-1.5'}>
          <button
            type="button"
            onClick={exportBackup}
            title={t('Backup')}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-2.5 py-2 text-xs font-medium text-white/90 transition-colors hover:bg-white/15 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            {(!collapsed || isMobile) && <span>{t('Backup')}</span>}
          </button>
          <button
            type="button"
            onClick={handleRestoreClick}
            title={t('Restore backup')}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-2.5 py-2 text-xs font-medium text-white/90 transition-colors hover:bg-white/15 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" />
            {(!collapsed || isMobile) && <span>Restore</span>}
          </button>
          <button
            type="button"
            onClick={openSettings}
            title={t('Settings')}
            className={`flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-2.5 py-2 text-xs font-medium text-white/90 transition-colors hover:bg-white/15 whitespace-nowrap ${
              collapsed && !isMobile ? '' : 'col-span-2'
            }`}
          >
            <Settings className="h-3.5 w-3.5 shrink-0" />
            {(!collapsed || isMobile) && <span>{t('Settings')}</span>}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen h-[100dvh] w-full overflow-hidden bg-[var(--qb-bg)] text-[var(--qb-ink)]">
      {/* Hidden Restore File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) importBackupFile(f);
          e.target.value = '';
        }}
      />

      {/* Desktop Sidebar */}
      <aside
        className={`no-print hidden shrink-0 transition-[width] duration-200 lg:block ${
          collapsed ? 'w-[72px]' : 'w-[244px]'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[268px] max-w-[85vw] shadow-2xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="no-print flex shrink-0 items-center justify-between gap-4 border-b border-[var(--qb-border)] bg-[var(--qb-surface)] px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] text-[var(--qb-ink)] hover:bg-[var(--qb-surface-muted)] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-[var(--qb-muted)]">
                <span className="truncate">{shopName}</span>
                <span aria-hidden="true">/</span>
                <span className="truncate font-medium text-[var(--qb-ink)]">{t(activeNav.label)}</span>
              </div>
              <h1 className="truncate text-base font-bold tracking-tight text-[var(--qb-ink)] sm:text-lg">
                {t(activeNav.label)}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3 sm:gap-4">
            <span className="hidden text-xs font-medium text-[var(--qb-muted)] md:inline whitespace-nowrap tabular-nums">
              {clockText}
            </span>

            {dayOpen ? (
              <div className="flex items-center gap-2.5">
                <span className="hidden text-xs font-medium text-[var(--qb-ok)] sm:inline whitespace-nowrap">
                  {t('Day open')} · {formatTime(state.days[0].openedAt, lang)}
                </span>
                <button
                  type="button"
                  onClick={() => setModal({ type: 'closeDay' })}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3 py-2 text-xs font-semibold text-[var(--qb-ink)] transition-colors hover:bg-[var(--qb-surface-muted)] whitespace-nowrap shrink-0"
                >
                  <Lock className="h-3.5 w-3.5 text-[var(--qb-muted)]" />
                  <span>{t('Close day')}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setModal({ type: 'openDay' })}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--qb-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--qb-primary-ink)] transition-colors hover:bg-[var(--qb-primary-hover)] whitespace-nowrap shrink-0"
              >
                <Unlock className="h-3.5 w-3.5" />
                <span>{t('Open day')}</span>
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Workspace Viewport */}
        <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1440px] space-y-5">
            {/* Daily Backup Reminder */}
            {needsBackup && (
              <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--qb-warn)]/35 bg-[var(--qb-warn-bg)] px-4 py-2.5 text-sm text-[var(--qb-warn)]">
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span className="font-medium">
                    {state.lastBackup
                      ? `${t(`Last backup: ${dlabel(dkey(state.lastBackup), lang)}`)}. Download today's backup to keep your shop records safe.`
                      : 'No backup taken yet. Download a local backup copy so your bills and stock are always protected.'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={exportBackup}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--qb-warn)]/40 bg-[var(--qb-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--qb-ink)] transition-colors hover:bg-[var(--qb-surface-muted)] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t('Backup now')}</span>
                </button>
              </div>
            )}

            {children}
          </div>
        </main>

        {/* Quiet Context Footer (Real user actions & status only) */}
        <footer className="no-print hidden shrink-0 items-center justify-between border-t border-[var(--qb-border)] bg-[var(--qb-surface)] px-6 py-2 text-xs text-[var(--qb-muted)] sm:flex">
          <div className="flex items-center gap-4">
            <span>
              {dayOpen
                ? `${t('Day open')} · ${t('Opening cash')}: `
                : t('Day closed')}
              {dayOpen && (
                <button
                  type="button"
                  onClick={() =>
                    requirePin('Owner PIN needed', () => setModal({ type: 'editOpenCash' }))
                  }
                  className="font-mono-num font-semibold text-[var(--qb-ink)] underline decoration-dotted underline-offset-2 hover:text-[var(--qb-gold)]"
                >
                  {formatINR(state.days[0]?.openCash || 0, lang)}
                </button>
              )}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {state.lastBackup
                ? `${t('Backup')}: ${dlabel(dkey(state.lastBackup), lang)}`
                : 'No backup yet'}
            </span>
          </div>
          <div className="hidden items-center gap-3 text-[11px] lg:flex">
            <span>F2 Search</span>
            <span>·</span>
            <span>F3 Barcode</span>
            <span>·</span>
            <span>F4 Pay</span>
            <span>·</span>
            <span>F6 New Bill</span>
          </div>
        </footer>
      </div>

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-5 left-1/2 z-[70] -translate-x-1/2 rounded-xl border border-white/15 bg-[#25252B] px-4 py-2.5 text-sm font-semibold text-white shadow-xl"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
};
