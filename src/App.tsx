import { useMemo, useState } from 'react';
import {
  Briefcase,
  ChevronRight,
  Edit3,
  Eye,
  FileDown,
  FileText,
  LayoutDashboard,
  MessageCircle,
  Plus,
  Search,
  Settings as SettingsIcon,
  Trash2,
  Upload,
  Users,
  Wallet,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { CustomerLedgerView } from './components/CustomerLedgerView';
import {
  ConfirmModal,
  CustomerModal,
  ImportCrmModal,
  InvoiceModal,
  InvoicePreviewModal,
  PaymentModal,
  ServiceModal,
  WhatsAppShareModal,
} from './components/Modals';
import { SettingsView } from './components/SettingsView';
import { useAccountingStore } from './hooks/useAccountingStore';
import {
  computeCustomerSummaries,
  computeInvoiceBalances,
  formatPKR,
  getNextInvoiceNumber,
  PAYMENT_METHODS,
} from './lib/accounting';
import {
  buildInvoiceWhatsAppMessage,
  buildLedgerWhatsAppMessage,
  downloadInvoicePdf,
  downloadLedgerPdf,
  InvoiceExportOptions,
  nativeShareInvoicePdf,
  nativeShareLedgerPdf,
} from './lib/pdfAndShare';
import {
  Customer,
  Invoice,
  InvoiceStatus,
  LedgerRow,
  NavTab,
  Payment,
  PaymentMethod,
  ServiceItem,
} from './types/accounting';

interface ShareSheetState {
  title: string;
  recipientName: string;
  phone: string;
  message: string;
  onDownloadPdf: () => void;
  onNativeSharePdf: () => Promise<'shared' | 'unsupported' | 'cancelled'>;
}

interface ConfirmState {
  title: string;
  message: string;
  onConfirm: () => Promise<void>;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'invoices', label: 'Invoices', icon: FileText },
  { id: 'payments', label: 'Payments', icon: Wallet },
  { id: 'services', label: 'Services', icon: Briefcase },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export default function App() {
  const store = useAccountingStore();

  const [tab, setTab] = useState<NavTab>('dashboard');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  const [customerSearch, setCustomerSearch] = useState('');
  const [customerFilter, setCustomerFilter] = useState<'all' | 'due' | 'settled'>('all');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [invoiceFilter, setInvoiceFilter] = useState<'all' | InvoiceStatus>('all');
  const [invoiceFromDate, setInvoiceFromDate] = useState('');
  const [invoiceToDate, setInvoiceToDate] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentMethod>('all');

  const [customerModal, setCustomerModal] = useState<Partial<Customer> | null>(null);
  const [invoiceModal, setInvoiceModal] = useState<{ customerId?: string } | null>(null);
  const [previewInvoiceId, setPreviewInvoiceId] = useState<string | null>(null);
  const [paymentModal, setPaymentModal] = useState<{
    customerId?: string;
    amount?: number;
    reference?: string;
  } | null>(null);
  const [serviceModal, setServiceModal] = useState<Partial<ServiceItem> | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [backupImporting, setBackupImporting] = useState(false);
  const [shareSheet, setShareSheet] = useState<ShareSheetState | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmState | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  const notify = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3200);
  };

  const summaries = useMemo(
    () => computeCustomerSummaries(store.customers, store.invoices, store.payments),
    [store.customers, store.invoices, store.payments]
  );

  const invoiceBalances = useMemo(
    () => computeInvoiceBalances(store.customers, store.invoices, store.payments),
    [store.customers, store.invoices, store.payments]
  );

  const invoiceStatuses = useMemo(() => {
    const map: Record<string, InvoiceStatus> = {};
    for (const [id, info] of Object.entries(invoiceBalances)) {
      map[id] = info.status;
    }
    return map;
  }, [invoiceBalances]);

  const customerById = useMemo(() => {
    const map: Record<string, Customer> = {};
    for (const c of store.customers) map[c.id] = c;
    return map;
  }, [store.customers]);

  const kpis = useMemo(() => {
    let totalReceivable = 0;
    let totalBilled = 0;
    let totalCollected = 0;
    let customersWithDues = 0;

    for (const c of store.customers) {
      const s = summaries[c.id];
      if (!s) continue;
      if (s.balance > 0) {
        totalReceivable += s.balance;
        customersWithDues += 1;
      }
      totalBilled += s.billed;
      totalCollected += s.paid;
    }

    return {
      totalReceivable,
      totalBilled,
      totalCollected,
      customersWithDues,
    };
  }, [store.customers, summaries]);

  const activeCustomer = selectedCustomerId ? customerById[selectedCustomerId] ?? null : null;
  const hasImportedAttachedBackup = useMemo(
    () => store.customers.some((c) => c.id.startsWith('imp_')),
    [store.customers]
  );

  const handleQuickImportAttachedBackup = async () => {
    setBackupImporting(true);
    try {
      const result = await store.importAttachedStyleInnBackup();
      notify(
        `Imported ${result.clients} clients, ${result.invoices} invoices, ${result.payments} payments & ${result.services} services`
      );
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Failed to import StyleInn backup',
        'err'
      );
    } finally {
      setBackupImporting(false);
    }
  };

  if (!store.authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm font-medium text-slate-500">Loading StyleIn Solutions...</div>
      </div>
    );
  }

  if (!store.user || !store.settings) {
    return (
      <AuthGate
        loading={store.authLoading}
        error={store.authError}
        onSignIn={store.signInWithGoogle}
      />
    );
  }

  const currentSettings = store.settings;

  const getInvoiceBalanceInfo = (invoice: Invoice) =>
    invoiceBalances[invoice.id] || {
      status: 'Unpaid' as InvoiceStatus,
      paidAmount: 0,
      dueAmount: invoice.total,
    };

  const openInvoicePdf = (invoice: Invoice, options?: InvoiceExportOptions) => {
    const cust = customerById[invoice.customerId];
    if (!cust) return;
    const bal = getInvoiceBalanceInfo(invoice);
    const resolvedOpts: InvoiceExportOptions = options ?? {
      standalone: true,
      paidAmount: bal.paidAmount,
      dueAmount: bal.dueAmount,
    };
    downloadInvoicePdf(invoice, cust, currentSettings, bal.status, resolvedOpts);
    notify(`Downloaded ${invoice.invoiceNumber}_${invoice.date}.pdf`);
  };

  const openInvoiceShare = (invoice: Invoice, options?: InvoiceExportOptions) => {
    const cust = customerById[invoice.customerId];
    if (!cust) return;
    const bal = getInvoiceBalanceInfo(invoice);
    const resolvedOpts: InvoiceExportOptions = options ?? {
      standalone: true,
      paidAmount: bal.paidAmount,
      dueAmount: bal.dueAmount,
    };
    setShareSheet({
      title: `Share Invoice ${invoice.invoiceNumber} (${invoice.date})`,
      recipientName: cust.name,
      phone: cust.phone,
      message: buildInvoiceWhatsAppMessage(invoice, cust, currentSettings, resolvedOpts),
      onDownloadPdf: () => {
        downloadInvoicePdf(invoice, cust, currentSettings, bal.status, resolvedOpts);
        notify(`Downloaded ${invoice.invoiceNumber}_${invoice.date}.pdf`);
      },
      onNativeSharePdf: () =>
        nativeShareInvoicePdf(invoice, cust, currentSettings, bal.status, resolvedOpts),
    });
  };

  const openLedgerShare = (
    customer: Customer,
    rows: LedgerRow[],
    rangeLabel: string
  ) => {
    const sum = summaries[customer.id] || {
      opening: 0,
      billed: 0,
      paid: 0,
      balance: 0,
      invoiceCount: 0,
      paymentCount: 0,
    };
    setShareSheet({
      title: `Share Account Statement`,
      recipientName: customer.name,
      phone: customer.phone,
      message: buildLedgerWhatsAppMessage(customer, sum, currentSettings),
      onDownloadPdf: () => {
        downloadLedgerPdf(customer, rows, sum, currentSettings, rangeLabel);
        notify(`Downloaded ledger for ${customer.name}`);
      },
      onNativeSharePdf: () =>
        nativeShareLedgerPdf(customer, rows, sum, currentSettings, rangeLabel),
    });
  };

  const filteredCustomers = store.customers.filter((c) => {
    const q = customerSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.company.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    const bal = summaries[c.id]?.balance ?? 0;
    if (customerFilter === 'due') return bal > 0;
    if (customerFilter === 'settled') return bal <= 0;
    return true;
  });

  const filteredInvoices = store.invoices.filter((inv) => {
    const cust = customerById[inv.customerId];
    const status = invoiceStatuses[inv.id] || 'Unpaid';
    if (invoiceFilter !== 'all' && status !== invoiceFilter) return false;
    if (invoiceFromDate && inv.date < invoiceFromDate) return false;
    if (invoiceToDate && inv.date > invoiceToDate) return false;
    const q = invoiceSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      inv.invoiceNumber.toLowerCase().includes(q) ||
      inv.date.toLowerCase().includes(q) ||
      (cust?.name.toLowerCase().includes(q) ?? false) ||
      (cust?.company.toLowerCase().includes(q) ?? false)
    );
  });

  const filteredPayments = store.payments.filter((p) => {
    if (paymentFilter !== 'all' && p.method !== paymentFilter) return false;
    return true;
  });

  const outstandingCustomers = store.customers
    .filter((c) => (summaries[c.id]?.balance ?? 0) > 0)
    .sort((a, b) => (summaries[b.id]?.balance ?? 0) - (summaries[a.id]?.balance ?? 0));

  const statusTextClass = (status: InvoiceStatus) => {
    if (status === 'Paid') return 'text-emerald-700';
    if (status === 'Partial') return 'text-amber-700';
    return 'text-rose-600';
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900">
      {/* Desktop QuickBooks-Style Sidebar */}
      <aside className="hidden md:flex md:flex-col w-64 bg-slate-900 text-slate-100 shrink-0 sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-slate-800 flex items-center gap-3">
          {currentSettings.logoDataUrl ? (
            <img
              src={currentSettings.logoDataUrl}
              alt={currentSettings.companyName}
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-lg object-contain bg-white p-1 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
              SI
            </div>
          )}
          <span className="font-bold text-sm tracking-tight text-white truncate">
            {currentSettings.companyName}
          </span>
        </div>

        <div className="p-4">
          <button
            type="button"
            onClick={() => setInvoiceModal({})}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Invoice
          </button>
        </div>

        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id && !selectedCustomerId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setSelectedCustomerId(null);
                }}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-slate-800 text-emerald-400'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-slate-800 text-xs text-slate-400">
          PKR Accounting · {store.user.email}
        </div>
      </aside>

      {/* Content Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-8">
        {/* Compact Mobile Top App Bar (52px) */}
        <header className="md:hidden sticky top-0 z-30 h-[52px] bg-slate-900 text-white px-4 flex items-center justify-between gap-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            {currentSettings.logoDataUrl ? (
              <img
                src={currentSettings.logoDataUrl}
                alt={currentSettings.companyName}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-md object-contain bg-white p-0.5 shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-md bg-emerald-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                SI
              </div>
            )}
            <span className="font-bold text-sm tracking-tight truncate whitespace-nowrap">
              {currentSettings.companyName}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setInvoiceModal({})}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New Invoice
          </button>
        </header>

        {/* Main Viewport */}
        <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6">
          {store.dataLoading ? (
            <div className="space-y-4">
              <div className="h-8 w-48 bg-slate-200/70 rounded-lg animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-24 bg-white border border-slate-200 rounded-2xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-64 bg-white border border-slate-200 rounded-2xl animate-pulse" />
            </div>
          ) : activeCustomer ? (
            <CustomerLedgerView
              customer={activeCustomer}
              summary={
                summaries[activeCustomer.id] || {
                  opening: 0,
                  billed: 0,
                  paid: 0,
                  balance: 0,
                  invoiceCount: 0,
                  paymentCount: 0,
                }
              }
              invoices={store.invoices.filter((i) => i.customerId === activeCustomer.id)}
              payments={store.payments.filter((p) => p.customerId === activeCustomer.id)}
              invoiceBalances={invoiceBalances}
              settings={currentSettings}
              onBack={() => setSelectedCustomerId(null)}
              onEditCustomer={() => setCustomerModal(activeCustomer)}
              onNewInvoice={() => setInvoiceModal({ customerId: activeCustomer.id })}
              onReceivePayment={() => setPaymentModal({ customerId: activeCustomer.id })}
              onPreviewInvoice={(inv) => setPreviewInvoiceId(inv.id)}
              onPayInvoice={(inv, dueAmt) =>
                setPaymentModal({
                  customerId: activeCustomer.id,
                  amount: dueAmt,
                  reference: inv.invoiceNumber,
                })
              }
              onDownloadInvoice={(inv) => openInvoicePdf(inv)}
              onShareInvoice={(inv) => openInvoiceShare(inv)}
              onDeleteInvoice={(inv) =>
                setConfirmDialog({
                  title: 'Delete Invoice',
                  message: `Remove invoice ${inv.invoiceNumber} (${formatPKR(inv.total)}) from ${activeCustomer.name}'s ledger?`,
                  onConfirm: async () => {
                    await store.deleteInvoice(inv.id);
                    setConfirmDialog(null);
                    notify(`Deleted ${inv.invoiceNumber}`);
                  },
                })
              }
              onDeletePayment={(pay) =>
                setConfirmDialog({
                  title: 'Delete Payment',
                  message: `Remove payment of ${formatPKR(pay.amount)} (${pay.method})? The customer's balance will recalculate automatically.`,
                  onConfirm: async () => {
                    await store.deletePayment(pay.id);
                    setConfirmDialog(null);
                    notify('Payment removed');
                  },
                })
              }
              onDownloadLedger={(rows, rangeLabel) => {
                downloadLedgerPdf(
                  activeCustomer,
                  rows,
                  summaries[activeCustomer.id] || {
                    opening: 0,
                    billed: 0,
                    paid: 0,
                    balance: 0,
                    invoiceCount: 0,
                    paymentCount: 0,
                  },
                  currentSettings,
                  rangeLabel
                );
                notify('Ledger PDF downloaded');
              }}
              onShareLedger={(rows, rangeLabel) =>
                openLedgerShare(activeCustomer, rows, rangeLabel)
              }
            />
          ) : (
            <>
              {/* DASHBOARD VIEW */}
              {tab === 'dashboard' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                        Receivables Overview
                      </h1>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Live customer balances, PKR invoices, and payment collections
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPaymentModal({})}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Wallet className="w-4 h-4 text-emerald-600" />
                        Receive Payment
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomerModal({})}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        Add Customer
                      </button>
                    </div>
                  </div>

                  {!hasImportedAttachedBackup && (
                    <div className="bg-white border border-emerald-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="text-sm font-bold text-slate-900">
                          StyleInn Accounting Backup Ready to Import
                        </div>
                        <p className="text-xs text-slate-600">
                          Import your attached backup file with 9 clients (domain & hosting details), 27 invoices, payment records, 10 services, and company details directly into your cloud database.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={backupImporting}
                        onClick={handleQuickImportAttachedBackup}
                        className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        {backupImporting ? 'Importing Data...' : 'Import StyleInn Backup'}
                      </button>
                    </div>
                  )}

                  {/* Single-elevation 4-column KPI strip */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-2xl divide-y lg:divide-y-0 divide-x divide-slate-200 overflow-hidden">
                    <div className="p-4 sm:p-5">
                      <div className="text-xs font-medium text-slate-500">
                        Total Receivable
                      </div>
                      <div className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-rose-600 mt-1">
                        {formatPKR(kpis.totalReceivable)}
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        {kpis.customersWithDues} customer
                        {kpis.customersWithDues === 1 ? '' : 's'} pending
                      </div>
                    </div>
                    <div className="p-4 sm:p-5">
                      <div className="text-xs font-medium text-slate-500">
                        Total Collected
                      </div>
                      <div className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                        {formatPKR(kpis.totalCollected)}
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        {store.payments.length} payment
                        {store.payments.length === 1 ? '' : 's'} received
                      </div>
                    </div>
                    <div className="p-4 sm:p-5">
                      <div className="text-xs font-medium text-slate-500">
                        Total Invoiced
                      </div>
                      <div className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                        {formatPKR(kpis.totalBilled)}
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        {store.invoices.length} invoice
                        {store.invoices.length === 1 ? '' : 's'} issued
                      </div>
                    </div>
                    <div className="p-4 sm:p-5">
                      <div className="text-xs font-medium text-slate-500">
                        Active Customers
                      </div>
                      <div className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                        {store.customers.length}
                      </div>
                      <div className="text-xs text-slate-400 mt-1">
                        {store.services.length} services configured
                      </div>
                    </div>
                  </div>

                  {/* Outstanding Customer Balances Table */}
                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                    <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
                      <h2 className="text-sm font-bold text-slate-900">
                        Outstanding Balances
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab('customers')}
                        className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        All Customers
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                          <tr>
                            <th className="px-4 py-3 font-semibold">Customer</th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              Billed
                            </th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              Paid
                            </th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              Balance Due
                            </th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {outstandingCustomers.length === 0 ? (
                            <tr>
                              <td
                                colSpan={5}
                                className="px-4 py-10 text-center text-sm text-slate-500"
                              >
                                <div className="space-y-3">
                                  <p>
                                    {store.customers.length === 0
                                      ? 'No customers yet. Add your first customer or import from StyleIn CRM.'
                                      : 'All customer accounts are settled with zero pending dues.'}
                                  </p>
                                  {store.customers.length === 0 && (
                                    <div className="inline-flex flex-wrap justify-center gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setCustomerModal({})}
                                        className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                                      >
                                        Add First Customer
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setImportModalOpen(true)}
                                        className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
                                      >
                                        Import StyleIn CRM CSV
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ) : (
                            outstandingCustomers.slice(0, 8).map((c) => {
                              const st = summaries[c.id];
                              const custPendingInvs = store.invoices
                                .filter(
                                  (inv) =>
                                    inv.customerId === c.id &&
                                    (invoiceBalances[inv.id]?.dueAmount ?? inv.total) > 0
                                )
                                .sort((a, b) => b.date.localeCompare(a.date));
                              return (
                                <tr
                                  key={c.id}
                                  className="hover:bg-slate-50/80 transition-colors align-top"
                                >
                                  <td className="px-4 py-3">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedCustomerId(c.id)}
                                      className="font-semibold text-slate-900 hover:text-emerald-700 text-left cursor-pointer"
                                    >
                                      {c.name}
                                    </button>
                                    <div className="text-xs text-slate-500 font-mono">
                                      {c.phone}
                                      {c.company ? ` · ${c.company}` : ''}
                                    </div>
                                    {custPendingInvs.length > 0 && (
                                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                                        {custPendingInvs.map((inv, idx) => {
                                          const due =
                                            invoiceBalances[inv.id]?.dueAmount ?? inv.total;
                                          return (
                                            <button
                                              key={inv.id}
                                              type="button"
                                              onClick={() => setPreviewInvoiceId(inv.id)}
                                              className="text-left text-slate-600 hover:text-emerald-700 hover:underline font-mono tabular-nums cursor-pointer"
                                            >
                                              <span className="font-semibold text-slate-800">
                                                {inv.invoiceNumber}
                                              </span>{' '}
                                              ({inv.date} ·{' '}
                                              <span className="text-rose-600 font-semibold">
                                                {formatPKR(due)}
                                              </span>
                                              {idx === 0 && custPendingInvs.length > 1
                                                ? ' · Latest'
                                                : ''}
                                              )
                                            </button>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                    {formatPKR(st.billed)}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                                    {formatPKR(st.paid)}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-rose-600 whitespace-nowrap">
                                    <div>{formatPKR(st.balance)}</div>
                                    {custPendingInvs.length > 1 && (
                                      <div className="text-[11px] font-sans font-medium text-slate-400">
                                        {custPendingInvs.length} separate invoices
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-4 py-3 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPaymentModal({ customerId: c.id })
                                        }
                                        className="min-h-[36px] px-3 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold cursor-pointer"
                                      >
                                        Receive
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setSelectedCustomerId(c.id)}
                                        className="min-h-[36px] px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                                      >
                                        Ledger
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Recent Invoices Table */}
                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                    <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
                      <h2 className="text-sm font-bold text-slate-900">
                        Recent Invoices
                      </h2>
                      <button
                        type="button"
                        onClick={() => setTab('invoices')}
                        className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        All Invoices
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                          <tr>
                            <th className="px-4 py-3 font-semibold whitespace-nowrap">
                              Invoice #
                            </th>
                            <th className="px-4 py-3 font-semibold">Customer</th>
                            <th className="px-4 py-3 font-semibold whitespace-nowrap">
                              Date
                            </th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              Amount
                            </th>
                            <th className="px-4 py-3 font-semibold whitespace-nowrap">
                              Status
                            </th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              PDF / WhatsApp
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {store.invoices.length === 0 ? (
                            <tr>
                              <td
                                colSpan={6}
                                className="px-4 py-8 text-center text-sm text-slate-500"
                              >
                                No invoices created yet.
                              </td>
                            </tr>
                          ) : (
                            store.invoices.slice(0, 6).map((inv) => {
                              const cust = customerById[inv.customerId];
                              const bal = getInvoiceBalanceInfo(inv);
                              return (
                                <tr
                                  key={inv.id}
                                  className="hover:bg-slate-50/80 transition-colors"
                                >
                                  <td className="px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => setPreviewInvoiceId(inv.id)}
                                      className="hover:text-emerald-700 hover:underline cursor-pointer"
                                    >
                                      {inv.invoiceNumber}
                                    </button>
                                  </td>
                                  <td className="px-4 py-3 text-slate-800">
                                    {cust ? (
                                      <button
                                        type="button"
                                        onClick={() => setSelectedCustomerId(cust.id)}
                                        className="font-medium hover:text-emerald-700 cursor-pointer"
                                      >
                                        {cust.name}
                                      </button>
                                    ) : (
                                      'Unknown'
                                    )}
                                  </td>
                                  <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                                    {inv.date}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                                    <div>{formatPKR(inv.total)}</div>
                                    {bal.dueAmount > 0 && bal.dueAmount !== inv.total && (
                                      <div className="text-[11px] text-rose-600">
                                        Due {formatPKR(bal.dueAmount)}
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-4 py-3 whitespace-nowrap">
                                    <span
                                      className={`text-xs font-semibold ${statusTextClass(bal.status)}`}
                                    >
                                      {bal.status}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => setPreviewInvoiceId(inv.id)}
                                        title="View Separate Invoice"
                                        aria-label="View Separate Invoice"
                                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                                      >
                                        <Eye className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openInvoicePdf(inv)}
                                        title="Download Separate PDF"
                                        aria-label="Download Separate PDF"
                                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                                      >
                                        <FileDown className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openInvoiceShare(inv)}
                                        title="Send Separate Invoice on WhatsApp"
                                        aria-label="Send Separate Invoice on WhatsApp"
                                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                                      >
                                        <MessageCircle className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* CUSTOMERS VIEW */}
              {tab === 'customers' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="text-xl font-bold text-slate-900">Customers</h1>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Select any customer to view their complete transaction ledger
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setImportModalOpen(true)}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Upload className="w-4 h-4 text-slate-600" />
                        Import StyleIn CRM
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomerModal({})}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        Add Customer
                      </button>
                    </div>
                  </div>

                  {/* Search + Filter Bar */}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                        placeholder="Search by customer name, company, or phone..."
                        className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                      />
                    </div>
                    <div className="inline-flex p-1 bg-slate-200/70 rounded-xl self-start">
                      {(
                        [
                          ['all', 'All'],
                          ['due', 'Pending Dues'],
                          ['settled', 'Settled'],
                        ] as const
                      ).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setCustomerFilter(val)}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                            customerFilter === val
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                          <tr>
                            <th className="px-4 py-3 font-semibold">
                              Customer / Company
                            </th>
                            <th className="px-4 py-3 font-semibold whitespace-nowrap">
                              Phone
                            </th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              Billed
                            </th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              Paid
                            </th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              Balance
                            </th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredCustomers.length === 0 ? (
                            <tr>
                              <td
                                colSpan={6}
                                className="px-4 py-10 text-center text-sm text-slate-500"
                              >
                                No customers match your search.
                              </td>
                            </tr>
                          ) : (
                            filteredCustomers.map((c) => {
                              const st = summaries[c.id] || {
                                opening: 0,
                                billed: 0,
                                paid: 0,
                                balance: 0,
                              };
                              return (
                                <tr
                                  key={c.id}
                                  className="hover:bg-slate-50/80 transition-colors"
                                >
                                  <td className="px-4 py-3">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedCustomerId(c.id)}
                                      className="font-semibold text-slate-900 hover:text-emerald-700 inline-flex items-center gap-1 text-left cursor-pointer"
                                    >
                                      <span>{c.name}</span>
                                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                                    </button>
                                    {(c.company || c.domainName) && (
                                      <div className="text-xs text-slate-500">
                                        {c.company}
                                        {c.company && c.domainName ? ' · ' : ''}
                                        {c.domainName && (
                                          <span className="font-mono text-slate-400">
                                            {c.domainName}
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                                    {c.phone}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                                    {formatPKR(st.billed)}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                                    {formatPKR(st.paid)}
                                  </td>
                                  <td
                                    className={`px-4 py-3 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                                      st.balance > 0 ? 'text-rose-600' : 'text-emerald-700'
                                    }`}
                                  >
                                    {formatPKR(st.balance)}
                                  </td>
                                  <td className="px-4 py-3 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedCustomerId(c.id)}
                                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                                      >
                                        Ledger
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setInvoiceModal({ customerId: c.id })
                                        }
                                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold cursor-pointer"
                                      >
                                        + Invoice
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setCustomerModal(c)}
                                        aria-label="Edit customer"
                                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                                      >
                                        <Edit3 className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setConfirmDialog({
                                            title: 'Delete Customer',
                                            message: `Delete ${c.name} along with all their invoices and payment records? This cannot be undone.`,
                                            onConfirm: async () => {
                                              await store.deleteCustomer(c.id);
                                              setConfirmDialog(null);
                                              notify(`Deleted ${c.name}`);
                                            },
                                          })
                                        }
                                        aria-label="Delete customer"
                                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* INVOICES VIEW */}
              {tab === 'invoices' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="text-xl font-bold text-slate-900">Invoices</h1>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Create PKR invoices, export PDFs, and share directly on WhatsApp
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInvoiceModal({})}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Create Invoice
                    </button>
                  </div>

                  <div className="flex flex-col lg:flex-row gap-3">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={invoiceSearch}
                        onChange={(e) => setInvoiceSearch(e.target.value)}
                        placeholder="Search by invoice #, date, or customer..."
                        className="w-full min-h-[44px] pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <input
                        type="date"
                        value={invoiceFromDate}
                        onChange={(e) => setInvoiceFromDate(e.target.value)}
                        aria-label="Invoice from date"
                        className="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700"
                      />
                      <span className="text-slate-400">to</span>
                      <input
                        type="date"
                        value={invoiceToDate}
                        onChange={(e) => setInvoiceToDate(e.target.value)}
                        aria-label="Invoice to date"
                        className="min-h-[44px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700"
                      />
                      {(invoiceFromDate || invoiceToDate) && (
                        <button
                          type="button"
                          onClick={() => {
                            setInvoiceFromDate('');
                            setInvoiceToDate('');
                          }}
                          className="min-h-[38px] px-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="inline-flex p-1 bg-slate-200/70 rounded-xl self-start">
                      {(['all', 'Unpaid', 'Partial', 'Paid'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setInvoiceFilter(st)}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                            invoiceFilter === st
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {st === 'all' ? 'All' : st}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                          <tr>
                            <th className="px-4 py-3 font-semibold whitespace-nowrap">
                              Invoice #
                            </th>
                            <th className="px-4 py-3 font-semibold">Customer</th>
                            <th className="px-4 py-3 font-semibold whitespace-nowrap">
                              Invoice Date
                            </th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              Invoice Total
                            </th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              Pending Due
                            </th>
                            <th className="px-4 py-3 font-semibold whitespace-nowrap">
                              Status
                            </th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              Separate Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredInvoices.length === 0 ? (
                            <tr>
                              <td
                                colSpan={7}
                                className="px-4 py-10 text-center text-sm text-slate-500"
                              >
                                No invoices found.
                              </td>
                            </tr>
                          ) : (
                            filteredInvoices.map((inv) => {
                              const cust = customerById[inv.customerId];
                              const bal = getInvoiceBalanceInfo(inv);
                              return (
                                <tr
                                  key={inv.id}
                                  className="hover:bg-slate-50/80 transition-colors"
                                >
                                  <td className="px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => setPreviewInvoiceId(inv.id)}
                                      className="hover:text-emerald-700 hover:underline cursor-pointer"
                                    >
                                      {inv.invoiceNumber}
                                    </button>
                                  </td>
                                  <td className="px-4 py-3">
                                    {cust ? (
                                      <button
                                        type="button"
                                        onClick={() => setSelectedCustomerId(cust.id)}
                                        className="font-medium text-slate-900 hover:text-emerald-700 cursor-pointer"
                                      >
                                        {cust.name}
                                      </button>
                                    ) : (
                                      'Unknown'
                                    )}
                                  </td>
                                  <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                                    {inv.date}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                                    {formatPKR(inv.total)}
                                  </td>
                                  <td
                                    className={`px-4 py-3 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                                      bal.dueAmount > 0
                                        ? 'text-rose-600'
                                        : 'text-emerald-700'
                                    }`}
                                  >
                                    {bal.dueAmount > 0 ? formatPKR(bal.dueAmount) : 'Settled'}
                                  </td>
                                  <td className="px-4 py-3 whitespace-nowrap">
                                    <span
                                      className={`text-xs font-semibold ${statusTextClass(bal.status)}`}
                                    >
                                      {bal.status}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => setPreviewInvoiceId(inv.id)}
                                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Eye className="w-3.5 h-3.5" />
                                        View
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openInvoicePdf(inv)}
                                        title="Download Separate PDF"
                                        aria-label="Download Separate PDF"
                                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                                      >
                                        <FileDown className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => openInvoiceShare(inv)}
                                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <MessageCircle className="w-3.5 h-3.5" />
                                        WhatsApp
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setConfirmDialog({
                                            title: 'Delete Invoice',
                                            message: `Delete invoice ${inv.invoiceNumber}?`,
                                            onConfirm: async () => {
                                              await store.deleteInvoice(inv.id);
                                              setConfirmDialog(null);
                                              notify(`Deleted ${inv.invoiceNumber}`);
                                            },
                                          })
                                        }
                                        aria-label="Delete invoice"
                                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* PAYMENTS VIEW */}
              {tab === 'payments' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="text-xl font-bold text-slate-900">
                        Payments Received
                      </h1>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Full and partial receipts via JazzCash, Easypaisa, Bank Transfer, and Cash
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPaymentModal({})}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Receive Payment
                    </button>
                  </div>

                  <div className="inline-flex flex-wrap p-1 bg-slate-200/70 rounded-xl">
                    {(['all', ...PAYMENT_METHODS] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentFilter(m)}
                        className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          paymentFilter === m
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {m === 'all' ? 'All Sources' : m}
                      </button>
                    ))}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                          <tr>
                            <th className="px-4 py-3 font-semibold whitespace-nowrap">
                              Date
                            </th>
                            <th className="px-4 py-3 font-semibold">Customer</th>
                            <th className="px-4 py-3 font-semibold whitespace-nowrap">
                              Payment Source
                            </th>
                            <th className="px-4 py-3 font-semibold">
                              Reference / Notes
                            </th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              Amount
                            </th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              Action
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredPayments.length === 0 ? (
                            <tr>
                              <td
                                colSpan={6}
                                className="px-4 py-10 text-center text-sm text-slate-500"
                              >
                                No payments recorded yet.
                              </td>
                            </tr>
                          ) : (
                            filteredPayments.map((pay) => {
                              const cust = customerById[pay.customerId];
                              return (
                                <tr
                                  key={pay.id}
                                  className="hover:bg-slate-50/80 transition-colors"
                                >
                                  <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                                    {pay.date}
                                  </td>
                                  <td className="px-4 py-3">
                                    {cust ? (
                                      <button
                                        type="button"
                                        onClick={() => setSelectedCustomerId(cust.id)}
                                        className="font-semibold text-slate-900 hover:text-emerald-700 cursor-pointer"
                                      >
                                        {cust.name}
                                      </button>
                                    ) : (
                                      'Unknown'
                                    )}
                                  </td>
                                  <td className="px-4 py-3 text-xs font-semibold text-slate-700 whitespace-nowrap">
                                    {pay.method}
                                  </td>
                                  <td className="px-4 py-3 text-xs text-slate-500">
                                    {[pay.reference, pay.notes].filter(Boolean).join(' · ') ||
                                      '—'}
                                  </td>
                                  <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-emerald-700 whitespace-nowrap">
                                    {formatPKR(pay.amount)}
                                  </td>
                                  <td className="px-4 py-3 text-right whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setConfirmDialog({
                                          title: 'Delete Payment',
                                          message: `Delete this ${formatPKR(pay.amount)} (${pay.method}) payment record?`,
                                          onConfirm: async () => {
                                            await store.deletePayment(pay.id);
                                            setConfirmDialog(null);
                                            notify('Payment deleted');
                                          },
                                        })
                                      }
                                      aria-label="Delete payment"
                                      className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* SERVICES VIEW */}
              {tab === 'services' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="text-xl font-bold text-slate-900">
                        Services Catalog
                      </h1>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Domain, hosting, and client website management packages ready for invoicing
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await store.syncClientServicesCatalog();
                            notify(
                              res.removed === 0 && res.upserted === 0
                                ? 'Services catalog is already up to date'
                                : `Services synced (${res.upserted} updated, ${res.removed} removed)`
                            );
                          } catch (err) {
                            notify(
                              err instanceof Error ? err.message : 'Failed to sync services',
                              'err'
                            );
                          }
                        }}
                        className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        Sync Services
                      </button>
                      <button
                        type="button"
                        onClick={() => setServiceModal({})}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        Add Service
                      </button>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                          <tr>
                            <th className="px-4 py-3 font-semibold">Service</th>
                            <th className="px-4 py-3 font-semibold">Description</th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              Default Rate (PKR)
                            </th>
                            <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                              Actions
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {store.services.map((srv) => (
                            <tr
                              key={srv.id}
                              className="hover:bg-slate-50/80 transition-colors"
                            >
                              <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                                {srv.name}
                              </td>
                              <td className="px-4 py-3 text-xs text-slate-500">
                                {srv.description || '—'}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                                {formatPKR(srv.defaultRate)}
                              </td>
                              <td className="px-4 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setServiceModal(srv)}
                                    aria-label="Edit service"
                                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDialog({
                                        title: 'Remove Service',
                                        message: `Remove "${srv.name}" from the services catalog? Existing invoices will not be affected.`,
                                        onConfirm: async () => {
                                          await store.deleteService(srv.id);
                                          setConfirmDialog(null);
                                          notify('Service removed');
                                        },
                                      })
                                    }
                                    aria-label="Delete service"
                                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* SETTINGS VIEW */}
              {tab === 'settings' && (
                <SettingsView
                  settings={currentSettings}
                  adminEmail={store.user.email || ''}
                  onSave={async (input) => {
                    await store.saveSettings(input);
                    notify('Company settings saved');
                  }}
                  onSignOut={store.signOutUser}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Fixed Mobile Bottom Tab Bar (56px, thumb-zone anchored) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-6 pb-safe"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id && !selectedCustomerId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setSelectedCustomerId(null);
              }}
              className={`min-h-[54px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                active ? 'text-emerald-700' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      {customerModal && (
        <CustomerModal
          initial={customerModal}
          onClose={() => setCustomerModal(null)}
          onSave={async (input) => {
            await store.saveCustomer(input);
            setCustomerModal(null);
            notify(input.id ? 'Customer updated' : 'Customer added');
          }}
        />
      )}

      {invoiceModal && (
        <InvoiceModal
          initialCustomerId={invoiceModal.customerId}
          customers={store.customers}
          services={store.services}
          summaries={summaries}
          nextInvoiceNumber={getNextInvoiceNumber(
            currentSettings.invoicePrefix,
            store.invoices
          )}
          defaultNote={currentSettings.defaultPaymentNote}
          onClose={() => setInvoiceModal(null)}
          onSave={async (input, postAction) => {
            const created = await store.saveInvoice(input);
            setInvoiceModal(null);
            notify(`Invoice ${created.invoiceNumber} created`);
            const exportOpts: InvoiceExportOptions = {
              standalone: !created.includePrevBalance,
              paidAmount: input.initialPayment?.amount ?? 0,
              dueAmount: Math.max(0, created.total - (input.initialPayment?.amount ?? 0)),
              previousBalanceOverride: created.includePrevBalance
                ? created.prevBalanceSnapshot
                : 0,
            };
            if (postAction === 'pdf') {
              openInvoicePdf(created, exportOpts);
            } else if (postAction === 'whatsapp') {
              openInvoiceShare(created, exportOpts);
            }
          }}
        />
      )}

      {previewInvoiceId &&
        (() => {
          const previewInv = store.invoices.find((i) => i.id === previewInvoiceId);
          const previewCust = previewInv ? customerById[previewInv.customerId] : null;
          if (!previewInv || !previewCust) return null;
          const bal = getInvoiceBalanceInfo(previewInv);
          const totalCustBalance = summaries[previewCust.id]?.balance ?? 0;
          const otherPending = Math.max(0, totalCustBalance - bal.dueAmount);
          return (
            <InvoicePreviewModal
              invoice={previewInv}
              customer={previewCust}
              settings={currentSettings}
              balanceInfo={bal}
              otherPendingBalance={otherPending}
              onClose={() => setPreviewInvoiceId(null)}
              onDownloadPdf={(opts) => openInvoicePdf(previewInv, opts)}
              onShareWhatsApp={(opts) => {
                setPreviewInvoiceId(null);
                openInvoiceShare(previewInv, opts);
              }}
              onRecordPayment={() => {
                setPreviewInvoiceId(null);
                setPaymentModal({
                  customerId: previewCust.id,
                  amount: bal.dueAmount,
                  reference: previewInv.invoiceNumber,
                });
              }}
            />
          );
        })()}

      {paymentModal && (
        <PaymentModal
          initialCustomerId={paymentModal.customerId}
          initialAmount={paymentModal.amount}
          initialReference={paymentModal.reference}
          customers={store.customers}
          summaries={summaries}
          onClose={() => setPaymentModal(null)}
          onSave={async (input) => {
            await store.savePayment(input);
            setPaymentModal(null);
            notify(`Payment of ${formatPKR(input.amount)} recorded`);
          }}
        />
      )}

      {serviceModal && (
        <ServiceModal
          initial={serviceModal}
          onClose={() => setServiceModal(null)}
          onSave={async (input) => {
            await store.saveService(input);
            setServiceModal(null);
            notify(input.id ? 'Service updated' : 'Service added');
          }}
        />
      )}

      {importModalOpen && (
        <ImportCrmModal
          onClose={() => setImportModalOpen(false)}
          onImport={async (rows) => {
            const count = await store.importCustomersBatch(rows);
            setImportModalOpen(false);
            notify(`Imported ${count} customers from StyleIn CRM`);
          }}
          onImportFullBackup={async (backup) => {
            const res = await store.importStyleInnBackup(backup);
            setImportModalOpen(false);
            notify(
              `Imported ${res.clients} clients, ${res.invoices} invoices, ${res.payments} payments & ${res.services} services`
            );
          }}
          onImportAttachedBackup={async () => {
            const res = await store.importAttachedStyleInnBackup();
            setImportModalOpen(false);
            notify(
              `Imported ${res.clients} clients, ${res.invoices} invoices, ${res.payments} payments & ${res.services} services`
            );
          }}
        />
      )}

      {shareSheet && (
        <WhatsAppShareModal
          title={shareSheet.title}
          recipientName={shareSheet.recipientName}
          phone={shareSheet.phone}
          initialMessage={shareSheet.message}
          onDownloadPdf={shareSheet.onDownloadPdf}
          onNativeSharePdf={shareSheet.onNativeSharePdf}
          onClose={() => setShareSheet(null)}
        />
      )}

      {confirmDialog && (
        <ConfirmModal
          title={confirmDialog.title}
          message={confirmDialog.message}
          onCancel={() => setConfirmDialog(null)}
          onConfirm={confirmDialog.onConfirm}
        />
      )}

      {toast && (
        <div
          role="status"
          className={`fixed top-16 md:top-5 right-4 z-50 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white shadow-lg ${
            toast.tone === 'err' ? 'bg-rose-600' : 'bg-slate-900'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
