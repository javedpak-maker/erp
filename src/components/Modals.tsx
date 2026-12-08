import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  MessageCircle,
  Plus,
  Share2,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import {
  CustomerInput,
  InvoiceInput,
  PaymentInput,
  ServiceInput,
} from '../hooks/useAccountingStore';
import {
  formatPKR,
  numberToWordsPKR,
  parseImportFile,
  parseStyleInnBackupJson,
  PAYMENT_METHODS,
  todayISO,
} from '../lib/accounting';
import {
  canNativeShareFiles,
  getWhatsAppUrl,
  InvoiceExportOptions,
} from '../lib/pdfAndShare';
import {
  CompanySettings,
  Customer,
  CustomerSummary,
  Invoice,
  InvoiceBalanceInfo,
  InvoiceLineItem,
  ParsedImportCustomer,
  ParsedStyleInnBackup,
  PaymentMethod,
  ServiceItem,
} from '../types/accounting';

function ModalShell({
  title,
  subtitle,
  maxWidth = 'max-w-lg',
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  maxWidth?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidth} bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden`}
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-200 rounded-full mx-auto mt-2.5" />
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function CustomerModal({
  initial,
  onClose,
  onSave,
}: {
  initial: Partial<Customer>;
  onClose: () => void;
  onSave: (input: CustomerInput) => Promise<void>;
}) {
  const [name, setName] = useState(initial.name || '');
  const [company, setCompany] = useState(initial.company || '');
  const [phone, setPhone] = useState(initial.phone || '');
  const [email, setEmail] = useState(initial.email || '');
  const [address, setAddress] = useState(initial.address || '');
  const [domainName, setDomainName] = useState(initial.domainName || '');
  const [domainExpiryDate, setDomainExpiryDate] = useState(initial.domainExpiryDate || '');
  const [hostingProvider, setHostingProvider] = useState(initial.hostingProvider || '');
  const [hostingExpiryDate, setHostingExpiryDate] = useState(initial.hostingExpiryDate || '');
  const [notes, setNotes] = useState(initial.notes || '');
  const [openingBalance, setOpeningBalance] = useState(
    String(initial.openingBalance ?? 0)
  );
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    setSaving(true);
    try {
      await onSave({
        id: initial.id,
        name,
        company,
        phone,
        email,
        address,
        domainName,
        domainExpiryDate,
        hostingProvider,
        hostingExpiryDate,
        notes,
        openingBalance: Number(openingBalance) || 0,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={initial.id ? 'Edit Customer' : 'Add Customer'}
      subtitle="Customer contact info and opening balance in PKR"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Customer Name *
          </label>
          <input
            required
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Bilal Ahmed"
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Phone / WhatsApp *
            </label>
            <input
              required
              maxLength={40}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0300-1234567"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Company / Business
            </label>
            <input
              maxLength={120}
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Optional business name"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email
            </label>
            <input
              type="email"
              maxLength={120}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="client@company.com"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Opening Balance (PKR)
            </label>
            <input
              type="number"
              value={openingBalance}
              onChange={(e) => setOpeningBalance(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 font-mono tabular-nums"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Address
          </label>
          <input
            maxLength={300}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Street, city"
            className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
          />
        </div>

        <div className="pt-2 border-t border-slate-100 space-y-3.5">
          <div className="text-xs font-semibold text-slate-500">
            Domain, Hosting & Client Notes (Optional)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Domain Name
              </label>
              <input
                maxLength={160}
                value={domainName}
                onChange={(e) => setDomainName(e.target.value)}
                placeholder="example.com.pk"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 font-mono text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Domain Expiry
              </label>
              <input
                type="date"
                value={domainExpiryDate}
                onChange={(e) => setDomainExpiryDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Hosting Provider
              </label>
              <input
                maxLength={120}
                value={hostingProvider}
                onChange={(e) => setHostingProvider(e.target.value)}
                placeholder="e.g. Namecheap, Style Inn Server"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Hosting Expiry
              </label>
              <input
                type="date"
                value={hostingExpiryDate}
                onChange={(e) => setHostingExpiryDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Client Notes
            </label>
            <input
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Recurring package details or special instructions"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Customer'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function InvoiceModal({
  initialCustomerId,
  customers,
  services,
  summaries,
  nextInvoiceNumber,
  defaultNote,
  onClose,
  onSave,
}: {
  initialCustomerId?: string;
  customers: Customer[];
  services: ServiceItem[];
  summaries: Record<string, CustomerSummary>;
  nextInvoiceNumber: string;
  defaultNote: string;
  onClose: () => void;
  onSave: (
    input: InvoiceInput,
    postAction: 'save' | 'pdf' | 'whatsapp'
  ) => Promise<void>;
}) {
  const [customerId, setCustomerId] = useState(
    initialCustomerId || customers[0]?.id || ''
  );
  const [invoiceNumber, setInvoiceNumber] = useState(nextInvoiceNumber);
  const [date, setDate] = useState(todayISO());
  const [dueDate, setDueDate] = useState('');
  const [items, setItems] = useState<InvoiceLineItem[]>(() => [
    {
      name: services[0]?.name || 'Website Development',
      description: services[0]?.description || '',
      qty: 1,
      rate: services[0]?.defaultRate ?? 0,
    },
  ]);
  const [discount, setDiscount] = useState('0');
  const [includePrevBalance, setIncludePrevBalance] = useState(false);
  const [notes, setNotes] = useState(defaultNote);

  const [recordInitialPayment, setRecordInitialPayment] = useState(false);
  const [paidNowAmount, setPaidNowAmount] = useState('');
  const [paidNowMethod, setPaidNowMethod] = useState<PaymentMethod>(
    PaymentMethod.JAZZCASH
  );
  const [paidNowRef, setPaidNowRef] = useState('');
  const [saving, setSaving] = useState(false);

  const prevBalance = customerId ? summaries[customerId]?.balance ?? 0 : 0;
  const subtotal = items.reduce(
    (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.rate) || 0),
    0
  );
  const discountNum = Math.max(0, Number(discount) || 0);
  const invoiceTotal = Math.max(0, subtotal - discountNum);
  const netPayable =
    includePrevBalance && prevBalance !== 0
      ? invoiceTotal + prevBalance
      : invoiceTotal;

  const updateLine = (idx: number, patch: Partial<InvoiceLineItem>) => {
    setItems((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const handleSelectService = (idx: number, selectedName: string) => {
    if (selectedName === '__custom') {
      updateLine(idx, { name: '', description: '' });
      return;
    }
    const found = services.find((s) => s.name === selectedName);
    if (found) {
      updateLine(idx, {
        name: found.name,
        description: found.description,
        rate: found.defaultRate,
      });
    }
  };

  const submitWithAction = async (postAction: 'save' | 'pdf' | 'whatsapp') => {
    if (!customerId || items.length === 0) return;
    setSaving(true);
    try {
      const paidAmt = recordInitialPayment ? Math.max(0, Number(paidNowAmount) || 0) : 0;
      await onSave(
        {
          customerId,
          invoiceNumber: invoiceNumber.trim() || nextInvoiceNumber,
          date,
          dueDate,
          items,
          discount: discountNum,
          includePrevBalance: includePrevBalance && prevBalance !== 0,
          prevBalanceSnapshot: prevBalance,
          notes,
          initialPayment:
            paidAmt > 0
              ? {
                  amount: paidAmt,
                  method: paidNowMethod,
                  reference: paidNowRef,
                  notes: `Paid with ${invoiceNumber.trim() || nextInvoiceNumber}`,
                }
              : undefined,
        },
        postAction
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title="Create Invoice"
      subtitle="Select customer, pick StyleIn Solutions services, and generate PDF or WhatsApp share"
      maxWidth="max-w-2xl"
      onClose={onClose}
    >
      {customers.length === 0 ? (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800">
          Add at least one customer before creating an invoice.
        </div>
      ) : (
        <div className="space-y-5 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Customer *
              </label>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                {customers.map((c) => {
                  const bal = summaries[c.id]?.balance ?? 0;
                  return (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.company ? ` (${c.company})` : ''} — Bal: {formatPKR(bal)}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Invoice #
              </label>
              <input
                value={invoiceNumber}
                maxLength={40}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 font-mono font-semibold text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Invoice Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Due Date (Optional)
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          {/* Services / Line Items */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Services & Line Items
              </span>
              <button
                type="button"
                onClick={() =>
                  setItems((prev) =>
                    prev.length >= 25
                      ? prev
                      : [
                          ...prev,
                          {
                            name: services[0]?.name || '',
                            description: services[0]?.description || '',
                            qty: 1,
                            rate: services[0]?.defaultRate ?? 0,
                          },
                        ]
                  )
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800 px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Service Line
              </button>
            </div>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              {items.map((item, idx) => {
                const isPreset = services.some((s) => s.name === item.name);
                return (
                  <div key={idx} className="p-3 bg-slate-50/70 space-y-2.5">
                    <div className="grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-12 sm:col-span-6">
                        <select
                          value={isPreset ? item.name : '__custom'}
                          onChange={(e) => handleSelectService(idx, e.target.value)}
                          className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                        >
                          {services.map((s) => (
                            <option key={s.id} value={s.name}>
                              {s.name} ({formatPKR(s.defaultRate)})
                            </option>
                          ))}
                          <option value="__custom">Custom Service...</option>
                        </select>
                        {!isPreset && (
                          <input
                            value={item.name}
                            maxLength={120}
                            onChange={(e) => updateLine(idx, { name: e.target.value })}
                            placeholder="Enter custom service name"
                            className="mt-2 w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                          />
                        )}
                      </div>

                      <div className="col-span-4 sm:col-span-2">
                        <input
                          type="number"
                          min={1}
                          value={item.qty}
                          onChange={(e) =>
                            updateLine(idx, { qty: Math.max(1, Number(e.target.value) || 1) })
                          }
                          aria-label="Quantity"
                          className="w-full min-h-[40px] px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-center font-mono tabular-nums"
                        />
                      </div>

                      <div className="col-span-6 sm:col-span-3">
                        <input
                          type="number"
                          min={0}
                          value={item.rate}
                          onChange={(e) =>
                            updateLine(idx, { rate: Math.max(0, Number(e.target.value) || 0) })
                          }
                          aria-label="Rate in PKR"
                          className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-right font-mono tabular-nums"
                        />
                      </div>

                      <div className="col-span-2 sm:col-span-1 flex justify-end">
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setItems((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Remove line"
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <input
                        value={item.description}
                        maxLength={240}
                        onChange={(e) =>
                          updateLine(idx, { description: e.target.value })
                        }
                        placeholder="Line description (optional)"
                        className="flex-1 min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs text-slate-600"
                      />
                      <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                        {formatPKR((Number(item.qty) || 0) * (Number(item.rate) || 0))}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Totals & Previous Balance Toggle */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex justify-between text-xs text-slate-600">
              <span>Subtotal</span>
              <span className="font-mono font-semibold tabular-nums">
                {formatPKR(subtotal)}
              </span>
            </div>

            <div className="flex justify-between items-center text-xs text-slate-600">
              <span>Discount (PKR)</span>
              <input
                type="number"
                min={0}
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-32 min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-right font-mono font-semibold tabular-nums"
              />
            </div>

            <div className="flex justify-between text-sm font-bold text-slate-900 pt-2 border-t border-slate-200">
              <span>Current Invoice Total</span>
              <span className="font-mono tabular-nums">{formatPKR(invoiceTotal)}</span>
            </div>

            <label className="flex items-center justify-between gap-3 pt-2.5 border-t border-slate-200 cursor-pointer min-h-[44px]">
              <div className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={includePrevBalance}
                  onChange={(e) => setIncludePrevBalance(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span className="text-xs font-semibold text-slate-800">
                  Include Previous Balance on Invoice
                </span>
              </div>
              <span
                className={`text-xs font-mono font-bold tabular-nums ${
                  prevBalance > 0 ? 'text-rose-600' : 'text-emerald-700'
                }`}
              >
                {formatPKR(prevBalance)}
              </span>
            </label>

            {includePrevBalance && prevBalance !== 0 && (
              <div className="flex justify-between text-base font-bold text-emerald-700 pt-2 border-t border-slate-200">
                <span>Total Payable (Incl. Prev. Balance)</span>
                <span className="font-mono tabular-nums">{formatPKR(netPayable)}</span>
              </div>
            )}
          </div>

          {/* Optional Immediate Partial/Full Payment */}
          <div className="border border-slate-200 rounded-xl p-3.5 space-y-3">
            <label className="flex items-center gap-2.5 cursor-pointer min-h-[36px]">
              <input
                type="checkbox"
                checked={recordInitialPayment}
                onChange={(e) => setRecordInitialPayment(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 rounded"
              />
              <span className="text-xs font-semibold text-slate-800">
                Customer paid full or partial amount right now
              </span>
            </label>

            {recordInitialPayment && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Amount Paid (PKR)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={paidNowAmount}
                    onChange={(e) => setPaidNowAmount(e.target.value)}
                    placeholder={String(invoiceTotal)}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 font-mono font-semibold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Payment Source
                  </label>
                  <select
                    value={paidNowMethod}
                    onChange={(e) => setPaidNowMethod(e.target.value as PaymentMethod)}
                    className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Transaction Ref
                  </label>
                  <input
                    value={paidNowRef}
                    maxLength={100}
                    onChange={(e) => setPaidNowRef(e.target.value)}
                    placeholder="TID / Receipt #"
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Invoice Notes / Payment Instructions
            </label>
            <input
              value={notes}
              maxLength={500}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold text-xs sm:text-sm hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => submitWithAction('save')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white font-semibold text-xs sm:text-sm cursor-pointer"
            >
              Save Invoice
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => submitWithAction('pdf')}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-900 font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              Save & PDF
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => submitWithAction('whatsapp')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              Save & WhatsApp
            </button>
          </div>
        </div>
      )}
    </ModalShell>
  );
}

export function PaymentModal({
  initialCustomerId,
  initialAmount,
  initialReference,
  customers,
  summaries,
  onClose,
  onSave,
}: {
  initialCustomerId?: string;
  initialAmount?: number;
  initialReference?: string;
  customers: Customer[];
  summaries: Record<string, CustomerSummary>;
  onClose: () => void;
  onSave: (input: PaymentInput) => Promise<void>;
}) {
  const [customerId, setCustomerId] = useState(
    initialCustomerId || customers[0]?.id || ''
  );
  const [amount, setAmount] = useState(
    initialAmount && initialAmount > 0 ? String(Math.round(initialAmount)) : ''
  );
  const [date, setDate] = useState(todayISO());
  const [method, setMethod] = useState<PaymentMethod>(PaymentMethod.JAZZCASH);
  const [reference, setReference] = useState(initialReference || '');
  const [notes, setNotes] = useState(
    initialReference ? `Payment for ${initialReference}` : ''
  );
  const [saving, setSaving] = useState(false);

  const currentBalance = customerId ? summaries[customerId]?.balance ?? 0 : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount) || 0;
    if (!customerId || amt <= 0) return;
    setSaving(true);
    try {
      await onSave({
        customerId,
        date,
        amount: amt,
        method,
        reference,
        notes,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title="Receive Payment"
      subtitle="Record full or partial customer payment in PKR"
      onClose={onClose}
    >
      {customers.length === 0 ? (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800">
          Add a customer first before recording payments.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Customer *
            </label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300 bg-white"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} — Bal: {formatPKR(summaries[c.id]?.balance ?? 0)}
                </option>
              ))}
            </select>
            <div className="flex items-center justify-between mt-1.5 text-xs text-slate-500">
              <span>
                Outstanding Balance:{' '}
                <strong
                  className={`font-mono tabular-nums ${
                    currentBalance > 0 ? 'text-rose-600' : 'text-emerald-700'
                  }`}
                >
                  {formatPKR(currentBalance)}
                </strong>
              </span>
              {currentBalance > 0 && (
                <button
                  type="button"
                  onClick={() => setAmount(String(currentBalance))}
                  className="text-emerald-700 font-semibold hover:underline cursor-pointer"
                >
                  Fill full balance
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Amount Received (PKR) *
              </label>
              <input
                required
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={currentBalance > 0 ? String(currentBalance) : '5000'}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 font-mono font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Payment Date
              </label>
              <input
                required
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Payment Source *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {PAYMENT_METHODS.map((m) => (
                <button
                  type="button"
                  key={m}
                  onClick={() => setMethod(m)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                    method === m
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Transaction ID / Reference
            </label>
            <input
              maxLength={100}
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. JazzCash TID 8492019"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 font-mono text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Notes
            </label>
            <input
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Partial payment for Website Development"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm cursor-pointer"
            >
              {saving ? 'Recording...' : 'Record Payment'}
            </button>
          </div>
        </form>
      )}
    </ModalShell>
  );
}

export function ServiceModal({
  initial,
  onClose,
  onSave,
}: {
  initial: Partial<ServiceItem>;
  onClose: () => void;
  onSave: (input: ServiceInput) => Promise<void>;
}) {
  const [name, setName] = useState(initial.name || '');
  const [description, setDescription] = useState(initial.description || '');
  const [defaultRate, setDefaultRate] = useState(String(initial.defaultRate ?? 0));
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave({
        id: initial.id,
        name,
        description,
        defaultRate: Number(defaultRate) || 0,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={initial.id ? 'Edit Service' : 'Add Service'}
      subtitle="Configure software services and default PKR rates"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-sm">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Service Name *
          </label>
          <input
            required
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Mobile App Development"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Default Rate (PKR) *
          </label>
          <input
            required
            type="number"
            min={0}
            value={defaultRate}
            onChange={(e) => setDefaultRate(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 font-mono tabular-nums"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Description
          </label>
          <textarea
            rows={3}
            maxLength={800}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Service scope, website details, or package inclusions"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm resize-y"
          />
        </div>
        <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Service'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

export function ImportCrmModal({
  onClose,
  onImport,
  onImportFullBackup,
  onImportAttachedBackup,
}: {
  onClose: () => void;
  onImport: (rows: ParsedImportCustomer[]) => Promise<void>;
  onImportFullBackup: (backup: ParsedStyleInnBackup) => Promise<void>;
  onImportAttachedBackup: () => Promise<void>;
}) {
  const [preview, setPreview] = useState<ParsedImportCustomer[]>([]);
  const [fullBackup, setFullBackup] = useState<ParsedStyleInnBackup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = String(ev.target?.result || '');
        if (file.name.toLowerCase().endsWith('.json') || text.trim().startsWith('{')) {
          const maybeBackup = parseStyleInnBackupJson(text);
          if (maybeBackup && maybeBackup.clients.length > 0) {
            setFullBackup(maybeBackup);
            setPreview(maybeBackup.clients);
            setError(null);
            return;
          }
        }
        setFullBackup(null);
        const parsed = parseImportFile(text, file.name);
        if (parsed.length === 0) {
          setError('No valid customer rows found in this file.');
          setPreview([]);
        } else {
          setError(null);
          setPreview(parsed);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to read file.');
        setPreview([]);
        setFullBackup(null);
      }
    };
    reader.readAsText(file);
  };

  const downloadSampleCsv = () => {
    const sample = [
      'name,company,phone,email,address,opening_balance',
      'Usman Tariq,Tariq Textiles,03001234567,usman@tariqtextiles.pk,Gulberg III Lahore,25000',
      'Ayesha Siddiqui,Nova Studio,03219876543,ayesha@novastudio.pk,DHA Phase 5 Lahore,0',
    ].join('\n');
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'stylein_crm_customers_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ModalShell
      title="Import StyleInn Backup or CRM Data"
      subtitle="Import full StyleInn JSON backups (clients, invoices, payments, services) or CSV customer files"
      maxWidth="max-w-xl"
      onClose={onClose}
    >
      <div className="space-y-4 text-sm">
        {/* 1-Click Attached Backup Import */}
        <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-emerald-900">
              Attached StyleInn Backup (2026-12-05)
            </div>
            <div className="text-xs text-emerald-800">
              9 Clients · 27 Invoices · Payment History · 10 Services · Company Profile
            </div>
          </div>
          <button
            type="button"
            disabled={importing}
            onClick={async () => {
              setImporting(true);
              setError(null);
              try {
                await onImportAttachedBackup();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Import failed.');
              } finally {
                setImporting(false);
              }
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            {importing ? 'Importing...' : 'Import Backup Now'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <p className="text-xs text-slate-600">
            Or upload another StyleInn Accounting JSON backup or CSV customer sheet.
          </p>
          <button
            type="button"
            onClick={downloadSampleCsv}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Sample CSV
          </button>
        </div>

        <label className="flex flex-col items-center justify-center gap-2 p-5 border-2 border-dashed border-slate-300 rounded-xl bg-white hover:border-emerald-500 transition-colors cursor-pointer">
          <Upload className="w-5 h-5 text-slate-400" />
          <span className="text-xs font-semibold text-slate-700">
            Upload StyleInn Backup (.json) or Customer List (.csv)
          </span>
          <input
            type="file"
            accept=".csv,.json,text/csv,application/json"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {error}
          </div>
        )}

        {fullBackup && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
            <div className="font-bold text-slate-900">Full StyleInn Backup Detected</div>
            <div>
              {fullBackup.clients.length} Clients · {fullBackup.invoices.length} Invoices ·{' '}
              {fullBackup.payments.length} Payments · {fullBackup.services.length} Services
            </div>
          </div>
        )}

        {preview.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700">
              Clients Preview ({preview.length})
            </div>
            <div className="max-h-52 overflow-y-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Client / Business</th>
                    <th className="px-3 py-2 font-semibold">Phone</th>
                    <th className="px-3 py-2 font-semibold">Domain</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {preview.slice(0, 50).map((row, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {row.name}
                        {row.company && (
                          <span className="text-slate-400"> · {row.company}</span>
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600 whitespace-nowrap">
                        {row.phone}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-500 truncate max-w-[140px]">
                        {row.domainName || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={preview.length === 0 || importing}
            onClick={async () => {
              setImporting(true);
              try {
                if (fullBackup) {
                  await onImportFullBackup(fullBackup);
                } else {
                  await onImport(preview);
                }
              } finally {
                setImporting(false);
              }
            }}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-sm cursor-pointer"
          >
            {importing
              ? 'Importing...'
              : fullBackup
                ? `Import Full Backup (${fullBackup.clients.length} Clients)`
                : `Import ${preview.length} Customers`}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

export function WhatsAppShareModal({
  title,
  recipientName,
  phone,
  initialMessage,
  onDownloadPdf,
  onNativeSharePdf,
  onClose,
}: {
  title: string;
  recipientName: string;
  phone: string;
  initialMessage: string;
  onDownloadPdf: () => void;
  onNativeSharePdf: () => Promise<'shared' | 'unsupported' | 'cancelled'>;
  onClose: () => void;
}) {
  const [message, setMessage] = useState(initialMessage);
  const [copied, setCopied] = useState(false);
  const [nativeNote, setNativeNote] = useState<string | null>(null);
  const supportsFileShare = useMemo(() => canNativeShareFiles(), []);

  const waHref = getWhatsAppUrl(phone, message);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleNativePdfShare = async () => {
    const res = await onNativeSharePdf();
    if (res === 'unsupported') {
      onDownloadPdf();
      setNativeNote(
        'Direct PDF file sharing is supported on mobile browsers. Your PDF has been downloaded so you can attach it in WhatsApp.'
      );
    }
  };

  return (
    <ModalShell
      title={title}
      subtitle={`Recipient: ${recipientName} · ${phone || 'No phone saved'}`}
      onClose={onClose}
    >
      <div className="space-y-4 text-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {supportsFileShare && (
            <button
              type="button"
              onClick={handleNativePdfShare}
              className="min-h-[46px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              Share PDF on Mobile
            </button>
          )}
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`min-h-[46px] px-4 py-2.5 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors ${
              supportsFileShare
                ? 'border border-emerald-600 text-emerald-700 hover:bg-emerald-50'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            <MessageCircle className="w-4 h-4" />
            Open WhatsApp Chat
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={onDownloadPdf}
            className={`min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer ${
              supportsFileShare ? 'sm:col-span-2' : ''
            }`}
          >
            <FileDown className="w-4 h-4" />
            Download PDF Copy
          </button>
        </div>

        {nativeNote && (
          <div className="p-3 rounded-xl bg-slate-100 text-xs text-slate-700">
            {nativeNote}
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-slate-700">
              WhatsApp Message Preview
            </label>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Text
                </>
              )}
            </button>
          </div>
          <textarea
            rows={8}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full p-3 rounded-xl border border-slate-300 text-xs font-mono leading-relaxed text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
          />
        </div>
      </div>
    </ModalShell>
  );
}

