export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export enum PaymentMethod {
  JAZZCASH = 'JazzCash',
  EASYPAISA = 'Easypaisa',
  BANK_TRANSFER = 'Bank Transfer',
  CASH = 'Cash',
}

export type InvoiceStatus = 'Paid' | 'Partial' | 'Unpaid';

export interface InvoiceBalanceInfo {
  status: InvoiceStatus;
  paidAmount: number;
  dueAmount: number;
}

export type NavTab = 'dashboard' | 'customers' | 'invoices' | 'payments' | 'services' | 'settings';

export interface CompanySettings {
  ownerId: string;
  companyName: string;
  address: string;
  phone: string;
  email: string;
  logoDataUrl: string;
  invoicePrefix: string;
  defaultPaymentNote: string;
  servicesInitialized: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ServiceItem {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  defaultRate: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  address: string;
  domainName?: string;
  domainExpiryDate?: string;
  hostingProvider?: string;
  hostingExpiryDate?: string;
  notes?: string;
  openingBalance: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InvoiceLineItem {
  name: string;
  description: string;
  qty: number;
  rate: number;
}

export interface Invoice {
  id: string;
  ownerId: string;
  customerId: string;
  invoiceNumber: string;
  date: string;
  dueDate: string;
  items: InvoiceLineItem[];
  subtotal: number;
  discount: number;
  total: number;
  includePrevBalance: boolean;
  prevBalanceSnapshot: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Payment {
  id: string;
  ownerId: string;
  customerId: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  reference: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomerSummary {
  opening: number;
  billed: number;
  paid: number;
  balance: number;
  invoiceCount: number;
  paymentCount: number;
}

export interface LedgerRow {
  id: string;
  date: string;
  sortKey: string;
  type: 'Opening' | 'Invoice' | 'Payment';
  details: string;
  subtext?: string;
  debit: number;
  credit: number;
  runningBalance: number;
  invoice?: Invoice;
  payment?: Payment;
}

export interface ParsedImportCustomer {
  sourceId?: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  address: string;
  domainName?: string;
  domainExpiryDate?: string;
  hostingProvider?: string;
  hostingExpiryDate?: string;
  notes?: string;
  openingBalance: number;
}

export interface ParsedStyleInnBackup {
  companyDetails?: {
    name?: string;
    address?: string;
    phone?: string;
    email?: string;
  };
  clients: ParsedImportCustomer[];
  services: Array<{
    sourceId: string;
    name: string;
    description: string;
    defaultRate: number;
  }>;
  invoices: Array<{
    sourceId: string;
    sourceClientId: string;
    invoiceNumber: string;
    date: string;
    dueDate: string;
    items: InvoiceLineItem[];
    subtotal: number;
    discount: number;
    total: number;
    includePrevBalance: boolean;
    notes: string;
  }>;
  payments: Array<{
    sourceId: string;
    sourceClientId: string;
    date: string;
    amount: number;
    method: PaymentMethod;
    reference: string;
    notes: string;
  }>;
}
