import React, { useState, useEffect } from 'react';
import { Lock, Eye, EyeOff, AlertCircle, ExternalLink, ShieldCheck } from 'lucide-react';
import { BRAND_NAME } from '../../types/settings';
import { verifyPartnerPin } from '../../services/sheetsSync';

interface PinLockModalProps {
  isOpen: boolean;
  initialError?: string;
  sheetsUrl?: string;
  onUnlock: (pin: string) => void;
}

export const PinLockModal: React.FC<PinLockModalProps> = ({
  isOpen,
  initialError,
  sheetsUrl,
  onUnlock,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [errorMsg, setErrorMsg] = useState(initialError || '');
  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPinInput('');
      setErrorMsg(initialError || '');
    }
  }, [isOpen, initialError]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinInput.trim();
    if (!cleaned || isVerifying) return;

    setIsVerifying(true);
    setErrorMsg('');

    try {
      const result = await verifyPartnerPin(cleaned, sheetsUrl);
      if (result.valid) {
        setPinInput('');
        onUnlock(cleaned);
      } else {
        setErrorMsg(result.error || 'Unauthorized: Invalid PIN');
      }
    } catch {
      setErrorMsg('Could not verify Partner PIN. Check your connection and try again.');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-emerald-950/90 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-emerald-200 overflow-hidden">
        <div className="bg-emerald-950 text-white px-6 py-5 flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-extrabold text-lg tracking-tight leading-tight">
              {BRAND_NAME} Partner Lock
            </h2>
            <p className="text-xs text-emerald-200/80 font-medium mt-0.5">
              Enter Partner PIN to access counter controls
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1.5">
              Partner PIN
            </label>
            <div className="relative">
              <input
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                autoFocus
                required
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter partner PIN"
                className="w-full pl-4 pr-11 py-3 text-base font-bold tracking-widest bg-slate-50 border border-slate-300 rounded-2xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 p-0.5"
                title={showPin ? 'Hide PIN' : 'Show PIN'}
              >
                {showPin ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={!pinInput.trim() || isVerifying}
            className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] disabled:opacity-50 text-white font-extrabold text-sm shadow-md transition-all flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{isVerifying ? 'Verifying PIN...' : 'Unlock Counter'}</span>
          </button>

          <div className="pt-2 border-t border-slate-100 text-center">
            <a
              href="#/menu"
              onClick={(e) => {
                e.preventDefault();
                window.location.hash = '#/menu';
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-800"
            >
              <span>Open Public Customer QR Menu</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </form>
      </div>
    </div>
  );
};
