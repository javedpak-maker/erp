import {
  CompanySettings,
  Customer,
  CustomerSummary,
  Invoice,
  InvoiceBalanceInfo,
  InvoiceLineItem,
  InvoiceStatus,
  LedgerRow,
  ParsedImportCustomer,
  ParsedStyleInnBackup,
  Payment,
  PaymentMethod,
} from '../types/accounting';

export interface ServiceSeedItem {
  slug: string;
  name: string;
  description: string;
  defaultRate: number;
}

export const DOMAIN_HOSTING_SERVICES: ServiceSeedItem[] = [
  {
    slug: 'domain-reg',
    name: 'Domain Registration',
    description: 'Annual .com / .pk domain registration or renewal',
    defaultRate: 5500,
  },
  {
    slug: 'web-hosting',
    name: 'Web Hosting',
    description: 'Annual managed cloud web hosting, SSL & uptime maintenance',
    defaultRate: 12000,
  },
];

export const CLIENT_PACKAGE_SERVICES: ServiceSeedItem[] = [
  {
    slug: 'pkg-hafeezsons',
    name: 'Hafeezsons.',
    description: 'Website Management & update, Security, and Blog Posting.',
    defaultRate: 20000,
  },
  {
    slug: 'pkg-ali-enterprises',
    name: 'Ali Enterprises Pakistan',
    description: 'Website Management update, Security and Blog Posting. Social Media Post',
    defaultRate: 20000,
  },
  {
    slug: 'pkg-cuttingmaster',
    name: 'Cuttingmaster.',
    description: 'Website management & Updates, security & Backup Cuttingmaster.com',
    defaultRate: 25000,
  },
  {
    slug: 'pkg-aue',
    name: 'AUE Ahmad Usman Enterprises.',
    description: 'Website Managment, Security, Updates and Backup+Blog Posting.',
    defaultRate: 15000,
  },
  {
    slug: 'pkg-al-madina',
    name: 'Al Madina Laser Cutting.',
    description: 'Website Managment, Security, Updates and Backup+Blog Posting.',
    defaultRate: 15000,
  },
];

export const DEFAULT_SERVICES_SEED: ServiceSeedItem[] = [
  ...DOMAIN_HOSTING_SERVICES,
  ...CLIENT_PACKAGE_SERVICES,
];

export function isDomainOrHostingService(name: string): boolean {
  return /\b(domain|hosting|server|ssl)\b/i.test(name || '');
}

export const PAYMENT_METHODS: PaymentMethod[] = [
  PaymentMethod.JAZZCASH,
  PaymentMethod.EASYPAISA,
  PaymentMethod.BANK_TRANSFER,
  PaymentMethod.CASH,
];

export function createDefaultSettings(ownerId: string, userEmail?: string | null): CompanySettings {
  return {
    ownerId,
    companyName: 'StyleIn Solutions',
    address: 'Lahore, Pakistan',
    phone: '0300-0000000',
    email: userEmail || 'billing@styleinsolutions.com',
    logoDataUrl: '',
    invoicePrefix: 'SIS',
    defaultPaymentNote: 'Payable via JazzCash, Easypaisa, Bank Transfer, or Cash.',
    servicesInitialized: true,
  };
}

export function uid(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatPKR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? '-' : '';
  return `${sign}Rs. ${Math.abs(safe).toLocaleString('en-PK')}`;
}

