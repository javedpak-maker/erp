import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Edit3,
  Eye,
  FileDown,
  MessageCircle,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { buildCustomerLedger, formatPKR } from '../lib/accounting';
import {
  CompanySettings,
  Customer,
  CustomerSummary,
  Invoice,
  InvoiceBalanceInfo,
  LedgerRow,
  Payment,
} from '../types/accounting';

interface CustomerLedgerViewProps {
  customer: Customer;
  summary: CustomerSummary;
  invoices: Invoice[];
  payments: Payment[];
  invoiceBalances: Record<string, InvoiceBalanceInfo>;
  settings: CompanySettings;
  onBack: () => void;
  onEditCustomer: () => void;
  onNewInvoice: () => void;
  onReceivePayment: () => void;
  onPreviewInvoice: (invoice: Invoice) => void;
  onPayInvoice: (invoice: Invoice, dueAmount: number) => void;
  onDownloadInvoice: (invoice: Invoice) => void;
  onShareInvoice: (invoice: Invoice) => void;
  onDeleteInvoice: (invoice: Invoice) => void;
  onDeletePayment: (payment: Payment) => void;
  onDownloadLedger: (rows: LedgerRow[], rangeLabel: string) => void;
  onShareLedger: (rows: LedgerRow[], rangeLabel: string) => void;
}

