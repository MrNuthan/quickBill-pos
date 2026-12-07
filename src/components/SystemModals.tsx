import React, { useEffect, useRef, useState } from 'react';
import {
  Copy,
  Download,
  ExternalLink,
  Printer,
  Share2,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { dkey, formatINR, formatTime } from '../i18n';
import { usePOS } from '../store/usePOSStore';
import type { DayRecord } from '../types';
import { daySummary, hashPin, makeReportCanvas, PM, r2 } from '../utils/pos';
import { ModalShell } from './POSModals';

/* ---------- Open Day Modal ---------- */
const OpenDayModal: React.FC = () => {
  const { state, lang, t, closeModal, openDay, notify } = usePOS();
  const lastClosed = state.days.find((d) => d.closedAt && d.closeCash != null);
  const [cash, setCash] = useState(lastClosed ? String(lastClosed.closeCash) : '0');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cash === '' || !(Number(cash) >= 0)) {
      notify('Enter the opening cash (enter 0 if empty)');
      return;
    }
    openDay(Number(cash));
    closeModal();
  };

  return (
    <ModalShell
      title={t('Open day')}
      subtitle="Count the cash in the drawer and enter it. Closing cash will be verified against this."
      onClose={closeModal}
    >
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            Opening cash in drawer (₹)
          </label>
          <input
            type="number"
            min={0}
            step="any"
            autoFocus
            value={cash}
            onChange={(e) => setCash(e.target.value)}
            className="font-mono-num w-full rounded-xl border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3.5 py-2.5 text-xl font-bold"
          />
          {lastClosed && (
            <p className="mt-1 text-xs text-[var(--qb-muted)]">
              Last closing count was {formatINR(lastClosed.closeCash || 0, lang)}
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg border border-[var(--qb-border)] py-2.5 text-sm font-semibold"
          >
            {t('Cancel')}
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)]"
          >
            {t('Open day')}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ---------- Edit Opening Cash Modal ---------- */
const EditOpenCashModal: React.FC = () => {
  const { state, t, closeModal, updateOpeningCash } = usePOS();
  const [cash, setCash] = useState(String(state.days[0]?.openCash || 0));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    updateOpeningCash(Number(cash) || 0);
    closeModal();
  };

  return (
    <ModalShell
      title={t('Opening cash')}
      subtitle="Update the opening cash recorded in the drawer at the start of the day."
      onClose={closeModal}
    >
      <form onSubmit={submit} className="space-y-4">
        <input
          type="number"
          min={0}
          step="any"
          autoFocus
          value={cash}
          onChange={(e) => setCash(e.target.value)}
          className="font-mono-num w-full rounded-xl border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3.5 py-2.5 text-xl font-bold"
        />
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg border border-[var(--qb-border)] py-2.5 text-sm font-semibold"
          >
            {t('Cancel')}
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)]"
          >
            {t('Save')}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ---------- Close Day Modal ---------- */