export function numberToWordsPKR(amount: number): string {
  const num = Math.abs(Math.round(Number.isFinite(amount) ? amount : 0));
  if (num === 0) return 'Zero Rupees Only';

  const ones = [
    '',
    'One',
    'Two',
    'Three',
    'Four',
    'Five',
    'Six',
    'Seven',
    'Eight',
    'Nine',
    'Ten',
    'Eleven',
    'Twelve',
    'Thirteen',
    'Fourteen',
    'Fifteen',
    'Sixteen',
    'Seventeen',
    'Eighteen',
    'Nineteen',
  ];
  const tens = [
    '',
    '',
    'Twenty',
    'Thirty',
    'Forty',
    'Fifty',
    'Sixty',
    'Seventy',
    'Eighty',
    'Ninety',
  ];

  const convertBelowThousand = (n: number): string => {
    const parts: string[] = [];
    if (n >= 100) {
      parts.push(`${ones[Math.floor(n / 100)]} Hundred`);
      n %= 100;
    }
    if (n >= 20) {
      const t = tens[Math.floor(n / 10)];
      const o = ones[n % 10];
      parts.push(o ? `${t} ${o}` : t);
    } else if (n > 0) {
      parts.push(ones[n]);
    }
    return parts.join(' ');
  };

  const scales = ['', 'Thousand', 'Million', 'Billion'];
  const chunks: string[] = [];
  let rem = num;
  let scaleIdx = 0;

  while (rem > 0 && scaleIdx < scales.length) {
    const chunk = rem % 1000;
    if (chunk > 0) {
      const words = convertBelowThousand(chunk);
      chunks.unshift(scales[scaleIdx] ? `${words} ${scales[scaleIdx]}` : words);
    }
    rem = Math.floor(rem / 1000);
    scaleIdx += 1;
  }

  return `${chunks.join(' ')} Rupees Only`;
}

export function formatPKPhone(phone: string): string {
  let digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('0092')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = `92${digits.slice(1)}`;
  else if (digits.startsWith('3') && digits.length === 10) digits = `92${digits}`;
  return digits;
}

export function clampString(value: string, maxLength: number): string {
  return (value || '').trim().slice(0, maxLength);
}

export function sanitizeLineItems(items: InvoiceLineItem[]): InvoiceLineItem[] {
  return items
    .slice(0, 25)
    .map((item) => ({
      name: clampString(item.name || 'Service', 120),
      description: clampString(item.description || '', 240),
      qty: Math.max(1, Math.min(9999, Number(item.qty) || 1)),
      rate: Math.max(0, Math.min(99999999, Number(item.rate) || 0)),
    }))
    .filter((item) => item.name.length > 0);
}

export function timestampToSortString(ts: unknown): string {
  if (!ts) return '';
  if (typeof ts === 'string') return ts;
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    const secs = Number((ts as { seconds?: number }).seconds) || 0;
    return String(secs).padStart(14, '0');
  }
  return '';
}

export function computeCustomerSummaries(
  customers: Customer[],
  invoices: Invoice[],
  payments: Payment[]
): Record<string, CustomerSummary> {
  const map: Record<string, CustomerSummary> = {};
  for (const c of customers) {
    const opening = Number(c.openingBalance) || 0;
    map[c.id] = {
      opening,
      billed: 0,
      paid: 0,
      balance: opening,
      invoiceCount: 0,
      paymentCount: 0,
    };
  }

  for (const inv of invoices) {
    const entry = map[inv.customerId];
    if (!entry) continue;
    const amt = Number(inv.total) || 0;
    entry.billed += amt;
    entry.balance += amt;
    entry.invoiceCount += 1;
  }

  for (const pay of payments) {
    const entry = map[pay.customerId];
    if (!entry) continue;
    const amt = Number(pay.amount) || 0;
    entry.paid += amt;
    entry.balance -= amt;
    entry.paymentCount += 1;
  }

  return map;
}

