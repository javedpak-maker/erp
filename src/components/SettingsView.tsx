import React, { useEffect, useState } from 'react';
import { Building2, LogOut, Upload } from 'lucide-react';
import { SettingsUpdateInput } from '../hooks/useAccountingStore';
import { CompanySettings } from '../types/accounting';

interface SettingsViewProps {
  settings: CompanySettings;
  adminEmail: string;
  onSave: (input: SettingsUpdateInput) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function SettingsView({
  settings,
  adminEmail,
  onSave,
  onSignOut,
}: SettingsViewProps) {
  const [companyName, setCompanyName] = useState(settings.companyName);
  const [phone, setPhone] = useState(settings.phone);
  const [email, setEmail] = useState(settings.email);
  const [address, setAddress] = useState(settings.address);
  const [logoDataUrl, setLogoDataUrl] = useState(settings.logoDataUrl);
  const [invoicePrefix, setInvoicePrefix] = useState(settings.invoicePrefix);
  const [defaultPaymentNote, setDefaultPaymentNote] = useState(
    settings.defaultPaymentNote
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setCompanyName(settings.companyName);
    setPhone(settings.phone);
    setEmail(settings.email);
    setAddress(settings.address);
    setLogoDataUrl(settings.logoDataUrl);
    setInvoicePrefix(settings.invoicePrefix);
    setDefaultPaymentNote(settings.defaultPaymentNote);
  }, [settings]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 180;
        const scale = Math.min(maxDim / img.width, maxDim / img.height, 1);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngData = canvas.toDataURL('image/png');
        const finalData =
          pngData.length <= 120000 ? pngData : canvas.toDataURL('image/jpeg', 0.8);
        setLogoDataUrl(finalData);
      };
      img.src = String(ev.target?.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        companyName,
        address,
        phone,
        email,
        logoDataUrl,
        invoicePrefix,
        defaultPaymentNote,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Company Settings</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Customize your StyleIn Solutions branding, logo, and invoice details printed on PDFs
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 text-sm"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-slate-100">
          {logoDataUrl ? (
            <img
              src={logoDataUrl}
              alt="Company logo"
              referrerPolicy="no-referrer"
              className="w-16 h-16 rounded-xl object-contain border border-slate-200 p-1.5 bg-white shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-slate-100 border border-dashed border-slate-300 flex items-center justify-center text-slate-400 shrink-0">
              <Building2 className="w-6 h-6" />
            </div>
          )}

          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-slate-800">
              Company Logo (Appears on Invoice & Ledger PDFs)
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Upload Logo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="sr-only"
                />
              </label>
              {logoDataUrl && (
                <button
                  type="button"
                  onClick={() => setLogoDataUrl('')}
                  className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                >
                  Remove logo
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Company Name *
            </label>
            <input
              required
              maxLength={120}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Invoice Number Prefix
            </label>
            <input
              required
              maxLength={20}
              value={invoicePrefix}
              onChange={(e) => setInvoicePrefix(e.target.value)}
              placeholder="SIS"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 font-mono"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Business Phone
            </label>
            <input
              maxLength={40}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0300-0000000"
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Billing Email
            </label>
            <input
              type="email"
              maxLength={120}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Business Address
          </label>
          <input
            maxLength={300}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Office address, city"
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Default Invoice Payment Instructions
          </label>
          <input
            maxLength={300}
            value={defaultPaymentNote}
            onChange={(e) => setDefaultPaymentNote(e.target.value)}
            placeholder="JazzCash, Easypaisa, Bank account details..."
            className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300"
          />
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Admin Account */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-sm font-bold text-slate-900">Admin Account</div>
          <div className="text-xs text-slate-500 mt-0.5">
            Signed in as <span className="font-medium text-slate-700">{adminEmail}</span> · Currency PKR (Rs.)
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