const CloseDayModal: React.FC = () => {
  const { state, lang, t, closeModal, closeDay, notify } = usePOS();
  const currentDay = state.days[0];
  const pendingBills = state.slots.filter((s) => s.cart.length > 0).length;
  const [counted, setCounted] = useState('');

  if (!currentDay || currentDay.closedAt) return null;

  if (pendingBills > 0) {
    return (
      <ModalShell title={t('Cannot close yet')} onClose={closeModal}>
        <p className="text-sm text-[var(--qb-muted)]">
          {pendingBills} unfinished bill{pendingBills > 1 ? 's are' : ' is'} still open in Billing.
          Complete or delete {pendingBills > 1 ? 'them' : 'it'} before closing the business day.
        </p>
        <button
          type="button"
          onClick={closeModal}
          className="mt-4 w-full rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)]"
        >
          OK
        </button>
      </ModalShell>
    );
  }

  const m = daySummary(currentDay, state);
  const diff = counted !== '' ? r2(Number(counted) - m.expected) : null;

  const handleClose = () => {
    if (counted === '' || !(Number(counted) >= 0)) {
      notify('Count the cash in the drawer and enter it');
      return;
    }
    closeDay(Number(counted));
  };

  return (
    <ModalShell
      title={t('Close day')}
      subtitle={`Opened at ${formatTime(currentDay.openedAt, lang)}`}
      onClose={closeModal}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4 text-sm">
        {/* Sales Summary */}
        <div className="space-y-1.5 rounded-xl border border-[var(--qb-border)] p-3.5">
          <div className="flex justify-between">
            <span className="text-[var(--qb-muted)]">{t('Bills made')}</span>
            <span className="font-mono-num font-bold">{m.bills}</span>
          </div>
          {PM.map((pm) => (
            <div key={pm} className="flex justify-between">
              <span className="text-[var(--qb-muted)]">{t(pm)} sales</span>
              <span className="font-mono-num font-semibold">{formatINR(m.mm[pm] || 0, lang)}</span>
            </div>
          ))}
          {m.ret > 0 && (
            <div className="flex justify-between text-[var(--qb-bad)]">
              <span>{t('Returns')}</span>
              <span className="font-mono-num font-semibold">−{formatINR(m.ret, lang)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-[var(--qb-border)] pt-2 font-bold">
            <span>{t('Total sales')}</span>
            <span className="font-mono-num text-base">{formatINR(m.total, lang)}</span>
          </div>
        </div>

        {/* Cash Drawer Summary */}
        <div className="space-y-1.5 rounded-xl border border-[var(--qb-border)] p-3.5">
          <div className="mb-1 text-xs font-bold text-[var(--qb-ink)]">{t('Cash drawer')}</div>
          <div className="flex justify-between">
            <span className="text-[var(--qb-muted)]">{t('Opening cash')}</span>
            <span className="font-mono-num font-semibold">{formatINR(m.openCash, lang)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--qb-muted)]">Cash sales (after refunds)</span>
            <span className="font-mono-num font-semibold">{formatINR(m.mm.Cash || 0, lang)}</span>
          </div>
          {m.credCash > 0 && (
            <div className="flex justify-between">
              <span className="text-[var(--qb-muted)]">Credit received in cash</span>
              <span className="font-mono-num font-semibold">+{formatINR(m.credCash, lang)}</span>
            </div>
          )}
          {m.credOther > 0 && (
            <div className="flex justify-between text-xs text-[var(--qb-muted)]">
              <span>Credit received (UPI/Card)</span>
              <span className="font-mono-num">{formatINR(m.credOther, lang)}</span>
            </div>
          )}
          {m.expCash > 0 && (
            <div className="flex justify-between text-[var(--qb-bad)]">
              <span>{t('Cash expenses')}</span>
              <span className="font-mono-num font-semibold">−{formatINR(m.expCash, lang)}</span>
            </div>
          )}
          <div className="flex justify-between border-t border-[var(--qb-border)] pt-2 font-bold">
            <span>{t('Expected cash')}</span>
            <span className="font-mono-num text-base">{formatINR(m.expected, lang)}</span>
          </div>
        </div>

        {/* Counted Cash Input */}
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            Counted cash in drawer (₹) *
          </label>
          <input
            type="number"
            min={0}
            step="any"
            autoFocus
            value={counted}
            onChange={(e) => setCounted(e.target.value)}
            placeholder={String(m.expected)}
            className="font-mono-num w-full rounded-xl border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3.5 py-2.5 text-xl font-bold"
          />
          {diff !== null && (
            <div
              className={`mt-1.5 text-xs font-bold ${
                diff < 0 ? 'text-[var(--qb-bad)]' : 'text-[var(--qb-ok)]'
              }`}
            >
              {diff < 0
                ? `Short by ${formatINR(-diff, lang)}`
                : diff > 0
                ? `Extra by ${formatINR(diff, lang)}`
                : t('Cash matches')}
            </div>
          )}
        </div>

        <p className="text-xs text-[var(--qb-muted)]">
          {state.autoBackup !== false
            ? 'A backup JSON file will be downloaded automatically, and the next business day will start with your counted cash.'
            : 'The next business day will start automatically with your counted cash.'}
        </p>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg border border-[var(--qb-border)] py-2.5 text-sm font-semibold"
          >
            {t('Cancel')}
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg bg-[var(--qb-bad)] py-2.5 text-sm font-bold text-white"
          >
            {t('Close day')}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

/* ---------- Day Report Modal (Canvas Image + Share/WhatsApp) ---------- */
const DayReportModal: React.FC<{ day: DayRecord }> = ({ day }) => {
  const { state, lang, pal, t, closeModal, updateOwnerPhone, notify } = usePOS();
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let mounted = true;
    makeReportCanvas(day, state, lang, pal)
      .then((c) => {
        if (!mounted) return;
        canvasRef.current = c;
        setImgUrl(c.toDataURL('image/png'));
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [day, state, lang, pal]);

  const getBlob = (): Promise<Blob | null> =>
    new Promise((res) => {
      if (!canvasRef.current) return res(null);
      canvasRef.current.toBlob(res, 'image/png');
    });

  const savePhoto = async () => {
    const blob = await getBlob();
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = u;
    a.download = `day-report-${dkey(day.openedAt)}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
    notify('Photo saved to Downloads');
  };

  const copyPhoto = async () => {
    try {
      const blob = await getBlob();
      if (!blob) return;
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      notify('Photo copied. Paste it in WhatsApp.');
    } catch {
      notify('Clipboard photo copy is not supported here. Use Save photo.');
    }
  };

  const sharePhoto = async () => {
    try {
      const blob = await getBlob();
      if (!blob) return;
      const f = new File([blob], 'day-report.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        await navigator.share({ files: [f], title: 'Day Report' });
        return;
      }
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return;
    }
    notify('Saving photo instead. Attach it in WhatsApp.');
    savePhoto();
  };

  const phoneDigits = (() => {
    let n = (state.owner || '').replace(/\D/g, '');
    if (n.length === 10) n = '91' + n;
    return n;
  })();

  return (
    <ModalShell title={t('Day report')} onClose={closeModal} maxWidth="max-w-lg">
      <div className="space-y-3.5">
        <div className="print-area overflow-hidden rounded-xl border border-[var(--qb-border)] bg-[var(--qb-bg)]">
          {imgUrl ? (
            <img src={imgUrl} alt="Day closing report" className="w-full" />
          ) : (
            <div className="py-12 text-center text-xs text-[var(--qb-muted)]">
              Generating day report…
            </div>
          )}
        </div>

        <div className="no-print space-y-2.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
              {t('Owner mobile number')}
            </label>
            <input
              type="tel"
              inputMode="tel"
              placeholder="10-digit mobile number"
              value={state.owner}
              onChange={(e) => updateOwnerPhone(e.target.value)}
              className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
            />
          </div>

          <button
            type="button"
            onClick={sharePhoto}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)]"
          >
            <Share2 className="h-4 w-4" />
            <span>{t('Send photo (WhatsApp etc.)')}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={savePhoto}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--qb-border)] py-2 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{t('Save photo')}</span>
            </button>
            <button
              type="button"
              onClick={copyPhoto}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--qb-border)] py-2 text-xs font-semibold"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{t('Copy photo')}</span>
            </button>
          </div>

          <a
            href={`https://wa.me/${phoneDigits}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--qb-border)] py-2 text-xs font-semibold text-[var(--qb-ink)] hover:bg-[var(--qb-surface-muted)]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>{t("Open owner's WhatsApp")}</span>
          </a>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--qb-border)] py-2.5 text-sm font-semibold"
            >
              <Printer className="h-4 w-4" />
              <span>{t('Print')}</span>
            </button>
            <button
              type="button"
              onClick={closeModal}
              className="rounded-lg bg-[var(--qb-surface-muted)] py-2.5 text-sm font-bold text-[var(--qb-ink)]"
            >
              {t('Done')}
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

/* ---------- Settings Modal ---------- */
const SettingsModal: React.FC<{ firstSetup?: boolean }> = ({ firstSetup }) => {
  const {
    state,
    t,
    closeModal,
    updateSettings,
    exportBackup,
    importBackupFile,
    loadSampleBrands,
    eraseAllData,
    setModal,
    notify,
  } = usePOS();

  const [name, setName] = useState(state.shop.name);
  const [addr, setAddr] = useState(state.shop.addr);
  const [phone, setPhone] = useState(state.shop.phone);
  const [lic, setLic] = useState(state.shop.lic);
  const [tax, setTax] = useState(state.shop.tax);
  const [foot, setFoot] = useState(state.shop.foot);
  const [owner, setOwner] = useState(state.owner);
  const [autoBackup, setAutoBackup] = useState(state.autoBackup !== false);
  const [newPin, setNewPin] = useState('');

  const restoreRef = useRef<HTMLInputElement | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      notify('Enter your shop name');
      return;
    }
    const trimmedPin = newPin.trim();
    if (trimmedPin && !/^\d{4,6}$/.test(trimmedPin)) {
      notify('PIN must be 4 to 6 digits');
      return;
    }
    updateSettings(
      {
        name: name.trim(),
        addr: addr.trim(),
        phone: phone.trim(),
        lic: lic.trim(),
        tax: tax.trim(),
        foot: foot.trim(),
      },
      owner,
      autoBackup,
      trimmedPin || undefined
    );
    closeModal();
  };

  return (
    <ModalShell
      title={firstSetup ? 'Set up your shop' : t('Shop settings')}
      subtitle="These details appear on every printed receipt and closing report."
      onClose={closeModal}
      maxWidth="max-w-lg"
    >
      <input
        ref={restoreRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) importBackupFile(f);
          e.target.value = '';
        }}
      />

      <form onSubmit={handleSave} className="space-y-3.5">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            {t('Shop name')} *
          </label>
          <input
            type="text"
            required
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            {t('Address')}
          </label>
          <input
            type="text"
            maxLength={140}
            value={addr}
            onChange={(e) => setAddr(e.target.value)}
            className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
              {t('Phone')}
            </label>
            <input
              type="tel"
              maxLength={20}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
              {t('Licence number')}
            </label>
            <input
              type="text"
              maxLength={40}
              value={lic}
              onChange={(e) => setLic(e.target.value)}
              className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
              {t('Tax / GSTIN number (optional)')}
            </label>
            <input
              type="text"
              maxLength={30}
              value={tax}
              onChange={(e) => setTax(e.target.value)}
              className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
              {t('Owner mobile number')}
            </label>
            <input
              type="tel"
              maxLength={15}
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            {t('Receipt footer')}
          </label>
          <input
            type="text"
            maxLength={80}
            value={foot}
            onChange={(e) => setFoot(e.target.value)}
            className="w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
          />
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-[var(--qb-ink)]">
          <input
            type="checkbox"
            checked={autoBackup}
            onChange={(e) => setAutoBackup(e.target.checked)}
            className="h-4 w-4 rounded"
          />
          <span>Download a backup file automatically when closing the day</span>
        </label>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            {state.pin
              ? 'Change owner PIN (leave blank to keep current)'
              : 'Set an owner PIN (4 to 6 digits)'}
          </label>
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            autoComplete="new-password"
            placeholder={state.pin ? '••••' : 'Recommended'}
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
            className="font-mono-num w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
          />
          <p className="mt-1 text-[11px] text-[var(--qb-muted)]">
            Protects Settings, Returns, Breakage, Restore, and Opening Cash edits.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg border border-[var(--qb-border)] py-2.5 text-sm font-semibold"
          >
            {t('Cancel')}
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)]"
          >
            {t('Save')}
          </button>
        </div>
      </form>

      {/* Data Management */}
      <div className="mt-5 space-y-2 border-t border-[var(--qb-border)] pt-4">
        <div className="text-xs font-bold text-[var(--qb-muted)]">Data Management</div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={exportBackup}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--qb-border)] py-2 text-xs font-semibold hover:bg-[var(--qb-surface-muted)]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{t('Backup now')}</span>
          </button>
          <button
            type="button"
            onClick={() => restoreRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--qb-border)] py-2 text-xs font-semibold hover:bg-[var(--qb-surface-muted)]"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{t('Restore backup')}</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setModal({
                type: 'confirm',
                title: 'Load sample brands',
                message:
                  'Replace all current products and bills with the demo sample brands?',
                confirmLabel: 'Load sample',
                danger: true,
                onConfirm: () => {
                  loadSampleBrands();
                  closeModal();
                },
              })
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--qb-border)] py-2 text-xs font-semibold hover:bg-[var(--qb-surface-muted)]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Load sample</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setModal({
                type: 'confirm',
                title: 'Erase all shop data',
                message:
                  'This permanently erases all products, bills, purchases, credit records, expenses, and day history on this device. Download a backup first if unsure.',
                confirmLabel: 'Erase everything',
                danger: true,
                requireText: 'ERASE',
                onConfirm: () => {
                  eraseAllData();
                  closeModal();
                },
              })
            }
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--qb-bad)]/35 py-2 text-xs font-semibold text-[var(--qb-bad)] hover:bg-[var(--qb-bad-bg)]"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{t('Erase all data')}</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