export function computeInvoiceBalances(
  customers: Customer[],
  invoices: Invoice[],
  payments: Payment[]
): Record<string, InvoiceBalanceInfo> {
  const balanceMap: Record<string, InvoiceBalanceInfo> = {};

  for (const c of customers) {
    const custInvoices = invoices
      .filter((inv) => inv.customerId === c.id)
      .sort((a, b) =>
        `${a.date}_${timestampToSortString(a.createdAt)}_${a.id}`.localeCompare(
          `${b.date}_${timestampToSortString(b.createdAt)}_${b.id}`
        )
      );

    const custPayments = payments.filter((p) => p.customerId === c.id);

    // Track remaining due per invoice and unallocated payment pool
    const remainingDue = new Map<string, number>();
    const paidPerInv = new Map<string, number>();
    const invByNumber = new Map<string, Invoice>();

    for (const inv of custInvoices) {
      const total = Math.max(0, Math.round(Number(inv.total) || 0));
      remainingDue.set(inv.id, total);
      paidPerInv.set(inv.id, 0);
      const normNum = inv.invoiceNumber.trim().toLowerCase();
      if (normNum) invByNumber.set(normNum, inv);
    }

    // Pass 1: Allocate payments whose reference explicitly matches an invoice number
    let generalPool = 0;
    for (const pay of custPayments) {
      const amt = Math.max(0, Math.round(Number(pay.amount) || 0));
      if (amt <= 0) continue;

      const refNorm = (pay.reference || '').trim().toLowerCase();
      const matchedInv = refNorm ? invByNumber.get(refNorm) : undefined;
      if (matchedInv) {
        const due = remainingDue.get(matchedInv.id) ?? 0;
        const applied = Math.min(amt, due);
        if (applied > 0) {
          remainingDue.set(matchedInv.id, due - applied);
          paidPerInv.set(matchedInv.id, (paidPerInv.get(matchedInv.id) ?? 0) + applied);
        }
        generalPool += amt - applied;
      } else {
        generalPool += amt;
      }
    }

    // Pass 2: Deduct opening balance, then apply remaining pool FIFO across unpaid invoices
    const opening = Math.max(0, Math.round(Number(c.openingBalance) || 0));
    generalPool = Math.max(0, generalPool - opening);

    for (const inv of custInvoices) {
      const due = remainingDue.get(inv.id) ?? 0;
      if (due > 0 && generalPool > 0) {
        const applied = Math.min(due, generalPool);
        remainingDue.set(inv.id, due - applied);
        paidPerInv.set(inv.id, (paidPerInv.get(inv.id) ?? 0) + applied);
        generalPool -= applied;
      }

      const finalDue = remainingDue.get(inv.id) ?? 0;
      const finalPaid = paidPerInv.get(inv.id) ?? 0;
      const total = Math.max(0, Math.round(Number(inv.total) || 0));
      let status: InvoiceStatus = 'Unpaid';
      if (total <= 0 || finalDue <= 0) {
        status = 'Paid';
      } else if (finalPaid > 0) {
        status = 'Partial';
      }

      balanceMap[inv.id] = {
        status,
        paidAmount: finalPaid,
        dueAmount: finalDue,
      };
    }
  }

  return balanceMap;
}

export function computeInvoiceStatuses(
  customers: Customer[],
  invoices: Invoice[],
  payments: Payment[]
): Record<string, InvoiceStatus> {
  const balances = computeInvoiceBalances(customers, invoices, payments);
  const statusMap: Record<string, InvoiceStatus> = {};
  for (const [id, info] of Object.entries(balances)) {
    statusMap[id] = info.status;
  }
  return statusMap;
}

export function buildCustomerLedger(
  customer: Customer,
  invoices: Invoice[],
  payments: Payment[]
): LedgerRow[] {
  const rawEvents: Array<Omit<LedgerRow, 'runningBalance'>> = [];

  if ((Number(customer.openingBalance) || 0) !== 0) {
    const ob = Number(customer.openingBalance) || 0;
    rawEvents.push({
      id: `opening_${customer.id}`,
      date: 'Opening',
      sortKey: '0000-00-00_00000000000000',
      type: 'Opening',
      details: 'Opening Balance',
      subtext: 'Initial / CRM imported balance',
      debit: ob > 0 ? ob : 0,
      credit: ob < 0 ? Math.abs(ob) : 0,
    });
  }

  for (const inv of invoices) {
    const serviceNames = inv.items.map((i) => i.name).join(', ');
    rawEvents.push({
      id: inv.id,
      date: inv.date,
      sortKey: `${inv.date}_${timestampToSortString(inv.createdAt)}_${inv.id}`,
      type: 'Invoice',
      details: inv.invoiceNumber,
      subtext: serviceNames,
      debit: Number(inv.total) || 0,
      credit: 0,
      invoice: inv,
    });
  }

  for (const pay of payments) {
    const refPart = [pay.reference ? `Ref: ${pay.reference}` : '', pay.notes]
      .filter(Boolean)
      .join(' · ');
    rawEvents.push({
      id: pay.id,
      date: pay.date,
      sortKey: `${pay.date}_${timestampToSortString(pay.createdAt)}_${pay.id}`,
      type: 'Payment',
      details: pay.method,
      subtext: refPart || 'Payment received',
      debit: 0,
      credit: Number(pay.amount) || 0,
      payment: pay,
    });
  }

  rawEvents.sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  let running = 0;
  return rawEvents.map((ev) => {
    running += ev.debit - ev.credit;
    return {
      ...ev,
      runningBalance: running,
    };
  });
}