export function CustomerLedgerView({
  customer,
  summary,
  invoices,
  payments,
  invoiceBalances,
  onBack,
  onEditCustomer,
  onNewInvoice,
  onReceivePayment,
  onPreviewInvoice,
  onPayInvoice,
  onDownloadInvoice,
  onShareInvoice,
  onDeleteInvoice,
  onDeletePayment,
  onDownloadLedger,
  onShareLedger,
}: CustomerLedgerViewProps) {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const sortedInvoices = useMemo(
    () =>
      [...invoices].sort(
        (a, b) =>
          b.date.localeCompare(a.date) ||
          b.invoiceNumber.localeCompare(a.invoiceNumber)
      ),
    [invoices]
  );

  const pendingInvoices = useMemo(
    () =>
      sortedInvoices.filter(
        (inv) => (invoiceBalances[inv.id]?.dueAmount ?? inv.total) > 0
      ),
    [sortedInvoices, invoiceBalances]
  );

  const [invoiceTab, setInvoiceTab] = useState<'pending' | 'all'>(() =>
    pendingInvoices.length > 0 ? 'pending' : 'all'
  );

  const latestInvoiceId = sortedInvoices[0]?.id;
  const displayedInvoices =
    invoiceTab === 'pending' ? pendingInvoices : sortedInvoices;

  const allLedgerRows = useMemo(
    () => buildCustomerLedger(customer, invoices, payments),
    [customer, invoices, payments]
  );

  const filteredRows = useMemo(() => {
    return allLedgerRows.filter((row) => {
      if (row.type === 'Opening') return !fromDate;
      if (fromDate && row.date < fromDate) return false;
      if (toDate && row.date > toDate) return false;
      return true;
    });
  }, [allLedgerRows, fromDate, toDate]);

  const dateRangeLabel =
    fromDate || toDate
      ? `${fromDate || 'Start'} to ${toDate || 'Today'}`
      : 'All Time';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to customers"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-slate-900 truncate">
                {customer.name}
              </h2>
              <button
                type="button"
                onClick={onEditCustomer}
                aria-label="Edit customer"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <Edit3 className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
              {customer.company && <span>{customer.company}</span>}
              {customer.company && <span aria-hidden="true">·</span>}
              <span className="font-mono">{customer.phone}</span>
              {customer.address && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{customer.address}</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onDownloadLedger(filteredRows, dateRangeLabel)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            Ledger PDF
          </button>
          <button
            type="button"
            onClick={() => onShareLedger(filteredRows, dateRangeLabel)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-emerald-600/40 hover:bg-emerald-50 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp Statement
          </button>
          <button
            type="button"
            onClick={onReceivePayment}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Wallet className="w-4 h-4" />
            Receive Payment
          </button>
          <button
            type="button"
            onClick={onNewInvoice}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Invoice
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-slate-200 rounded-2xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Total Billed</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatPKR(summary.billed)}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {summary.invoiceCount} invoice{summary.invoiceCount === 1 ? '' : 's'}
            {summary.opening !== 0 ? ` · Opening ${formatPKR(summary.opening)}` : ''}
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Total Received</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {formatPKR(summary.paid)}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {summary.paymentCount} payment{summary.paymentCount === 1 ? '' : 's'}
          </div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Outstanding Balance</div>
          <div
            className={`text-xl font-bold font-mono tabular-nums mt-1 ${
              summary.balance > 0 ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {formatPKR(summary.balance)}
          </div>
          <div className="text-xs text-slate-400 mt-1">
            {summary.balance > 0 ? 'Balance due' : 'Account settled'}
          </div>
        </div>
      </div>

      {/* Client Technical & Contact Details */}
      {(customer.domainName ||
        customer.hostingProvider ||
        customer.email ||
        customer.notes) && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:px-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {customer.domainName && (
            <div>
              <div className="text-slate-500 font-medium">Domain</div>
              <div className="font-mono font-semibold text-slate-900 mt-0.5 truncate">
                {customer.domainName}
              </div>
              {customer.domainExpiryDate && (
                <div className="text-slate-400 font-mono mt-0.5">
                  Expires {customer.domainExpiryDate}
                </div>
              )}
            </div>
          )}
          {(customer.hostingProvider || customer.hostingExpiryDate) && (
            <div>
              <div className="text-slate-500 font-medium">Hosting</div>
              <div className="font-semibold text-slate-900 mt-0.5">
                {customer.hostingProvider || 'Managed Hosting'}
              </div>
              {customer.hostingExpiryDate && (
                <div className="text-slate-400 font-mono mt-0.5">
                  Expires {customer.hostingExpiryDate}
                </div>
              )}
            </div>
          )}
          {customer.email && (
            <div>
              <div className="text-slate-500 font-medium">Email</div>
              <div className="font-medium text-slate-900 mt-0.5 truncate">
                {customer.email}
              </div>
            </div>
          )}
          {customer.notes && (
            <div>
              <div className="text-slate-500 font-medium">Notes</div>
              <div className="text-slate-800 mt-0.5">{customer.notes}</div>
            </div>
          )}
        </div>
      )}

      {/* Separate Invoices Breakdown (Pending vs All) */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Invoices Breakdown (Separate Bills)
            </h3>
            <p className="text-xs text-slate-500">
              View, generate PDF, or send each date&apos;s invoice individually on WhatsApp
            </p>
          </div>
          <div className="inline-flex p-1 bg-slate-200/70 rounded-xl self-start">
            <button
              type="button"
              onClick={() => setInvoiceTab('pending')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                invoiceTab === 'pending'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pending ({pendingInvoices.length})
            </button>
            <button
              type="button"
              onClick={() => setInvoiceTab('all')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                invoiceTab === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Invoices ({sortedInvoices.length})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold whitespace-nowrap">Invoice Date</th>
                <th className="px-4 py-3 font-semibold whitespace-nowrap">Invoice #</th>
                <th className="px-4 py-3 font-semibold">Services</th>
                <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                  Invoice Total
                </th>
                <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                  Paid
                </th>
                <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                  Pending Due
                </th>
                <th className="px-4 py-3 font-semibold whitespace-nowrap">Status</th>
                <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                  Separate Invoice
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedInvoices.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    {invoiceTab === 'pending'
                      ? 'No pending invoices for this customer.'
                      : 'No invoices created for this customer yet.'}
                  </td>
                </tr>
              ) : (
                displayedInvoices.map((inv) => {
                  const bal = invoiceBalances[inv.id] || {
                    status: 'Unpaid' as const,
                    paidAmount: 0,
                    dueAmount: inv.total,
                  };
                  const isCurrent = inv.id === latestInvoiceId;
                  const statusTone =
                    bal.status === 'Paid'
                      ? 'text-emerald-700'
                      : bal.status === 'Partial'
                        ? 'text-amber-700'
                        : 'text-rose-600';
                  const serviceNames = inv.items.map((i) => i.name).join(', ');
                  return (
                    <tr
                      key={inv.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                        <div>{inv.date}</div>
                        <div className="font-sans text-[11px] text-slate-400">
                          {isCurrent
                            ? 'Current / Latest'
                            : bal.dueAmount > 0
                              ? 'Previous Pending'
                              : 'Earlier Bill'}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onPreviewInvoice(inv)}
                          className="hover:text-emerald-700 hover:underline cursor-pointer"
                        >
                          {inv.invoiceNumber}
                        </button>
                      </td>
                      <td className="px-4 py-3 min-w-[180px] text-xs text-slate-600">
                        <div className="truncate max-w-xs" title={serviceNames}>
                          {serviceNames || '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {formatPKR(inv.total)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                        {bal.paidAmount > 0 ? formatPKR(bal.paidAmount) : '—'}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                          bal.dueAmount > 0 ? 'text-rose-600' : 'text-emerald-700'
                        }`}
                      >
                        {bal.dueAmount > 0 ? formatPKR(bal.dueAmount) : 'Settled'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`text-xs font-semibold ${statusTone}`}>
                          {bal.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onPreviewInvoice(inv)}
                            className="min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadInvoice(inv)}
                            title="Download Separate Invoice PDF"
                            aria-label="Download Separate Invoice PDF"
                            className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => onShareInvoice(inv)}
                            className="min-h-[36px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </button>
                          {bal.dueAmount > 0 && (
                            <button
                              type="button"
                              onClick={() => onPayInvoice(inv, bal.dueAmount)}
                              className="min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                            >
                              Pay
                            </button>
                          )}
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

      {/* Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Transaction Ledger</h3>
            <p className="text-xs text-slate-500">
              Chronological statement of invoices, partial payments, and running balance
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From date"
              className="min-h-[38px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="To date"
              className="min-h-[38px] px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-slate-700"
            />
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                }}
                className="min-h-[38px] px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold whitespace-nowrap">Date</th>
                <th className="px-4 py-3 font-semibold whitespace-nowrap">Entry</th>
                <th className="px-4 py-3 font-semibold">Details / Payment Source</th>
                <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                  Debit (+)
                </th>
                <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                  Credit (-)
                </th>
                <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                  Running Balance
                </th>
                <th className="px-4 py-3 font-semibold text-right whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    No transactions recorded in this period.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {row.date}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          row.type === 'Invoice'
                            ? 'text-slate-900'
                            : row.type === 'Payment'
                              ? 'text-emerald-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {row.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 min-w-[200px]">
                      <div className="font-medium text-slate-900 text-sm">
                        {row.invoice ? (
                          <button
                            type="button"
                            onClick={() => onPreviewInvoice(row.invoice!)}
                            className="hover:text-emerald-700 hover:underline cursor-pointer"
                          >
                            {row.details}
                          </button>
                        ) : (
                          row.details
                        )}
                      </div>
                      {row.subtext && (
                        <div className="text-xs text-slate-500 truncate max-w-sm">
                          {row.subtext}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {row.debit > 0 ? formatPKR(row.debit) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 whitespace-nowrap">
                      {row.credit > 0 ? formatPKR(row.credit) : '—'}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        row.runningBalance > 0 ? 'text-rose-600' : 'text-slate-900'
                      }`}
                    >
                      {formatPKR(row.runningBalance)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {row.invoice && (
                          <>
                            <button
                              type="button"
                              onClick={() => onPreviewInvoice(row.invoice!)}
                              title="View Separate Invoice"
                              aria-label="View Separate Invoice"
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDownloadInvoice(row.invoice!)}
                              title="Download Separate Invoice PDF"
                              aria-label="Download Separate Invoice PDF"
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              <FileDown className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onShareInvoice(row.invoice!)}
                              title="Share Separate Invoice on WhatsApp"
                              aria-label="Share Separate Invoice on WhatsApp"
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteInvoice(row.invoice!)}
                              title="Delete Invoice"
                              aria-label="Delete Invoice"
                              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {row.payment && (
                          <button
                            type="button"
                            onClick={() => onDeletePayment(row.payment!)}
                            title="Delete Payment"
                            aria-label="Delete Payment"
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