/* ---------- Owner PIN Unlock Modal ---------- */
let pinWrongTries = 0;
let pinLockUntil = 0;

const PinModal: React.FC<{ title: string; onSuccess: () => void }> = ({
  title,
  onSuccess,
}) => {
  const { state, t, closeModal } = usePOS();
  const [val, setVal] = useState('');
  const [err, setErr] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const left = pinLockUntil - Date.now();
    if (left > 0) {
      setErr(`Too many wrong tries. Wait ${Math.ceil(left / 1000)} seconds.`);
      return;
    }
    if (hashPin(val) === state.pin) {
      pinWrongTries = 0;
      onSuccess();
      return;
    }
    pinWrongTries += 1;
    setVal('');
    if (pinWrongTries >= 5) {
      pinWrongTries = 0;
      pinLockUntil = Date.now() + 30000;
      setErr('Too many wrong tries. Wait 30 seconds.');
    } else {
      setErr(`Wrong PIN. ${5 - pinWrongTries} tries left.`);
    }
  };

  return (
    <ModalShell
      title={t(title)}
      subtitle="Only the shop owner should perform this action."
      onClose={closeModal}
      maxWidth="max-w-sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[var(--qb-muted)]">
            {t('Owner PIN')}
          </label>
          <input
            type="password"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            maxLength={6}
            value={val}
            onChange={(e) => setVal(e.target.value)}
            className="font-mono-num w-full rounded-xl border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-3 text-center text-2xl font-bold tracking-[0.4em]"
          />
          {err && (
            <p role="alert" className="mt-1.5 text-xs font-semibold text-[var(--qb-bad)]">
              {err}
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg border border-[var(--qb-border)] py-2.5 text-sm font-semibold"
          >
            {t('Cancel')}
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[var(--qb-primary)] py-2.5 text-sm font-bold text-[var(--qb-primary-ink)]"
          >
            {t('Unlock')}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ---------- Confirmation Modal ---------- */
const ConfirmModal: React.FC<{
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  requireText?: string;
  onConfirm: () => void;
}> = ({ title, message, confirmLabel, danger, requireText, onConfirm }) => {
  const { t, closeModal } = usePOS();
  const [typed, setTyped] = useState('');

  const allowed = !requireText || typed.trim().toUpperCase() === requireText.toUpperCase();

  return (
    <ModalShell title={title} onClose={closeModal} maxWidth="max-w-md">
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-[var(--qb-muted)]">{message}</p>
        {requireText && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-[var(--qb-ink)]">
              Type <span className="font-mono-num font-bold">{requireText}</span> to confirm
            </label>
            <input
              type="text"
              autoFocus
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="font-mono-num w-full rounded-lg border border-[var(--qb-border)] bg-[var(--qb-bg)] px-3 py-2 text-sm"
            />
          </div>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg border border-[var(--qb-border)] py-2.5 text-sm font-semibold"
          >
            {t('Cancel')}
          </button>
          <button
            type="button"
            disabled={!allowed}
            onClick={onConfirm}
            className={`rounded-lg py-2.5 text-sm font-bold disabled:opacity-45 ${
              danger
                ? 'bg-[var(--qb-bad)] text-white'
                : 'bg-[var(--qb-primary)] text-[var(--qb-primary-ink)]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export const SystemModals: React.FC = () => {
  const { modal } = usePOS();
  if (!modal) return null;

  switch (modal.type) {
    case 'openDay':
      return <OpenDayModal />;
    case 'editOpenCash':
      return <EditOpenCashModal />;
    case 'closeDay':
      return <CloseDayModal />;
    case 'dayReport':
      return <DayReportModal day={modal.day} />;
    case 'settings':
      return <SettingsModal firstSetup={modal.firstSetup} />;
    case 'pin':
      return <PinModal title={modal.title} onSuccess={modal.onSuccess} />;
    case 'confirm':
      return (
        <ConfirmModal
          title={modal.title}
          message={modal.message}
          confirmLabel={modal.confirmLabel}
          danger={modal.danger}
          requireText={modal.requireText}
          onConfirm={modal.onConfirm}
        />
      );
    default:
      return null;
  }
};