export function parseCSVRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let val = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];

    if (c === '"' && inQuotes && next === '"') {
      val += '"';
      i++;
    } else if (c === '"') {
      inQuotes = !inQuotes;
    } else if (c === ',' && !inQuotes) {
      row.push(val.trim());
      val = '';
    } else if ((c === '\n' || c === '\r') && !inQuotes) {
      if (c === '\r' && next === '\n') i++;
      row.push(val.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      val = '';
    } else {
      val += c;
    }
  }

  if (val !== '' || row.length > 0) {
    row.push(val.trim());
    if (row.some((cell) => cell !== '')) rows.push(row);
  }
  return rows;
}

export function normalizePaymentMethod(raw: string): PaymentMethod {
  const lower = (raw || '').toLowerCase();
  if (lower.includes('jazz')) return PaymentMethod.JAZZCASH;
  if (lower.includes('easy')) return PaymentMethod.EASYPAISA;
  if (lower.includes('cash') && !lower.includes('jazz')) return PaymentMethod.CASH;
  return PaymentMethod.BANK_TRANSFER;
}

export function sanitizeRuleId(raw: string, fallbackPrefix: string): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  return cleaned || uid(fallbackPrefix);
}

export function isStyleInnBackupObject(obj: unknown): obj is Record<string, unknown> {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
  const rec = obj as Record<string, unknown>;
  return (
    Array.isArray(rec.clients) &&
    (Array.isArray(rec.invoices) || Array.isArray(rec.services) || Boolean(rec.companyDetails))
  );
}