export function InvoicePreviewModal({
  invoice,
  customer,
  settings,
  balanceInfo,
  otherPendingBalance,
  onClose,
  onDownloadPdf,
  onShareWhatsApp,
  onRecordPayment,
}: {
  invoice: Invoice;
  customer: Customer;
  settings: CompanySettings;
  balanceInfo: InvoiceBalanceInfo;
  otherPendingBalance: number;
  onClose: () => void;
  onDownloadPdf: (options: InvoiceExportOptions) => void;
  onShareWhatsApp: (options: InvoiceExportOptions) => void;
  onRecordPayment: () => void;
}) {
  const [mode, setMode] = useState<'standalone' | 'combined'>('standalone');
  const hasOtherPending = otherPendingBalance > 0;

  const exportOptions: InvoiceExportOptions = {
    standalone: mode === 'standalone',
    paidAmount: balanceInfo.paidAmount,
    dueAmount: balanceInfo.dueAmount,
    previousBalanceOverride: hasOtherPending ? otherPendingBalance : 0,
  };

  const finalDisplayAmount =
    mode === 'combined' && hasOtherPending
      ? balanceInfo.dueAmount + otherPendingBalance
      : balanceInfo.dueAmount;

  const companyName = settings.companyName || 'StyleIn Solutions';
  const companyInitials =
    companyName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'SI';

  const statusTone =
    balanceInfo.status === 'Paid'
      ? 'text-emerald-700 border-emerald-300 bg-emerald-50/70'
      : balanceInfo.status === 'Partial'
        ? 'text-amber-700 border-amber-300 bg-amber-50/70'
        : 'text-rose-700 border-rose-300 bg-rose-50/70';

  const wordsAmount =
    balanceInfo.status === 'Paid' && mode === 'standalone'
      ? invoice.total
      : finalDisplayAmount;

  return (
    <ModalShell
      title={`Invoice ${invoice.invoiceNumber}`}
      subtitle={`Issued ${invoice.date}${invoice.dueDate ? ` · Due ${invoice.dueDate}` : ''} · ${balanceInfo.status}`}
      maxWidth="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-5 text-sm">
        {/* Mode Switch: Standalone vs Combined */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div>
            <div className="text-xs font-bold text-slate-900">
              Generate Mode (PDF & WhatsApp)
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {mode === 'standalone'
                ? 'Shows ONLY this invoice and its date separately.'
                : 'Includes this invoice plus customer’s other unpaid balance.'}
            </div>
          </div>
          <div className="inline-flex p-1 bg-slate-200/80 rounded-xl self-start shrink-0">
            <button
              type="button"
              onClick={() => setMode('standalone')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                mode === 'standalone'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              This Invoice Only
            </button>
            <button
              type="button"
              disabled={!hasOtherPending}
              onClick={() => setMode('combined')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                !hasOtherPending
                  ? 'text-slate-400 cursor-not-allowed'
                  : mode === 'combined'
                    ? 'bg-white text-slate-900 shadow-xs cursor-pointer'
                    : 'text-slate-600 hover:text-slate-900 cursor-pointer'
              }`}
            >
              + Other Dues ({formatPKR(otherPendingBalance)})
            </button>
          </div>
        </div>

        {/* Executive Printable Corporate Invoice Document */}
        <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
          <div className="h-1.5 bg-emerald-600 w-full" />

          {/* Corporate Masthead */}
          <div className="px-5 sm:px-7 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-start justify-between gap-5">
            <div className="flex items-start gap-3.5 min-w-0">
              {settings.logoDataUrl ? (
                <img
                  src={settings.logoDataUrl}
                  alt={companyName}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl object-contain border border-slate-200 bg-white p-1 shrink-0"
                />
              ) : (
                <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-sm tracking-tight shrink-0">
                  {companyInitials}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-lg font-bold tracking-tight text-slate-900">
                  {companyName}
                </div>
                {settings.address && (
                  <div className="text-xs text-slate-600 mt-0.5 max-w-sm">
                    {settings.address}
                  </div>
                )}
                <div className="text-xs text-slate-500 font-mono mt-1">
                  {[settings.phone, settings.email].filter(Boolean).join(' · ')}
                </div>
              </div>
            </div>

            <div className="sm:text-right shrink-0">
              <div className="text-2xl font-bold tracking-tight text-slate-900 leading-none">
                INVOICE
              </div>
              <div className="font-mono text-sm font-bold text-slate-700 mt-1.5">
                {invoice.invoiceNumber}
              </div>
              <div
                className={`inline-block mt-2 px-2.5 py-0.5 border rounded text-[11px] font-bold tracking-wider uppercase ${statusTone}`}
              >
                {balanceInfo.status}
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-7 space-y-6">
            {/* Two-Column Bill To & Metadata Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
              <div className="sm:col-span-7 space-y-1 text-xs">
                <div className="text-[11px] font-bold tracking-wider text-slate-400">
                  BILL TO
                </div>
                <div className="text-base font-bold text-slate-900">
                  {customer.name}
                </div>
                {customer.company && (
                  <div className="font-semibold text-slate-700">{customer.company}</div>
                )}
                {customer.domainName && (
                  <div className="font-mono text-emerald-700">{customer.domainName}</div>
                )}
                <div className="text-slate-600 font-mono">{customer.phone}</div>
                {customer.email && (
                  <div className="text-slate-600">{customer.email}</div>
                )}
                {customer.address && (
                  <div className="text-slate-500 pt-0.5 max-w-sm">
                    {customer.address}
                  </div>
                )}
              </div>

              <div className="sm:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Invoice Date</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {invoice.date}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Due Date</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {invoice.dueDate || 'On Receipt'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Currency</span>
                  <span className="font-mono font-semibold text-slate-900">
                    PKR (Rs.)
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline gap-2">
                  <span className="font-bold text-slate-700">
                    {balanceInfo.status === 'Paid' && mode === 'standalone'
                      ? 'Amount Paid'
                      : 'Balance Due'}
                  </span>
                  <span
                    className={`font-mono tabular-nums text-base font-bold ${
                      finalDisplayAmount > 0 ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    {formatPKR(wordsAmount)}
                  </span>
                </div>
              </div>
            </div>

            {/* Executive Service Line Items Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900 text-white">
                  <tr>
                    <th className="px-3.5 py-3 font-semibold w-10 text-center">#</th>
                    <th className="px-3.5 py-3 font-semibold">Service & Scope</th>
                    <th className="px-3.5 py-3 font-semibold text-center whitespace-nowrap">
                      Qty
                    </th>
                    <th className="px-3.5 py-3 font-semibold text-right whitespace-nowrap">
                      Rate (PKR)
                    </th>
                    <th className="px-3.5 py-3 font-semibold text-right whitespace-nowrap">
                      Amount (PKR)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {invoice.items.map((item, idx) => (
                    <tr
                      key={idx}
                      className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}
                    >
                      <td className="px-3.5 py-3 text-center font-mono text-slate-400">
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="font-semibold text-slate-900 text-sm">
                          {item.name}
                        </div>
                        {item.description && (
                          <div className="text-slate-500 mt-0.5 leading-relaxed whitespace-pre-line">
                            {item.description}
                          </div>
                        )}
                      </td>
                      <td className="px-3.5 py-3 text-center font-mono tabular-nums text-slate-700">
                        {item.qty}
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {formatPKR(item.rate)}
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                        {formatPKR(item.qty * item.rate)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Two-Column Lower Section: Amount in Words + Terms | Totals Breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start">
              <div className="sm:col-span-6 space-y-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-bold tracking-wider text-slate-400">
                    AMOUNT IN WORDS
                  </div>
                  <div className="font-semibold text-slate-900 mt-1">
                    PKR {numberToWordsPKR(wordsAmount)}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-bold tracking-wider text-slate-400">
                    PAYMENT INSTRUCTIONS & TERMS
                  </div>
                  <p className="text-slate-600 mt-1 leading-relaxed">
                    {invoice.notes ||
                      settings.defaultPaymentNote ||
                      'Payable via Bank Transfer, JazzCash, Easypaisa, or Cash.'}
                  </p>
                </div>
              </div>

              <div className="sm:col-span-6 space-y-2 text-xs">
                <div className="flex justify-between px-3 py-1 text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {formatPKR(invoice.subtotal)}
                  </span>
                </div>
                {invoice.discount > 0 && (
                  <div className="flex justify-between px-3 py-1 text-slate-600">
                    <span>Discount</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      - {formatPKR(invoice.discount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between px-3 py-1.5 text-slate-900 font-semibold border-t border-slate-200">
                  <span>Invoice Total</span>
                  <span className="font-mono tabular-nums">
                    {formatPKR(invoice.total)}
                  </span>
                </div>
                {balanceInfo.paidAmount > 0 && (
                  <div className="flex justify-between px-3 py-1 text-emerald-700 font-semibold">
                    <span>Paid (This Invoice)</span>
                    <span className="font-mono tabular-nums">
                      - {formatPKR(balanceInfo.paidAmount)}
                    </span>
                  </div>
                )}
                {mode === 'combined' && hasOtherPending && (
                  <div className="flex justify-between px-3 py-1 text-amber-700 font-semibold">
                    <span>Other Pending Invoices</span>
                    <span className="font-mono tabular-nums">
                      + {formatPKR(otherPendingBalance)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center px-3.5 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold mt-2">
                  <span>
                    {mode === 'combined' && hasOtherPending
                      ? 'Total Payable'
                      : balanceInfo.dueAmount > 0
                        ? 'Pending Due'
                        : 'Balance Due (Settled)'}
                  </span>
                  <span className="font-mono tabular-nums text-base">
                    {formatPKR(finalDisplayAmount)}
                  </span>
                </div>
              </div>
            </div>

            {/* Executive Signatory Footer */}
            <div className="pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-xs">
              <div className="text-slate-400">
                This is a computer-generated invoice and does not require a physical signature.
              </div>
              <div className="sm:text-right shrink-0">
                <div className="w-40 sm:ml-auto border-b border-slate-300 mb-1.5" />
                <div className="font-semibold text-slate-800">Authorized Signatory</div>
                <div className="text-[11px] text-slate-500">For {companyName}</div>
              </div>
            </div>
          </div>

          <div className="h-1 bg-emerald-600 w-full" />
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100">
          {balanceInfo.dueAmount > 0 ? (
            <button
              type="button"
              onClick={onRecordPayment}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Wallet className="w-4 h-4" />
              Record Payment ({formatPKR(balanceInfo.dueAmount)})
            </button>
          ) : (
            <span className="text-xs font-semibold text-emerald-700">
              This invoice is fully paid
            </span>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onDownloadPdf(exportOptions)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              {mode === 'standalone' ? 'Download Separate PDF' : 'Download Combined PDF'}
            </button>
            <button
              type="button"
              onClick={() => onShareWhatsApp(exportOptions)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              Send on WhatsApp
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

export function ConfirmModal({
  title,
  message,
  confirmLabel = 'Delete',
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);

  return (
    <ModalShell title={title} maxWidth="max-w-sm" onClose={onCancel}>
      <div className="space-y-5">
        <p className="text-sm text-slate-600 leading-relaxed">{message}</p>
        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
              } finally {
                setBusy(false);
              }
            }}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-semibold text-sm cursor-pointer"
          >
            {busy ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
