import { useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError } from '../lib/firebase';
import {
  clampString,
  CLIENT_PACKAGE_SERVICES,
  createDefaultSettings,
  DEFAULT_SERVICES_SEED,
  DOMAIN_HOSTING_SERVICES,
  isDomainOrHostingService,
  parseStyleInnBackupJson,
  sanitizeLineItems,
  sanitizeRuleId,
  todayISO,
  uid,
} from '../lib/accounting';
import {
  CompanySettings,
  Customer,
  Invoice,
  InvoiceLineItem,
  OperationType,
  ParsedImportCustomer,
  ParsedStyleInnBackup,
  Payment,
  PaymentMethod,
  ServiceItem,
} from '../types/accounting';

export const ATTACHED_BACKUP_URL =
  '/assets/aistudio/styleinn-accounting-backup-2026-12-05_b363f9b4.json';

export interface CustomerInput {
  id?: string;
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

export interface InvoiceInput {
  customerId: string;
  invoiceNumber: string;
  date: string;
  dueDate: string;
  items: InvoiceLineItem[];
  discount: number;
  includePrevBalance: boolean;
  prevBalanceSnapshot: number;
  notes: string;
  initialPayment?: {
    amount: number;
    method: PaymentMethod;
    reference: string;
    notes: string;
  };
}

export interface PaymentInput {
  customerId: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  reference: string;
  notes: string;
}

export interface ServiceInput {
  id?: string;
  name: string;
  description: string;
  defaultRate: number;
}

export interface SettingsUpdateInput {
  companyName: string;
  address: string;
  phone: string;
  email: string;
  logoDataUrl: string;
  invoicePrefix: string;
  defaultPaymentNote: string;
}

export function useAccountingStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [servicesLoaded, setServicesLoaded] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const catalogSyncAttemptedRef = useRef<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setSettings(null);
        setServices([]);
        setServicesLoaded(false);
        setCustomers([]);
        setInvoices([]);
        setPayments([]);
        setDataLoading(false);
      }
    });
    return unsub;
  }, []);

  const userId = user?.uid ?? null;
  const userEmail = user?.email ?? null;

  useEffect(() => {
    if (!authReady || !userId) return;

    let cancelled = false;
    setDataLoading(true);

    // One-time workspace bootstrap if settings/{uid} does not exist yet
    const ensureBootstrap = async () => {
      const settingsPath = `settings/${userId}`;
      try {
        const settingsRef = doc(db, 'settings', userId);
        const snap = await getDoc(settingsRef);
        if (cancelled) return;

        if (!snap.exists()) {
          const defaults = createDefaultSettings(userId, userEmail);
          const batch = writeBatch(db);
          batch.set(settingsRef, {
            ownerId: userId,
            companyName: defaults.companyName,
            address: defaults.address,
            phone: defaults.phone,
            email: defaults.email,
            logoDataUrl: '',
            invoicePrefix: defaults.invoicePrefix,
            defaultPaymentNote: defaults.defaultPaymentNote,
            servicesInitialized: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          for (const srv of DEFAULT_SERVICES_SEED) {
            const srvId = `srv_${userId.slice(0, 8)}_${srv.slug}`;
            batch.set(doc(db, 'services', srvId), {
              ownerId: userId,
              name: srv.name,
              description: srv.description,
              defaultRate: srv.defaultRate,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          await batch.commit();
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, settingsPath);
      }
    };

    void ensureBootstrap();

    const unsubSettings = onSnapshot(
      doc(db, 'settings', userId),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setSettings({
            ownerId: String(d.ownerId || userId),
            companyName: String(d.companyName || 'StyleIn Solutions'),
            address: String(d.address || ''),
            phone: String(d.phone || ''),
            email: String(d.email || ''),
            logoDataUrl: String(d.logoDataUrl || ''),
            invoicePrefix: String(d.invoicePrefix || 'SIS'),
            defaultPaymentNote: String(d.defaultPaymentNote || ''),
            servicesInitialized: Boolean(d.servicesInitialized),
            createdAt: d.createdAt,
            updatedAt: d.updatedAt,
          });
        } else {
          setSettings(createDefaultSettings(userId, userEmail));
        }
        setDataLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.GET, `settings/${userId}`)
    );

    const servicesQuery = query(
      collection(db, 'services'),
      where('ownerId', '==', userId),
      limit(100)
    );
    const unsubServices = onSnapshot(
      servicesQuery,
      (snap) => {
        const list: ServiceItem[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId || userId),
              name: String(data.name || ''),
              description: String(data.description || ''),
              defaultRate: Number(data.defaultRate) || 0,
              createdAt: data.createdAt,
              updatedAt: data.updatedAt,
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name));
        setServices(list);
        setServicesLoaded(true);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'services')
    );

    const customersQuery = query(
      collection(db, 'customers'),
      where('ownerId', '==', userId),
      limit(300)
    );
    const unsubCustomers = onSnapshot(
      customersQuery,
      (snap) => {
        const list: Customer[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId || userId),
              name: String(data.name || ''),
              company: String(data.company || ''),
              phone: String(data.phone || ''),
              email: String(data.email || ''),
              address: String(data.address || ''),
              domainName: String(data.domainName || ''),
              domainExpiryDate: String(data.domainExpiryDate || ''),
              hostingProvider: String(data.hostingProvider || ''),
              hostingExpiryDate: String(data.hostingExpiryDate || ''),
              notes: String(data.notes || ''),
              openingBalance: Number(data.openingBalance) || 0,
              createdAt: data.createdAt,
              updatedAt: data.updatedAt,
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name));
        setCustomers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'customers')
    );

    const invoicesQuery = query(
      collection(db, 'invoices'),
      where('ownerId', '==', userId),
      limit(300)
    );
    const unsubInvoices = onSnapshot(
      invoicesQuery,
      (snap) => {
        const list: Invoice[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId || userId),
              customerId: String(data.customerId || ''),
              invoiceNumber: String(data.invoiceNumber || ''),
              date: String(data.date || ''),
              dueDate: String(data.dueDate || ''),
              items: Array.isArray(data.items) ? (data.items as InvoiceLineItem[]) : [],
              subtotal: Number(data.subtotal) || 0,
              discount: Number(data.discount) || 0,
              total: Number(data.total) || 0,
              includePrevBalance: Boolean(data.includePrevBalance),
              prevBalanceSnapshot: Number(data.prevBalanceSnapshot) || 0,
              notes: String(data.notes || ''),
              createdAt: data.createdAt,
              updatedAt: data.updatedAt,
            };
          })
          .sort((a, b) => b.date.localeCompare(a.date) || b.invoiceNumber.localeCompare(a.invoiceNumber));
        setInvoices(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'invoices')
    );

    const paymentsQuery = query(
      collection(db, 'payments'),
      where('ownerId', '==', userId),
      limit(400)
    );
    const unsubPayments = onSnapshot(
      paymentsQuery,
      (snap) => {
        const list: Payment[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId || userId),
              customerId: String(data.customerId || ''),
              date: String(data.date || ''),
              amount: Number(data.amount) || 0,
              method: (data.method as PaymentMethod) || PaymentMethod.CASH,
              reference: String(data.reference || ''),
              notes: String(data.notes || ''),
              createdAt: data.createdAt,
              updatedAt: data.updatedAt,
            };
          })
          .sort((a, b) => b.date.localeCompare(a.date));
        setPayments(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
    );

    return () => {
      cancelled = true;
      unsubSettings();
      unsubServices();
      unsubCustomers();
      unsubInvoices();
      unsubPayments();
    };
  }, [authReady, userId, userEmail]);

  const signInWithGoogle = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const signOutUser = async () => {
    await signOut(auth);
  };

  const saveCustomer = async (input: CustomerInput): Promise<Customer> => {
    if (!userId) throw new Error('Not signed in');
    const isUpdate = Boolean(input.id);
    const id = input.id || uid('cust');
    const ref = doc(db, 'customers', id);
    const payload = {
      name: clampString(input.name, 120),
      company: clampString(input.company, 120),
      phone: clampString(input.phone, 40),
      email: clampString(input.email, 120),
      address: clampString(input.address, 300),
      domainName: clampString(input.domainName || '', 160),
      domainExpiryDate: clampString(input.domainExpiryDate || '', 20),
      hostingProvider: clampString(input.hostingProvider || '', 120),
      hostingExpiryDate: clampString(input.hostingExpiryDate || '', 20),
      notes: clampString(input.notes || '', 500),
      openingBalance: Number.isFinite(Number(input.openingBalance))
        ? Math.round(Number(input.openingBalance))
        : 0,
    };

    try {
      if (isUpdate) {
        await updateDoc(ref, {
          ...payload,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: userId,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return { id, ownerId: userId, ...payload };
    } catch (err) {
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, `customers/${id}`);
    }
  };

  const deleteCustomer = async (customerId: string): Promise<void> => {
    if (!userId) throw new Error('Not signed in');
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'customers', customerId));
      for (const inv of invoices.filter((i) => i.customerId === customerId)) {
        batch.delete(doc(db, 'invoices', inv.id));
      }
      for (const pay of payments.filter((p) => p.customerId === customerId)) {
        batch.delete(doc(db, 'payments', pay.id));
      }
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `customers/${customerId}`);
    }
  };

  const importCustomersBatch = async (rows: ParsedImportCustomer[]): Promise<number> => {
    if (!userId) throw new Error('Not signed in');
    const validRows = rows.slice(0, 200).filter((r) => r.name.trim().length > 0);
    if (validRows.length === 0) return 0;

    try {
      const batch = writeBatch(db);
      for (const row of validRows) {
        const id = uid('cust');
        batch.set(doc(db, 'customers', id), {
          ownerId: userId,
          name: clampString(row.name, 120),
          company: clampString(row.company, 120),
          phone: clampString(row.phone || 'N/A', 40),
          email: clampString(row.email, 120),
          address: clampString(row.address, 300),
          domainName: clampString(row.domainName || '', 160),
          domainExpiryDate: clampString(row.domainExpiryDate || '', 20),
          hostingProvider: clampString(row.hostingProvider || '', 120),
          hostingExpiryDate: clampString(row.hostingExpiryDate || '', 20),
          notes: clampString(row.notes || '', 500),
          openingBalance: Number.isFinite(row.openingBalance)
            ? Math.round(row.openingBalance)
            : 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      return validRows.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'customers');
    }
  };

  const importStyleInnBackup = async (
    backup: ParsedStyleInnBackup
  ): Promise<{
    clients: number;
    invoices: number;
    payments: number;
    services: number;
  }> => {
    if (!userId) throw new Error('Not signed in');
    const prefix = `imp_${userId.slice(0, 8)}`;

    const existingCustomerIds = new Set(customers.map((c) => c.id));
    const existingServiceIds = new Set(services.map((s) => s.id));
    const existingInvoiceIds = new Set(invoices.map((i) => i.id));
    const existingPaymentIds = new Set(payments.map((p) => p.id));

    const clientIdMap = new Map<string, string>();

    try {
      // Stage 1: Company settings, services, and customers (must commit before invoices/payments for ownsCustomer rule)
      const batch1 = writeBatch(db);

      if (backup.companyDetails) {
        const settingsRef = doc(db, 'settings', userId);
        const settingsSnap = await getDoc(settingsRef);
        const cd = backup.companyDetails;
        const companyUpdate = {
          companyName: clampString(
            cd.name || settings?.companyName || 'StyleIn Solutions',
            120
          ),
          address: clampString(cd.address || settings?.address || '', 300),
          phone: clampString(cd.phone || settings?.phone || '', 40),
          email: clampString(cd.email || settings?.email || '', 120),
          invoicePrefix: 'SI-2026',
          updatedAt: serverTimestamp(),
        };
        if (settingsSnap.exists()) {
          batch1.update(settingsRef, companyUpdate);
        } else {
          batch1.set(settingsRef, {
            ownerId: userId,
            logoDataUrl: '',
            defaultPaymentNote:
              'Standard 15 days payment terms. Payable via Bank Transfer, JazzCash, Easypaisa, or Cash.',
            servicesInitialized: true,
            ...companyUpdate,
            createdAt: serverTimestamp(),
          });
        }
      }

      for (const srv of backup.services) {
        const docId = sanitizeRuleId(`${prefix}_${srv.sourceId}`, 'srv');
        const ref = doc(db, 'services', docId);
        const payload = {
          name: clampString(srv.name, 120),
          description: clampString(srv.description, 800),
          defaultRate: Math.max(0, Math.round(srv.defaultRate)),
          updatedAt: serverTimestamp(),
        };
        if (existingServiceIds.has(docId)) {
          batch1.update(ref, payload);
        } else {
          batch1.set(ref, {
            ownerId: userId,
            ...payload,
            createdAt: serverTimestamp(),
          });
        }
      }

      for (const client of backup.clients) {
        const srcKey = client.sourceId || uid('client');
        const docId = sanitizeRuleId(`${prefix}_${srcKey}`, 'cust');
        clientIdMap.set(srcKey, docId);
        const ref = doc(db, 'customers', docId);
        const payload = {
          name: clampString(client.name, 120),
          company: clampString(client.company, 120),
          phone: clampString(client.phone || 'N/A', 40),
          email: clampString(client.email, 120),
          address: clampString(client.address, 300),
          domainName: clampString(client.domainName || '', 160),
          domainExpiryDate: clampString(client.domainExpiryDate || '', 20),
          hostingProvider: clampString(client.hostingProvider || '', 120),
          hostingExpiryDate: clampString(client.hostingExpiryDate || '', 20),
          notes: clampString(client.notes || '', 500),
          openingBalance: Math.round(client.openingBalance || 0),
          updatedAt: serverTimestamp(),
        };
        if (existingCustomerIds.has(docId)) {
          batch1.update(ref, payload);
        } else {
          batch1.set(ref, {
            ownerId: userId,
            ...payload,
            createdAt: serverTimestamp(),
          });
        }
      }

      await batch1.commit();

      // Stage 2: Invoices and Payments (customers now exist in Firestore)
      const batch2 = writeBatch(db);
      let importedInvoices = 0;
      let importedPayments = 0;

      for (const inv of backup.invoices) {
        const mappedCustomerId = clientIdMap.get(inv.sourceClientId);
        if (!mappedCustomerId) continue;
        const docId = sanitizeRuleId(`${prefix}_${inv.sourceId}`, 'inv');
        const ref = doc(db, 'invoices', docId);
        const payload = {
          invoiceNumber: clampString(inv.invoiceNumber, 40),
          date: clampString(inv.date || todayISO(), 20),
          dueDate: clampString(inv.dueDate, 20),
          items: sanitizeLineItems(inv.items),
          subtotal: Math.max(0, Math.round(inv.subtotal)),
          discount: Math.max(0, Math.round(inv.discount)),
          total: Math.max(0, Math.round(inv.total)),
          includePrevBalance: Boolean(inv.includePrevBalance),
          prevBalanceSnapshot: 0,
          notes: clampString(inv.notes, 500),
          updatedAt: serverTimestamp(),
        };
        if (existingInvoiceIds.has(docId)) {
          batch2.update(ref, payload);
        } else {
          batch2.set(ref, {
            ownerId: userId,
            customerId: mappedCustomerId,
            ...payload,
            createdAt: serverTimestamp(),
          });
        }
        importedInvoices += 1;
      }

      for (const pay of backup.payments) {
        const mappedCustomerId = clientIdMap.get(pay.sourceClientId);
        if (!mappedCustomerId || pay.amount <= 0) continue;
        const docId = sanitizeRuleId(`${prefix}_${pay.sourceId}`, 'pay');
        const ref = doc(db, 'payments', docId);
        const payload = {
          date: clampString(pay.date || todayISO(), 20),
          amount: Math.max(1, Math.round(pay.amount)),
          method: pay.method,
          reference: clampString(pay.reference, 100),
          notes: clampString(pay.notes, 300),
          updatedAt: serverTimestamp(),
        };
        if (existingPaymentIds.has(docId)) {
          batch2.update(ref, payload);
        } else {
          batch2.set(ref, {
            ownerId: userId,
            customerId: mappedCustomerId,
            ...payload,
            createdAt: serverTimestamp(),
          });
        }
        importedPayments += 1;
      }

      await batch2.commit();

      return {
        clients: backup.clients.length,
        invoices: importedInvoices,
        payments: importedPayments,
        services: backup.services.length,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'styleinn_backup_import');
    }
  };

  const importAttachedStyleInnBackup = async () => {
    const res = await fetch(ATTACHED_BACKUP_URL);
    if (!res.ok) {
      throw new Error('Could not load the attached StyleInn backup JSON file.');
    }
    const text = await res.text();
    const parsed = parseStyleInnBackupJson(text);
    if (!parsed) {
      throw new Error('Attached backup file format is invalid.');
    }
    return importStyleInnBackup(parsed);
  };

  const saveInvoice = async (input: InvoiceInput): Promise<Invoice> => {
    if (!userId) throw new Error('Not signed in');
    const cleanItems = sanitizeLineItems(input.items);
    if (cleanItems.length === 0) throw new Error('At least one service item is required.');

    const subtotal = cleanItems.reduce((sum, it) => sum + it.qty * it.rate, 0);
    const discount = Math.max(0, Math.round(Number(input.discount) || 0));
    const total = Math.max(0, subtotal - discount);
    const invId = uid('inv');

    const invoicePayload = {
      ownerId: userId,
      customerId: input.customerId,
      invoiceNumber: clampString(input.invoiceNumber, 40),
      date: clampString(input.date || todayISO(), 20),
      dueDate: clampString(input.dueDate, 20),
      items: cleanItems,
      subtotal,
      discount,
      total,
      includePrevBalance: Boolean(input.includePrevBalance),
      prevBalanceSnapshot: Math.round(Number(input.prevBalanceSnapshot) || 0),
      notes: clampString(input.notes, 500),
    };

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'invoices', invId), {
        ...invoicePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (input.initialPayment && input.initialPayment.amount > 0) {
        const payId = uid('pay');
        batch.set(doc(db, 'payments', payId), {
          ownerId: userId,
          customerId: input.customerId,
          date: clampString(input.date || todayISO(), 20),
          amount: Math.max(1, Math.round(input.initialPayment.amount)),
          method: input.initialPayment.method,
          reference: clampString(input.initialPayment.reference, 100),
          notes: clampString(
            input.initialPayment.notes || `Payment against ${invoicePayload.invoiceNumber}`,
            300
          ),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      return { id: invId, ...invoicePayload };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `invoices/${invId}`);
    }
  };

  const deleteInvoice = async (invoiceId: string): Promise<void> => {
    if (!userId) throw new Error('Not signed in');
    try {
      await deleteDoc(doc(db, 'invoices', invoiceId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `invoices/${invoiceId}`);
    }
  };

  const savePayment = async (input: PaymentInput): Promise<Payment> => {
    if (!userId) throw new Error('Not signed in');
    const payId = uid('pay');
    const payload = {
      ownerId: userId,
      customerId: input.customerId,
      date: clampString(input.date || todayISO(), 20),
      amount: Math.max(1, Math.round(Number(input.amount) || 0)),
      method: input.method,
      reference: clampString(input.reference, 100),
      notes: clampString(input.notes, 300),
    };

    try {
      await setDoc(doc(db, 'payments', payId), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { id: payId, ...payload };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `payments/${payId}`);
    }
  };

  const deletePayment = async (paymentId: string): Promise<void> => {
    if (!userId) throw new Error('Not signed in');
    try {
      await deleteDoc(doc(db, 'payments', paymentId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `payments/${paymentId}`);
    }
  };

  const saveService = async (input: ServiceInput): Promise<void> => {
    if (!userId) throw new Error('Not signed in');
    const isUpdate = Boolean(input.id);
    const id = input.id || uid('srv');
    const payload = {
      name: clampString(input.name, 120),
      description: clampString(input.description, 800),
      defaultRate: Math.max(0, Math.round(Number(input.defaultRate) || 0)),
    };

    try {
      if (isUpdate) {
        await updateDoc(doc(db, 'services', id), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'services', id), {
          ownerId: userId,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, isUpdate ? OperationType.UPDATE : OperationType.CREATE, `services/${id}`);
    }
  };

  const deleteService = async (serviceId: string): Promise<void> => {
    if (!userId) throw new Error('Not signed in');
    try {
      await deleteDoc(doc(db, 'services', serviceId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `services/${serviceId}`);
    }
  };

  const syncClientServicesCatalog = async (): Promise<{
    removed: number;
    upserted: number;
  }> => {
    if (!userId) throw new Error('Not signed in');
    const prefix = `srv_${userId.slice(0, 8)}`;
    const existingById = new Map(services.map((s) => [s.id, s]));
    const targetIds = new Set(
      CLIENT_PACKAGE_SERVICES.map((pkg) => sanitizeRuleId(`${prefix}_${pkg.slug}`, 'srv'))
    );

    const batch = writeBatch(db);
    let removed = 0;
    let upserted = 0;
    let hasDomainOrHosting = false;

    for (const s of services) {
      if (isDomainOrHostingService(s.name)) {
        hasDomainOrHosting = true;
        continue;
      }
      if (!targetIds.has(s.id)) {
        batch.delete(doc(db, 'services', s.id));
        removed += 1;
      }
    }

    if (!hasDomainOrHosting) {
      for (const dh of DOMAIN_HOSTING_SERVICES) {
        const docId = sanitizeRuleId(`${prefix}_${dh.slug}`, 'srv');
        batch.set(doc(db, 'services', docId), {
          ownerId: userId,
          name: clampString(dh.name, 120),
          description: clampString(dh.description, 800),
          defaultRate: dh.defaultRate,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        upserted += 1;
      }
    }

    for (const pkg of CLIENT_PACKAGE_SERVICES) {
      const docId = sanitizeRuleId(`${prefix}_${pkg.slug}`, 'srv');
      const ref = doc(db, 'services', docId);
      const existing = existingById.get(docId);
      const payload = {
        name: clampString(pkg.name, 120),
        description: clampString(pkg.description, 800),
        defaultRate: pkg.defaultRate,
        updatedAt: serverTimestamp(),
      };
      if (existing) {
        if (
          existing.name !== payload.name ||
          existing.description !== payload.description ||
          existing.defaultRate !== payload.defaultRate
        ) {
          batch.update(ref, payload);
          upserted += 1;
        }
      } else {
        batch.set(ref, {
          ownerId: userId,
          ...payload,
          createdAt: serverTimestamp(),
        });
        upserted += 1;
      }
    }

    if (removed === 0 && upserted === 0) {
      return { removed: 0, upserted: 0 };
    }

    try {
      await batch.commit();
      return { removed, upserted };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'services');
    }
  };

  // One-time guarded sync so existing accounts immediately get the requested services catalog
  useEffect(() => {
    if (!authReady || !userId || dataLoading || !servicesLoaded) return;
    if (catalogSyncAttemptedRef.current === userId) return;

    const storageKey = `sis_services_catalog_v2_${userId}`;
    try {
      if (window.localStorage.getItem(storageKey) === 'done') {
        catalogSyncAttemptedRef.current = userId;
        return;
      }
      catalogSyncAttemptedRef.current = userId;
      window.localStorage.setItem(storageKey, 'done');
    } catch {
      catalogSyncAttemptedRef.current = userId;
    }

    void syncClientServicesCatalog().catch(() => {
      // Allow manual retry via Services tab button if offline
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Ignore storage restrictions
      }
    });
  }, [authReady, userId, dataLoading, servicesLoaded, services]);

  const saveSettings = async (input: SettingsUpdateInput): Promise<void> => {
    if (!userId) throw new Error('Not signed in');
    const ref = doc(db, 'settings', userId);
    const payload = {
      companyName: clampString(input.companyName || 'StyleIn Solutions', 120),
      address: clampString(input.address, 300),
      phone: clampString(input.phone, 40),
      email: clampString(input.email, 120),
      logoDataUrl: (input.logoDataUrl || '').slice(0, 150000),
      invoicePrefix: clampString(input.invoicePrefix || 'SIS', 20),
      defaultPaymentNote: clampString(input.defaultPaymentNote, 300),
    };

    try {
      await updateDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `settings/${userId}`);
    }
  };

  return {
    user,
    authReady,
    authLoading,
    authError,
    dataLoading,
    settings: settings ?? (userId ? createDefaultSettings(userId, userEmail) : null),
    services,
    customers,
    invoices,
    payments,
    signInWithGoogle,
    signOutUser,
    saveCustomer,
    deleteCustomer,
    importCustomersBatch,
    importStyleInnBackup,
    importAttachedStyleInnBackup,
    saveInvoice,
    deleteInvoice,
    savePayment,
    deletePayment,
    saveService,
    deleteService,
    syncClientServicesCatalog,
    saveSettings,
  };
}