export function parseStyleInnBackupJson(rawText: string): ParsedStyleInnBackup | null {
  const parsed: unknown = JSON.parse(rawText);
  if (!isStyleInnBackupObject(parsed)) return null;

  const rawClients = Array.isArray(parsed.clients) ? (parsed.clients as Record<string, unknown>[]) : [];
  const rawServices = Array.isArray(parsed.services) ? (parsed.services as Record<string, unknown>[]) : [];
  const rawInvoices = Array.isArray(parsed.invoices) ? (parsed.invoices as Record<string, unknown>[]) : [];
  const rawCompany =
    parsed.companyDetails && typeof parsed.companyDetails === 'object'
      ? (parsed.companyDetails as Record<string, unknown>)
      : undefined;

  const clients: ParsedImportCustomer[] = rawClients
    .map((c, idx) => ({
      sourceId: sanitizeRuleId(String(c.id || `client_${idx + 1}`), 'client'),
      name: clampString(String(c.name || ''), 120),
      company: clampString(String(c.businessName || c.company || ''), 120),
      phone: clampString(String(c.phone || 'N/A'), 40),
      email: clampString(String(c.email || ''), 120),
      address: clampString(String(c.address || ''), 300),
      domainName: clampString(String(c.domainName || ''), 160),
      domainExpiryDate: clampString(String(c.domainExpiryDate || ''), 20),
      hostingProvider: clampString(String(c.hostingProvider || ''), 120),
      hostingExpiryDate: clampString(String(c.hostingExpiryDate || ''), 20),
      notes: clampString(String(c.notes || ''), 500),
      openingBalance: Number(c.openingBalance) || 0,
    }))
    .filter((c) => c.name.length > 0);

  const backupDomainHostingServices = rawServices
    .map((s, idx) => ({
      sourceId: sanitizeRuleId(String(s.id || `service_${idx + 1}`), 'srv'),
      name: clampString(String(s.name || ''), 120),
      description: clampString(String(s.description || s.specs || ''), 800),
      defaultRate: Math.max(0, Math.round(Number(s.price ?? s.defaultRate) || 0)),
    }))
    .filter((s) => s.name.length > 0 && isDomainOrHostingService(s.name));

  const services = [
    ...backupDomainHostingServices,
    ...CLIENT_PACKAGE_SERVICES.map((pkg) => ({
      sourceId: pkg.slug,
      name: pkg.name,
      description: pkg.description,
      defaultRate: pkg.defaultRate,
    })),
  ];

  const invoices: ParsedStyleInnBackup['invoices'] = [];
  const payments: ParsedStyleInnBackup['payments'] = [];

  for (let i = 0; i < rawInvoices.length; i++) {
    const inv = rawInvoices[i];
    const sourceId = sanitizeRuleId(String(inv.id || `inv_${i + 1}`), 'inv');
    const sourceClientId = sanitizeRuleId(String(inv.clientId || ''), 'client');
    if (!sourceClientId) continue;

    const rawItems = Array.isArray(inv.items) ? (inv.items as Record<string, unknown>[]) : [];
    const items: InvoiceLineItem[] = sanitizeLineItems(
      rawItems.map((it) => {
        const rawDesc = String(it.description || it.name || 'Service').trim();
        const splitIdx = rawDesc.indexOf(' - ');
        if (splitIdx > 0 && splitIdx < 95) {
          return {
            name: clampString(rawDesc.slice(0, splitIdx), 120),
            description: clampString(rawDesc.slice(splitIdx + 3), 240),
            qty: Number(it.quantity ?? it.qty) || 1,
            rate: Number(it.unitPrice ?? it.rate) || 0,
          };
        }
        return {
          name: clampString(rawDesc.slice(0, 120), 120),
          description: rawDesc.length > 120 ? clampString(rawDesc.slice(120), 240) : '',
          qty: Number(it.quantity ?? it.qty) || 1,
          rate: Number(it.unitPrice ?? it.rate) || 0,
        };
      })
    );

    if (items.length === 0) continue;

    const subtotal = items.reduce((sum, it) => sum + it.qty * it.rate, 0);
    const discount = Math.max(0, Math.round(Number(inv.discount) || 0));
    const total = Math.max(0, Math.round(Number(inv.total) || subtotal - discount));
    const invoiceNumber = clampString(String(inv.invoiceNumber || `SI-${i + 1}`), 40);
    const date = clampString(String(inv.issueDate || inv.date || todayISO()), 20);
    const dueDate = clampString(String(inv.dueDate || ''), 20);

    invoices.push({
      sourceId,
      sourceClientId,
      invoiceNumber,
      date: date.length >= 8 ? date : todayISO(),
      dueDate,
      items,
      subtotal,
      discount,
      total,
      includePrevBalance: Boolean(inv.includePreviousBalance),
      notes: clampString(String(inv.notes || ''), 500),
    });

    const nestedPayments = Array.isArray(inv.payments)
      ? (inv.payments as Record<string, unknown>[])
      : [];
    let recordedFromNested = 0;

    nestedPayments.forEach((p, pIdx) => {
      const amt = Math.round(Number(p.amount) || 0);
      if (amt <= 0) return;
      recordedFromNested += amt;
      const pDate = clampString(String(p.paymentDate || inv.lastPaymentDate || date), 20);
      payments.push({
        sourceId: sanitizeRuleId(String(p.id || `${sourceId}_pay_${pIdx + 1}`), 'pay'),
        sourceClientId,
        date: pDate.length >= 8 ? pDate : todayISO(),
        amount: amt,
        method: normalizePaymentMethod(String(p.paymentMethod || 'Bank Transfer')),
        reference: clampString(String(p.invoiceNumber || invoiceNumber), 100),
        notes: clampString(String(p.notes || `Payment for ${invoiceNumber}`), 300),
      });
    });

    const totalPaidOnInvoice = Math.round(Number(inv.amountPaid) || 0);
    const remainingLegacyPaid = totalPaidOnInvoice - recordedFromNested;
    if (remainingLegacyPaid > 0) {
      const pDate = clampString(String(inv.lastPaymentDate || date), 20);
      payments.push({
        sourceId: sanitizeRuleId(`${sourceId}_legacy_pay`, 'pay'),
        sourceClientId,
        date: pDate.length >= 8 ? pDate : todayISO(),
        amount: remainingLegacyPaid,
        method: PaymentMethod.BANK_TRANSFER,
        reference: invoiceNumber,
        notes: clampString(`Payment recorded for ${invoiceNumber}`, 300),
      });
    }
  }

  return {
    companyDetails: rawCompany
      ? {
          name: clampString(String(rawCompany.name || ''), 120),
          address: clampString(String(rawCompany.address || ''), 300),
          phone: clampString(String(rawCompany.phone || ''), 40),
          email: clampString(String(rawCompany.email || ''), 120),
        }
      : undefined,
    clients,
    services,
    invoices,
    payments,
  };
}

