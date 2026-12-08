import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  CompanySettings,
  Customer,
  CustomerSummary,
  Invoice,
  InvoiceStatus,
  LedgerRow,
} from '../types/accounting';
import { formatPKPhone, formatPKR, numberToWordsPKR, todayISO } from './accounting';

type AutoTableDoc = jsPDF & { lastAutoTable?: { finalY: number } };

export interface InvoiceExportOptions {
  /** When true, generates ONLY this specific invoice without adding previous balance */
  standalone?: boolean;
  /** Paid amount allocated to this specific invoice */
  paidAmount?: number;
  /** Remaining due amount for this specific invoice */
  dueAmount?: number;
  /** Optional override for previous balance when standalone is false */
  previousBalanceOverride?: number;
}

export function buildInvoicePdfDoc(
  invoice: Invoice,
  customer: Customer,
  settings: CompanySettings,
  status: InvoiceStatus,
  options?: InvoiceExportOptions
): AutoTableDoc {
  const doc = new jsPDF() as AutoTableDoc;
  const standalone = options?.standalone ?? !invoice.includePrevBalance;
  const prevBalanceVal =
    options?.previousBalanceOverride !== undefined
      ? options.previousBalanceOverride
      : invoice.prevBalanceSnapshot;
  const showPrevBalance = !standalone && prevBalanceVal !== 0;

  const paidAmt = options?.paidAmount ?? 0;
  const dueAmt = options?.dueAmount ?? invoice.total;
  const finalPayable = showPrevBalance ? dueAmt + prevBalanceVal : dueAmt;
  const companyName = settings.companyName || 'StyleIn Solutions';

  // Top emerald corporate accent stripe
  doc.setFillColor(5, 150, 105);
  doc.rect(0, 0, 210, 3.5, 'F');

  // Masthead: Logo / Monogram + Company Info (Left)
  let textX = 14;
  if (settings.logoDataUrl) {
    try {
      const fmt = settings.logoDataUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(settings.logoDataUrl, fmt, 14, 11, 20, 20);
      textX = 39;
    } catch {
      // Ignore invalid logo data
    }
  } else {
    doc.setFillColor(15, 23, 42);
    doc.roundedRect(14, 11, 14, 14, 2.5, 2.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    const initials = companyName
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'SI';
    doc.text(initials, 21, 20, { align: 'center' });
    textX = 33;
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16.5);
  doc.text(companyName, textX, 17);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  let headerY = 23;
  if (settings.address) {
    const addrLines = doc.splitTextToSize(settings.address, 88) as string[];
    doc.text(addrLines, textX, headerY);
    headerY += addrLines.length * 4;
  }
  const contactLine = [settings.phone, settings.email].filter(Boolean).join('   |   ');
  if (contactLine) {
    doc.setTextColor(100, 116, 139);
    doc.text(contactLine, textX, headerY);
  }

  // Masthead: INVOICE Title + Number + Status Stamp (Right)
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('INVOICE', 196, 18.5, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text(invoice.invoiceNumber, 196, 25, { align: 'right' });

  // Status Stamp Box
  const statusStyles: Record<
    InvoiceStatus,
    { fill: [number, number, number]; border: [number, number, number]; text: [number, number, number] }
  > = {
    Paid: { fill: [236, 253, 245], border: [16, 185, 129], text: [4, 120, 87] },
    Partial: { fill: [255, 251, 235], border: [245, 158, 11], text: [180, 83, 9] },
    Unpaid: { fill: [255, 241, 242], border: [244, 63, 94], text: [190, 18, 60] },
  };
  const stStyle = statusStyles[status];
  doc.setFillColor(...stStyle.fill);
  doc.setDrawColor(...stStyle.border);
  doc.setLineWidth(0.35);
  doc.roundedRect(166, 28.5, 30, 7.5, 1.5, 1.5, 'FD');
  doc.setTextColor(...stStyle.text);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(status.toUpperCase(), 181, 33.6, { align: 'center' });

  // Clean divider below masthead
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(14, 41.5, 196, 41.5);

  // Two-column Billing & Invoice Summary Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('BILL TO', 14, 49);

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(customer.name, 14, 55.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  let yCursor = 60.5;
  if (customer.company) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(51, 65, 85);
    doc.text(customer.company, 14, yCursor);
    doc.setFont('helvetica', 'normal');
    yCursor += 4.8;
  }
  if (customer.domainName) {
    doc.setTextColor(5, 150, 105);
    doc.setFontSize(8.5);
    doc.text(customer.domainName, 14, yCursor);
    doc.setFontSize(9);
    yCursor += 4.6;
  }
  if (customer.phone) {
    doc.setTextColor(71, 85, 105);
    doc.text(`Phone: ${customer.phone}`, 14, yCursor);
    yCursor += 4.6;
  }
  if (customer.email) {
    doc.setTextColor(71, 85, 105);
    doc.text(`Email: ${customer.email}`, 14, yCursor);
    yCursor += 4.6;
  }
  if (customer.address) {
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(8.5);
    const custAddrLines = doc.splitTextToSize(customer.address, 94) as string[];
    doc.text(custAddrLines, 14, yCursor);
    yCursor += custAddrLines.length * 4.2;
  }

  // Right Metadata Summary Box
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.roundedRect(116, 46, 80, 35, 2.5, 2.5, 'FD');

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Invoice Date', 121, 53);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(invoice.date, 191, 53, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Due Date', 121, 59.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(invoice.dueDate || 'On Receipt', 191, 59.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Currency', 121, 66);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('PKR (Rs.)', 191, 66, { align: 'right' });

  doc.setDrawColor(226, 232, 240);
  doc.line(121, 70, 191, 70);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    status === 'Paid' && !showPrevBalance ? 'Amount Paid' : 'Balance Due',
    121,
    76.5
  );
  doc.setFontSize(11);
  if (finalPayable > 0) {
    doc.setTextColor(190, 18, 60);
  } else {
    doc.setTextColor(4, 120, 87);
  }
  doc.text(
    formatPKR(status === 'Paid' && !showPrevBalance ? invoice.total : finalPayable),
    191,
    76.5,
    { align: 'right' }
  );

  // Line items table (Executive borderless-column horizontal hairline style)
  const tableStartY = Math.max(yCursor + 6, 88);
  const tableRows = invoice.items.map((item, idx) => [
    String(idx + 1).padStart(2, '0'),
    item.description ? `${item.name}\n${item.description}` : item.name,
    String(item.qty),
    formatPKR(item.rate),
    formatPKR(item.qty * item.rate),
  ]);

  autoTable(doc, {
    startY: tableStartY,
    head: [['#', 'Service / Description', 'Qty', 'Rate (PKR)', 'Amount (PKR)']],
    body: tableRows,
    theme: 'plain',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontSize: 8.5,
      fontStyle: 'bold',
      cellPadding: { top: 3.8, bottom: 3.8, left: 3.5, right: 3.5 },
    },
    styles: {
      fontSize: 9,
      cellPadding: { top: 4, bottom: 4, left: 3.5, right: 3.5 },
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: { bottom: 0.25 },
      valign: 'top',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 11, halign: 'center', textColor: [100, 116, 139] },
      1: { cellWidth: 'auto' },
      2: { cellWidth: 15, halign: 'center' },
      3: { cellWidth: 34, halign: 'right' },
      4: { cellWidth: 37, halign: 'right', fontStyle: 'bold', textColor: [15, 23, 42] },
    },
  });

  // Lower Two-Column Section: Amount in Words + Payment Notes (Left) & Totals Breakdown (Right)
  const lowerStartY = (doc.lastAutoTable?.finalY ?? 130) + 9;

  // Left: Amount in Words box
  const wordsAmount = status === 'Paid' && !showPrevBalance ? invoice.total : finalPayable;
  const wordsText = `PKR ${numberToWordsPKR(wordsAmount)}`;
  const wrappedWords = doc.splitTextToSize(wordsText, 86) as string[];
  const wordsBoxHeight = Math.max(15, 9 + wrappedWords.length * 4.2);

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.roundedRect(14, lowerStartY, 92, wordsBoxHeight, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text('AMOUNT IN WORDS', 18, lowerStartY + 5.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(wrappedWords, 18, lowerStartY + 10.5);

  // Left: Payment Instructions & Notes
  const noteText =
    invoice.notes ||
    settings.defaultPaymentNote ||
    'Payable via Bank Transfer, JazzCash, Easypaisa, or Cash.';
  const notesY = lowerStartY + wordsBoxHeight + 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('PAYMENT INSTRUCTIONS & TERMS', 14, notesY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(noteText, 14, notesY + 5, { maxWidth: 92 });

  // Right: Totals Breakdown Table
  const summaryRows: Array<[string, string]> = [['Subtotal', formatPKR(invoice.subtotal)]];
  if (invoice.discount > 0) {
    summaryRows.push(['Discount', `- ${formatPKR(invoice.discount)}`]);
  }
  summaryRows.push(['Invoice Total', formatPKR(invoice.total)]);

  if (paidAmt > 0 && status !== 'Unpaid') {
    summaryRows.push(['Paid (This Invoice)', `- ${formatPKR(paidAmt)}`]);
  }

  if (showPrevBalance) {
    summaryRows.push(['Other Pending Balance', `+ ${formatPKR(prevBalanceVal)}`]);
    summaryRows.push(['Total Payable', formatPKR(finalPayable)]);
  } else {
    summaryRows.push([
      status === 'Paid' ? 'Balance Due (Settled)' : 'Pending Due',
      formatPKR(dueAmt),
    ]);
  }

  autoTable(doc, {
    startY: lowerStartY,
    body: summaryRows,
    theme: 'plain',
    margin: { left: 112, right: 14 },
    styles: {
      fontSize: 9,
      cellPadding: { top: 2.8, bottom: 2.8, left: 3.5, right: 3.5 },
      textColor: [51, 65, 85],
    },
    columnStyles: {
      0: { fontStyle: 'normal', halign: 'left' },
      1: { fontStyle: 'bold', halign: 'right', textColor: [15, 23, 42] },
    },
    didParseCell: (hook) => {
      if (hook.row.index === summaryRows.length - 1) {
        hook.cell.styles.fillColor = [15, 23, 42];
        hook.cell.styles.textColor = [255, 255, 255];
        hook.cell.styles.fontStyle = 'bold';
        hook.cell.styles.fontSize = 10;
        hook.cell.styles.cellPadding = { top: 4, bottom: 4, left: 4, right: 4 };
      }
    },
  });

  // Executive Footer & Authorized Signatory
  const footerLineY = 266;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.line(146, footerLineY, 196, footerLineY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text('Authorized Signatory', 171, footerLineY + 5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`For ${companyName}`, 171, footerLineY + 9.2, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'This is a computer-generated invoice and does not require a physical signature.',
    14,
    footerLineY + 5
  );

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(14, 281, 196, 281);

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Thank you for your business — ${companyName}${settings.phone ? `  |  ${settings.phone}` : ''}${settings.email ? `  |  ${settings.email}` : ''}`,
    105,
    287.5,
    { align: 'center' }
  );

  // Bottom emerald accent stripe
  doc.setFillColor(5, 150, 105);
  doc.rect(0, 294.5, 210, 2.5, 'F');

  return doc;
}

export function downloadInvoicePdf(
  invoice: Invoice,
  customer: Customer,
  settings: CompanySettings,
  status: InvoiceStatus,
  options?: InvoiceExportOptions
): void {
  const doc = buildInvoicePdfDoc(invoice, customer, settings, status, options);
  doc.save(`${invoice.invoiceNumber}_${invoice.date}.pdf`);
}

export function buildInvoiceWhatsAppMessage(
  invoice: Invoice,
  customer: Customer,
  settings: CompanySettings,
  options?: InvoiceExportOptions
): string {
  const standalone = options?.standalone ?? !invoice.includePrevBalance;
  const prevBalanceVal =
    options?.previousBalanceOverride !== undefined
      ? options.previousBalanceOverride
      : invoice.prevBalanceSnapshot;
  const showPrevBalance = !standalone && prevBalanceVal !== 0;

  const paidAmt = options?.paidAmount ?? 0;
  const dueAmt = options?.dueAmount ?? invoice.total;
  const netPayable = showPrevBalance ? dueAmt + prevBalanceVal : dueAmt;

  const itemLines = invoice.items
    .map((item) => `• ${item.name} (x${item.qty}): ${formatPKR(item.qty * item.rate)}`)
    .join('\n');

  const lines = [
    `*INVOICE ${invoice.invoiceNumber}* — ${settings.companyName || 'StyleIn Solutions'}`,
    `Dear ${customer.name},`,
    `Invoice Date: ${invoice.date}`,
    ...(invoice.dueDate ? [`Due Date: ${invoice.dueDate}`] : []),
    '',
    '*Services:*',
    itemLines,
  ];

  if (invoice.discount > 0) {
    lines.push(`Discount: -${formatPKR(invoice.discount)}`);
  }

  lines.push('', `Invoice Total: *${formatPKR(invoice.total)}*`);

  if (paidAmt > 0) {
    lines.push(`Paid: ${formatPKR(paidAmt)}`);
  }

  if (showPrevBalance) {
    lines.push(`Other Pending Balance: ${formatPKR(prevBalanceVal)}`);
    lines.push(`*Total Payable: ${formatPKR(netPayable)}*`);
  } else {
    lines.push(
      dueAmt > 0
        ? `*Pending Due (This Invoice): ${formatPKR(dueAmt)}*`
        : `*Status: Paid*`
    );
  }

  if (invoice.notes) {
    lines.push('', invoice.notes);
  }
  lines.push('', `Thank you,`, settings.companyName || 'StyleIn Solutions');

  return lines.join('\n');
}

export function getWhatsAppUrl(phone: string, message: string): string {
  const pk = formatPKPhone(phone);
  const encoded = encodeURIComponent(message);
  return pk ? `https://wa.me/${pk}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function canNativeShareFiles(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function';
}

export async function nativeShareInvoicePdf(
  invoice: Invoice,
  customer: Customer,
  settings: CompanySettings,
  status: InvoiceStatus,
  options?: InvoiceExportOptions
): Promise<'shared' | 'unsupported' | 'cancelled'> {
  if (!canNativeShareFiles()) return 'unsupported';
  const doc = buildInvoicePdfDoc(invoice, customer, settings, status, options);
  const blob = doc.output('blob');
  const file = new File([blob], `${invoice.invoiceNumber}_${invoice.date}.pdf`, { type: 'application/pdf' });

  if (!navigator.canShare({ files: [file] })) {
    return 'unsupported';
  }

  try {
    await navigator.share({
      files: [file],
      title: `Invoice ${invoice.invoiceNumber} (${invoice.date})`,
      text: buildInvoiceWhatsAppMessage(invoice, customer, settings, options),
    });
    return 'shared';
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}

export function buildLedgerPdfDoc(
  customer: Customer,
  rows: LedgerRow[],
  summary: CustomerSummary,
  settings: CompanySettings,
  dateRangeLabel: string
): AutoTableDoc {
  const doc = new jsPDF() as AutoTableDoc;

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 34, 'F');

  let textX = 14;
  if (settings.logoDataUrl) {
    try {
      const fmt = settings.logoDataUrl.includes('image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(settings.logoDataUrl, fmt, 14, 6, 22, 22);
      textX = 41;
    } catch {
      // Ignore logo failure
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(settings.companyName || 'StyleIn Solutions', textX, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text([settings.phone, settings.address].filter(Boolean).join('  |  '), textX, 22);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('CUSTOMER LEDGER', 196, 16, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Generated: ${todayISO()}`, 196, 23, { align: 'right' });

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(
    `${customer.name}${customer.company ? ` (${customer.company})` : ''}`,
    14,
    45
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `Phone: ${customer.phone}   |   Period: ${dateRangeLabel}`,
    14,
    51
  );

  doc.setFont('helvetica', 'bold');
  doc.text(
    `Total Billed: ${formatPKR(summary.billed)}   |   Total Paid: ${formatPKR(summary.paid)}   |   Balance Due: ${formatPKR(summary.balance)}`,
    14,
    58
  );

  autoTable(doc, {
    startY: 65,
    head: [['Date', 'Type', 'Details / Payment Source', 'Debit (+)', 'Credit (-)', 'Balance']],
    body: rows.map((r) => [
      r.date,
      r.type,
      r.subtext ? `${r.details} — ${r.subtext}` : r.details,
      r.debit > 0 ? formatPKR(r.debit) : '—',
      r.credit > 0 ? formatPKR(r.credit) : '—',
      formatPKR(r.runningBalance),
    ]),
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.8, textColor: [30, 41, 59] },
    columnStyles: {
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right', fontStyle: 'bold' },
    },
  });

  return doc;
}

export function downloadLedgerPdf(
  customer: Customer,
  rows: LedgerRow[],
  summary: CustomerSummary,
  settings: CompanySettings,
  dateRangeLabel: string
): void {
  const doc = buildLedgerPdfDoc(customer, rows, summary, settings, dateRangeLabel);
  const safeName = customer.name.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`Ledger_${safeName}.pdf`);
}

export async function nativeShareLedgerPdf(
  customer: Customer,
  rows: LedgerRow[],
  summary: CustomerSummary,
  settings: CompanySettings,
  dateRangeLabel: string
): Promise<'shared' | 'unsupported' | 'cancelled'> {
  if (!canNativeShareFiles()) return 'unsupported';
  const doc = buildLedgerPdfDoc(customer, rows, summary, settings, dateRangeLabel);
  const blob = doc.output('blob');
  const safeName = customer.name.replace(/[^a-zA-Z0-9_-]+/g, '_');
  const file = new File([blob], `Ledger_${safeName}.pdf`, { type: 'application/pdf' });

  if (!navigator.canShare({ files: [file] })) return 'unsupported';

  const msg = buildLedgerWhatsAppMessage(customer, summary, settings);
  try {
    await navigator.share({
      files: [file],
      title: `Statement — ${customer.name}`,
      text: msg,
    });
    return 'shared';
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') return 'cancelled';
    return 'unsupported';
  }
}

export function buildLedgerWhatsAppMessage(
  customer: Customer,
  summary: CustomerSummary,
  settings: CompanySettings
): string {
  return [
    `*Account Statement* — ${settings.companyName || 'StyleIn Solutions'}`,
    `Dear ${customer.name},`,
    '',
    `Total Billed: ${formatPKR(summary.billed)}`,
    `Total Paid: ${formatPKR(summary.paid)}`,
    `*Current Outstanding Balance: ${formatPKR(summary.balance)}*`,
    '',
    settings.defaultPaymentNote || 'Payable via JazzCash, Easypaisa, Bank Transfer, or Cash.',
    '',
    `Thank you,`,
    settings.companyName || 'StyleIn Solutions',
  ].join('\n');
}
