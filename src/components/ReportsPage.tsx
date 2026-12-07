import React, { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { dkey, formatINR, formatINRCompact } from '../i18n';
import { usePOS } from '../store/usePOSStore';
import type { ReportType } from '../types';
import {
  buildReportData,
  exportReportCSV,
  shopDisplayName,
} from '../utils/pos';

const REPORT_TABS: { id: ReportType; label: string }[] = [
  { id: 'daily', label: 'Daily Sales' },
  { id: 'items', label: 'Item-wise Sales' },
  { id: 'profit', label: 'Profit' },
  { id: 'stock', label: 'Inventory' },
  { id: 'purchases', label: 'Purchases' },
  { id: 'credit', label: 'Credit' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'returns', label: 'Returns & Refunds' },
  { id: 'brk', label: 'Breakage' },
  { id: 'drawer', label: 'Cash Drawer' },
  { id: 'rates', label: 'Rate Changes' },
];

export const ReportsPage: React.FC = () => {
  const { state, lang, t, notify } = usePOS();
  const today = dkey(new Date().toISOString());

  const [repType, setRepType] = useState<ReportType>('daily');
  const [from, setFrom] = useState<string>(today.slice(0, 8) + '01');
  const [to, setTo] = useState<string>(today);

  const report = useMemo(
    () => buildReportData(repType, from, to, state, lang),
    [repType, from, to, state, lang]
  );

  const setPreset = (preset: 'today' | 'yest' | 'week' | 'month' | 'all') => {
    const dayOffset = (n: number) => dkey(new Date(Date.now() - n * 86400000).toISOString());
    const td = dayOffset(0);
    if (preset === 'today') {
      setFrom(td);
      setTo(td);
    } else if (preset === 'yest') {
      const y = dayOffset(1);
      setFrom(y);
      setTo(y);
    } else if (preset === 'week') {
      setFrom(dayOffset(6));
      setTo(td);
    } else if (preset === 'month') {
      setFrom(td.slice(0, 8) + '01');
      setTo(td);
    } else {
      setFrom('2000-01-01');
      setTo(td);
    }
  };

  const handleDateChange = (which: 'from' | 'to', value: string) => {
    if (!value) return;
    if (which === 'from') {
      setFrom(value);
      if (value > to) setTo(value);
    } else {
      setTo(value);
      if (value < from) setFrom(value);
    }
  };

  const handleCSV = () => {
    exportReportCSV(report, shopDisplayName(state), from, to, lang);
    notify('Report downloaded');
  };

  const renderCell = (type: string, v: string | number) => {
    if (v === '') return '';
    if (type === 'm') return formatINR(Number(v), lang);
    if (type === 'p') return `${Number(v).toFixed(1)}%`;
    if (type === 'g') {
      const num = Number(v);
      return (
        <span
          className={
            num < 0
              ? 'font-bold text-[var(--qb-bad)]'
              : num > 0
              ? 'font-bold text-[var(--qb-ok)]'
              : 'text-[var(--qb-muted)]'
          }
        >
          {num > 0 ? '+' : num < 0 ? '−' : ''}
          {formatINR(Math.abs(num), lang)}
        </span>
      );
    }
    if (type === 'd') {
      const num = Number(v);
      return (
        <span
          className={
            num > 0
              ? 'font-bold text-[var(--qb-bad)]'
              : 'font-bold text-[var(--qb-ok)]'
          }
        >
          {num > 0 ? '+' : num < 0 ? '−' : ''}
          {formatINR(Math.abs(num), lang)}
        </span>
      );
    }
    return String(v);
  };

  const maxChartVal = report.chart
    ? Math.max(1, ...report.chart.map((c) => c.value))
    : 1;

  return (
    <div className="space-y-5 pb-6">
      {/* Report Type Selector */}
      <section className="no-print flex items-center gap-1.5 overflow-x-auto pb-1">
        {REPORT_TABS.map((tab) => {
          const active = repType === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRepType(tab.id)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[var(--qb-primary)] text-[var(--qb-primary-ink)]'
                  : 'border border-[var(--qb-border)] bg-[var(--qb-surface)] text-[var(--qb-muted)] hover:border-[var(--qb-primary)] hover:text-[var(--qb-ink)]'
              }`}
            >
              {t(tab.label)}
            </button>
          );
        })}
      </section>

      {/* Date Range & Export Bar */}
      <section className="no-print flex flex-wrap items-center gap-2 rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="From date"
            value={from === '2000-01-01' ? '' : from}
            onChange={(e) => handleDateChange('from', e.target.value)}
            className="rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--qb-ink)]"
          />
          <span className="text-xs text-[var(--qb-muted)]">to</span>
          <input
            type="date"
            aria-label="To date"
            value={to}
            onChange={(e) => handleDateChange('to', e.target.value)}
            className="rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--qb-ink)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              ['today', 'Today'],
              ['yest', 'Yesterday'],
              ['week', 'Last 7 days'],
              ['month', 'This month'],
              ['all', 'All time'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setPreset(k)}
              className="rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface-muted)] px-2.5 py-1.5 text-xs font-semibold text-[var(--qb-ink)] hover:border-[var(--qb-primary)] whitespace-nowrap"
            >
              {t(label)}
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            disabled={report.rows.length === 0}
            onClick={handleCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--qb-border)] bg-[var(--qb-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--qb-ink)] hover:bg-[var(--qb-surface-muted)] disabled:opacity-45 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t('Export CSV')}</span>
          </button>
          <button
            type="button"
            disabled={report.rows.length === 0}
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--qb-primary)] px-3.5 py-1.5 text-xs font-semibold text-[var(--qb-primary-ink)] hover:bg-[var(--qb-primary-hover)] disabled:opacity-45 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{t('Print')}</span>
          </button>
        </div>
      </section>

      {/* Printable Report Body */}
      <section className="print-area space-y-5">
        <div>
          <h2 className="text-xl font-bold text-[var(--qb-ink)]">
            {t(report.title)}
          </h2>
          <p className="mt-0.5 text-xs text-[var(--qb-muted)]">
            {shopDisplayName(state)} · {report.rng}
          </p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {report.stats.map(([label, val]) => (
            <div
              key={label}
              className="rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-4"
            >
              <div className="text-xs font-medium text-[var(--qb-muted)]">
                {t(label)}
              </div>
              <div className="mt-1 font-mono-num text-lg font-bold text-[var(--qb-ink)]">
                {val}
              </div>
            </div>
          ))}
        </div>

        {/* Contextual Bar Chart */}
        {report.chart && report.chart.length > 0 && (
          <div className="no-print rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)] p-5">
            <div className="mb-3 text-xs font-semibold text-[var(--qb-muted)]">
              Visual breakdown
            </div>
            <div className="flex h-40 items-end gap-2.5 sm:gap-4">
              {report.chart.map((pt, idx) => {
                const h = pt.value > 0 ? Math.max(6, Math.round((pt.value / maxChartVal) * 100)) : 2;
                return (
                  <div
                    key={`${pt.label}-${idx}`}
                    title={`${pt.label}: ${formatINR(pt.value, lang)}`}
                    className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                  >
                    <span className="font-mono-num truncate text-[10px] text-[var(--qb-muted)]">
                      {formatINRCompact(pt.value, lang)}
                    </span>
                    <div className="flex h-full w-full items-end justify-center">
                      <div
                        className="w-full max-w-[44px] rounded-t-md"
                        style={{
                          height: `${h}%`,
                          backgroundColor: 'var(--qb-primary)',
                        }}
                      />
                    </div>
                    <span className="w-full truncate text-center text-[11px] text-[var(--qb-muted)]">
                      {pt.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Data Table */}
        <div className="overflow-hidden rounded-xl border border-[var(--qb-border)] bg-[var(--qb-surface)]">
          {report.rows.length === 0 ? (
            <div className="p-10 text-center text-sm text-[var(--qb-muted)]">
              Nothing to show for this period. Try a wider date range.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--qb-border)] bg-[var(--qb-surface-muted)] text-xs font-semibold text-[var(--qb-muted)]">
                    {report.cols.map((col, i) => {
                      const right = 'nmpdg'.includes(col.type);
                      return (
                        <th
                          key={i}
                          className={`px-4 py-3 ${right ? 'text-right' : ''}`}
                        >
                          {t(col.label)}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--qb-border)]">
                  {report.rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className="transition-colors hover:bg-[var(--qb-surface-muted)]/50"
                    >
                      {row.map((val, cIdx) => {
                        const type = report.cols[cIdx].type;
                        const right = 'nmpdg'.includes(type);
                        return (
                          <td
                            key={cIdx}
                            className={`px-4 py-2.5 ${
                              right ? 'font-mono-num text-right' : ''
                            }`}
                          >
                            {renderCell(type, val)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
                {report.foot && (
                  <tfoot>
                    <tr className="border-t-2 border-[var(--qb-border)] bg-[var(--qb-surface-muted)] font-bold">
                      {report.foot.map((val, cIdx) => {
                        const type = report.cols[cIdx].type;
                        const right = 'nmpdg'.includes(type);
                        return (
                          <td
                            key={cIdx}
                            className={`px-4 py-3 ${
                              right ? 'font-mono-num text-right' : ''
                            }`}
                          >
                            {renderCell(type, val)}
                          </td>
                        );
                      })}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