export function parseImportFile(content: string, fileName: string): ParsedImportCustomer[] {
  const trimmed = content.trim();
  if (!trimmed) return [];

  if (fileName.toLowerCase().endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed);
    const list: Record<string, unknown>[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.clients)
        ? parsed.clients
        : Array.isArray(parsed.customers)
          ? parsed.customers
          : Array.isArray(parsed.data)
            ? parsed.data
            : [];

    return list
      .map((obj) => {
        const get = (keys: string[]) => {
          for (const k of Object.keys(obj)) {
            const lk = k.toLowerCase().replace(/[^a-z0-9]/g, '');
            if (keys.some((target) => lk.includes(target))) {
              return String(obj[k] ?? '').trim();
            }
          }
          return '';
        };
        const name = clampString(get(['name', 'customer', 'client', 'fullname']), 120);
        const balRaw = get(['balance', 'opening', 'due', 'receivable']);
        return {
          name,
          company: clampString(get(['businessname', 'company', 'business', 'org', 'firm']), 120),
          phone: clampString(get(['phone', 'mobile', 'whatsapp', 'contact', 'cell']) || 'N/A', 40),
          email: clampString(get(['email', 'mail']), 120),
          address: clampString(get(['address', 'city', 'location']), 300),
          domainName: clampString(get(['domainname', 'domain']), 160),
          domainExpiryDate: clampString(get(['domainexpiry']), 20),
          hostingProvider: clampString(get(['hostingprovider']), 120),
          hostingExpiryDate: clampString(get(['hostingexpiry']), 20),
          notes: clampString(get(['notes']), 500),
          openingBalance: Number(balRaw.replace(/[^0-9.-]/g, '')) || 0,
        };
      })
      .filter((c) => c.name.length > 0);
  }

  const rows = parseCSVRows(trimmed);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const findIdx = (keys: string[]) =>
    headers.findIndex((h) => keys.some((k) => h.includes(k)));

  const iName = findIdx(['name', 'customer', 'client', 'fullname']);
  const iComp = findIdx(['company', 'business', 'org', 'firm']);
  const iPhone = findIdx(['phone', 'mobile', 'whatsapp', 'contact', 'cell']);
  const iEmail = findIdx(['email', 'mail']);
  const iAddr = findIdx(['address', 'city', 'location']);
  const iBal = findIdx(['balance', 'opening', 'due', 'receivable', 'amount']);

  if (iName === -1) {
    throw new Error('Could not detect a "Name" column in the CSV header row.');
  }

  return rows
    .slice(1)
    .map((r) => ({
      name: clampString(r[iName] || '', 120),
      company: clampString(iComp > -1 ? r[iComp] || '' : '', 120),
      phone: clampString((iPhone > -1 ? r[iPhone] || '' : '') || 'N/A', 40),
      email: clampString(iEmail > -1 ? r[iEmail] || '' : '', 120),
      address: clampString(iAddr > -1 ? r[iAddr] || '' : '', 300),
      openingBalance:
        iBal > -1 ? Number((r[iBal] || '0').replace(/[^0-9.-]/g, '')) || 0 : 0,
    }))
    .filter((c) => c.name.length > 0);
}

export function getNextInvoiceNumber(prefix: string, invoices: Invoice[]): string {
  const cleanPrefix = (prefix || 'SIS').replace(/[^a-zA-Z0-9-]/g, '').toUpperCase() || 'SIS';
  let maxNum = 1000;
  for (const inv of invoices) {
    const match = inv.invoiceNumber.match(/(\d+)$/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }
  return `${cleanPrefix}-${maxNum + 1}`;
}
