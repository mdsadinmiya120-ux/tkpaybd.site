import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
  AlertCircle,
  Wallet,
  X,
  Clock,
  ArrowRight,
  Check,
  Copy,
  Hash,
  Phone
} from 'lucide-react';
import { BalanceTransferRecord, MerchantProfile } from '../types';
import { USDT_LOGO_URL } from '../constants/logos';
import { database } from '../firebase';
import { ref, onValue } from 'firebase/database';

interface BalanceTransferModalProps {
  merchant: MerchantProfile;
  onTransferBalance: (
    recipient: MerchantProfile,
    amount: number,
    note?: string
  ) => Promise<{ ok: boolean; transferId?: string; message: string }>;
  onSuccessReturn: () => void;
}

const STORAGE_KEY_TRANSFERS = 'chaopaopay_balance_transfers';
const OFFICIAL_USDT_ADDRESS = 'TMBXHoZLCUjQzeFvcQTWpbRU46VHDMqWsm';

export const BalanceTransferModal: React.FC<BalanceTransferModalProps> = ({
  merchant,
  onTransferBalance,
  onSuccessReturn,
}) => {
  const [senderPhone, setSenderPhone] = useState(merchant.phone || '');
  const [amount, setAmount] = useState('5');
  const [note, setNote] = useState('');
  const [trxId, setTrxId] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [step, setStep] = useState<'form' | 'payment'>('form');
  const [timeLeft, setTimeLeft] = useState(14 * 60 + 59);
  const [copiedId, setCopiedId] = useState(false);

  const [successInfo, setSuccessInfo] = useState<{
    transferId: string;
    recipientName: string;
    recipientId: string;
    amount: number;
    phone?: string;
    note?: string;
    trxId?: string;
  } | null>(null);

  const [transfers, setTransfers] = useState<BalanceTransferRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_TRANSFERS);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  // Active live countdown timer for Payment Checkout page (ticking every second)
  useEffect(() => {
    if (step !== 'payment') {
      setTimeLeft(14 * 60 + 59);
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  useEffect(() => {
    if (!database) return;
    const trfRef = ref(database, 'balance_transfers');
    const unsubTrf = onValue(trfRef, (snap) => {
      if (snap.exists()) {
        const raw = snap.val();
        const list = (Array.isArray(raw) ? raw : Object.values(raw)) as BalanceTransferRecord[];
        const valid = list
          .filter((item) => item && item.transferId)
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setTransfers(valid);
        try {
          localStorage.setItem(STORAGE_KEY_TRANSFERS, JSON.stringify(valid));
        } catch {}
      }
    });

    return () => {
      unsubTrf();
    };
  }, []);

  const currentIdLower = (merchant.merchantId || '').trim().toLowerCase();

  const myTransfers = useMemo(() => {
    return transfers.filter(
      (t) =>
        t.fromMerchantId.trim().toLowerCase() === currentIdLower ||
        t.toMerchantId.trim().toLowerCase() === currentIdLower
    );
  }, [transfers, currentIdLower]);

  const formatBDT = (val: number) =>
    `৳${val.toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT`;

  const handleCopyRecipientId = () => {
    try {
      navigator.clipboard.writeText(OFFICIAL_USDT_ADDRESS);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    } catch {}
  };

  // Step 1: Proceed to Payment Checkout
  const handleProceedToPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const numAmount = parseFloat(amount) || 0;
    if (numAmount < 5) {
      setErrorMsg('ইউএসডিটি (USDT) পরিমাণ সর্বনিম্ন ৫ এবং সর্বোচ্চ ১০০,০০০ হতে হবে।');
      return;
    }

    const bdtNeeded = numAmount * 120;
    if (bdtNeeded > Number(merchant.balance || 0)) {
      setErrorMsg(`আপনার অ্যাকাউন্টে পর্যাপ্ত ব্যালেন্স নেই। $${numAmount} USDT ট্রান্সফার করতে ৳${bdtNeeded.toLocaleString('en-BD')} BDT প্রয়োজন (রেট: ১২০ টাকা)। আপনার বর্তমান ব্যালেন্স: ৳${Number(merchant.balance || 0).toLocaleString('en-BD')} BDT।`);
      return;
    }

    // Move to payment checkout view
    setStep('payment');
  };

  // Step 2: Final Confirm & Submit
  const handleFinalConfirmTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanTrx = trxId.trim().toUpperCase();
    if (cleanTrx.length < 6) {
      setErrorMsg('সঠিক ট্রানজেকশন হ্যাশ (TxID / Hash) লিখুন।');
      return;
    }

    const numAmount = parseFloat(amount) || 0;
    const bdtNeeded = numAmount * 120;
    if (bdtNeeded > Number(merchant.balance || 0)) {
      setErrorMsg(`আপনার অ্যাকাউন্টে পর্যাপ্ত ব্যালেন্স নেই। $${numAmount} USDT ট্রান্সফার করতে ৳${bdtNeeded.toLocaleString('en-BD')} BDT প্রয়োজন (রেট: ১২০ টাকা)। আপনার বর্তমান ব্যালেন্স: ৳${Number(merchant.balance || 0).toLocaleString('en-BD')} BDT।`);
      return;
    }

    const target: MerchantProfile = {
      merchantId: OFFICIAL_USDT_ADDRESS,
      name: 'USDT Official Wallet',
      email: 'usdt@tkpaybd.site',
      phone: senderPhone || merchant.phone || '01926516246',
      avatar: 'U',
      balance: 0,
      totalDeposits: 0,
      depositCount: 0,
      todayDeposits: 0,
      totalWithdrawals: 0,
      withdrawalCount: 0,
      todayWithdrawals: 0,
      kycStatus: 'Verified',
    };

    setLoading(true);
    try {
      const res = await onTransferBalance(target, numAmount, note.trim() || undefined);
      if (res.ok) {
        setSuccessInfo({
          transferId: res.transferId || '',
          recipientName: 'USDT Official Wallet',
          recipientId: OFFICIAL_USDT_ADDRESS,
          phone: senderPhone,
          amount: numAmount,
          note: note.trim() || undefined,
          trxId: cleanTrx,
        });
        setStep('form');
        setNote('');
        setTrxId('');
      } else {
        setErrorMsg(res.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const quickAmounts = [5, 10, 25, 50, 100, 500];

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-16">
      {/* Top Wallet Balance Card - Same luxury green gradient as Add Balance */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#062E26] via-[#0B463A] to-[#0E6251] p-5 text-white shadow-lg shadow-emerald-950/15 border border-emerald-400/20 flex items-center justify-between gap-4">
        <div className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-emerald-400/15 blur-2xl" />
        <div className="relative z-10">
          <p className="text-xs font-medium text-emerald-200/85 mb-1">Available Wallet Balance</p>
          <h2 className="text-2xl font-extrabold tracking-tight tabular-nums">{formatBDT(merchant.balance)}</h2>
          <p className="text-[11px] text-emerald-200/75 mt-1 font-mono">{merchant.merchantId} · Direct USDT P2P Transfer</p>
        </div>
        <div className="relative z-10 w-11 h-11 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-emerald-300 shrink-0">
          <Wallet className="w-5 h-5" />
        </div>
      </div>

      {successInfo ? (
        /* Success Receipt View (Same format as Add Balance) */
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-emerald-200 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-base sm:text-lg">USDT ব্যালেন্স ট্রান্সফার সফল হয়েছে</h3>
                <p className="text-xs text-slate-500 font-mono">Transfer ID: {successInfo.transferId}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSuccessInfo(null)}
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-200/60">
              <span className="text-slate-500">পরিমাণ:</span>
              <span className="font-extrabold text-emerald-600 tabular-nums">
                ${successInfo.amount.toFixed(2)} USDT (৳{(successInfo.amount * 120).toLocaleString('en-BD')} BDT)
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-200/60">
              <span className="text-slate-500">ডলারের রেট:</span>
              <span className="font-bold text-slate-900">$১ = ৳১২০.০০ BDT</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-200/60">
              <span className="text-slate-500">ব্যালেন্স থেকে কর্তন:</span>
              <span className="font-extrabold text-rose-600 tabular-nums">
                -৳{(successInfo.amount * 120).toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-200/60">
              <span className="text-slate-500">পেমেন্ট মাধ্যম:</span>
              <span className="font-bold text-slate-900">USDT (TRC20)</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-200/60">
              <span className="text-slate-500">প্রাপক অ্যাড্রেস:</span>
              <span className="font-mono font-bold text-slate-900 break-all">{successInfo.recipientId}</span>
            </div>
            {successInfo.trxId && (
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-500">TrxID / TxHash:</span>
                <span className="font-mono font-bold text-indigo-700 break-all">{successInfo.trxId}</span>
              </div>
            )}
            <div className="flex justify-between py-1 border-b border-slate-200/60">
              <span className="text-slate-500">চার্জ:</span>
              <span className="font-bold text-slate-800">$০.০০ (ফ্রি)</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">বর্তমান অবস্থা:</span>
              <span className="font-bold text-emerald-600">Success (তাৎক্ষণিক সম্পন্ন)</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => setSuccessInfo(null)}
              className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl text-xs transition cursor-pointer"
            >
              নতুন ব্যালেন্স ট্রান্সফার করুন
            </button>
            <button
              type="button"
              onClick={onSuccessReturn}
              className="px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
            >
              ড্যাশবোর্ডে ফিরুন
            </button>
          </div>
        </div>
      ) : step === 'payment' ? (
        /* Gorgeous USDT Payment Checkout Page (Exact Same as Add Balance USDT Gateway) */
        <div className="bg-gradient-to-br from-slate-950 via-[#06241D] to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-2xl border border-emerald-500/30 space-y-6 relative overflow-hidden">
          <div className="absolute -top-20 -right-20 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex items-center justify-between border-b border-emerald-500/20 pb-4 relative z-10">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 p-1.5">
                <img src={USDT_LOGO_URL} alt="USDT" className="w-full h-full object-contain" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-white text-base sm:text-lg tracking-tight">
                    USDT Secure P2P Gateway
                  </h3>
                  <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-emerald-500/30">
                    SSL SECURED
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-mono mt-0.5">
                  Network: TRC20 · Instant Transfer
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setStep('form')}
              className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold transition cursor-pointer border border-white/10"
            >
              ফিরে যান
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-500/20 border border-rose-500/40 rounded-xl text-xs text-rose-200 flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Amount & Timer Card */}
          <div className="bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 relative z-10">
            <div>
              <p className="text-xs font-medium text-slate-400">ধাপ ১: ট্রান্সফার অ্যামাউন্ট</p>
              <h2 className="text-3xl font-black text-emerald-400 tracking-tight tabular-nums mt-0.5">
                ${Number(amount).toFixed(2)} <span className="text-sm font-bold text-slate-300">USDT</span>
              </h2>
              <p className="text-xs text-emerald-300 font-semibold mt-1">
                ব্যালেন্স থেকে কাটা হবে: ৳{(Number(amount) * 120).toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT (রেট: ১২০ টাকা)
              </p>
            </div>
            <div className="text-right sm:text-right">
              <p className="text-xs font-medium text-slate-400">সময়সীমা</p>
              <p className={`text-sm font-mono font-bold mt-0.5 tabular-nums ${timeLeft < 120 ? 'text-rose-400 animate-pulse' : 'text-amber-400'}`}>
                ⏳ {formatTime(timeLeft)} মিনিট
              </p>
            </div>
          </div>

          {/* White Card with Inner Dark Address Box (Matching Add Balance) */}
          <div className="bg-white rounded-3xl p-5 sm:p-6 text-slate-900 shadow-xl border border-amber-400/40 space-y-4 relative z-10">
            <div className="text-center space-y-1">
              <h4 className="font-black text-slate-900 text-base sm:text-lg">Transfer USDT to Official Address</h4>
              <p className="text-xs text-slate-500 font-mono">Network: TRX · Tron (TRC20)</p>
            </div>

            <div className="rounded-2xl bg-slate-900 text-white p-4 space-y-2">
              <div className="flex justify-between items-center text-xs text-slate-300">
                <span>Official Receiving Address (TRC20):</span>
                <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-bold">Verified Account</span>
              </div>
              <div className="flex items-center justify-between gap-3 bg-white/10 p-3 rounded-xl border border-white/10">
                <p className="font-mono font-extrabold text-xs text-emerald-300 break-all tabular-nums">
                  {OFFICIAL_USDT_ADDRESS}
                </p>
                <button
                  type="button"
                  onClick={handleCopyRecipientId}
                  className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 transition shrink-0 cursor-pointer shadow-md"
                >
                  {copiedId ? <Check className="w-3.5 h-3.5 text-slate-950" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedId ? 'কপি হয়েছে' : 'কপি'}</span>
                </button>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-500">প্রেরক মার্চেন্ট:</span>
                <span className="font-bold text-slate-900">{merchant.name} ({merchant.merchantId})</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-500">রিসিভিং অ্যাড্রেস:</span>
                <span className="font-mono font-bold text-slate-800 break-all">{OFFICIAL_USDT_ADDRESS}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-500">ডলারের রেট:</span>
                <span className="font-bold text-slate-900">$১ = ৳১২০.০০ BDT</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-500">ব্যালেন্স থেকে কর্তন:</span>
                <span className="font-extrabold text-rose-600 tabular-nums">
                  -৳{(Number(amount) * 120).toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT
                </span>
              </div>
              {note && (
                <div className="flex justify-between py-1 border-b border-slate-200/60">
                  <span className="text-slate-500">রেফারেন্স / নোট:</span>
                  <span className="font-medium text-slate-700">{note}</span>
                </div>
              )}
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-500">ট্রান্সফার ফি:</span>
                <span className="font-bold text-emerald-600">$০.০০ (ফ্রি)</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">নেটওয়ার্ক:</span>
                <span className="font-bold text-emerald-600">Tron (TRC20 Instant)</span>
              </div>
            </div>
          </div>

          {/* TrxID / TxHash Input Form (Exact Same as Add Balance) */}
          <form onSubmit={handleFinalConfirmTransfer} className="space-y-4 relative z-10">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-200">
                ট্রানজেকশন হ্যাশ (TxID / Hash) <span className="text-emerald-400">*</span>
              </label>
              <div className="relative">
                <Hash className="w-4 h-4 text-emerald-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={trxId}
                  onChange={(e) => {
                    setTrxId(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="যেমন: 8f9a2c...TxHash"
                  className="w-full bg-white/5 border border-emerald-500/30 focus:border-emerald-400 rounded-2xl pl-10 pr-4 py-3 text-xs sm:text-sm font-bold text-white font-mono uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition"
                />
              </div>
              <p className="text-[11px] text-slate-400">
                USDT সেন্ড করার পর আপনার ট্রানজেকশন হ্যাশ (TxHash) এখানে লিখুন।
              </p>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-600 hover:to-teal-600 text-slate-950 font-black py-4 px-6 rounded-2xl shadow-xl shadow-emerald-500/25 transition flex items-center justify-center gap-2 disabled:opacity-50 text-sm sm:text-base cursor-pointer active:scale-[0.99]"
            >
              <CheckCircle2 className="w-5 h-5 text-slate-950" />
              <span>{loading ? 'প্রসেসিং হচ্ছে...' : 'পেমেন্ট সম্পন্ন করেছি (Confirm & Transfer)'}</span>
            </button>
          </form>
        </div>
      ) : (
        /* Form View (Step 1) - ONLY USDT, Matching Add Balance Format Exactly */
        <div className="bg-white rounded-3xl p-5 sm:p-7 shadow-sm border border-slate-200/80 space-y-5">
          <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <ArrowLeftRight className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-base sm:text-lg">
                  ব্যালেন্স ট্রান্সফার (Balance Transfer)
                </h3>
                <p className="text-xs text-slate-500">
                  নিচের অফিসিয়াল USDT অ্যাড্রেসে টাকা পাঠিয়ে ট্রান্সফার নিশ্চিত করুন
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSuccessReturn}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>বাতিল</span>
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleProceedToPayment} className="space-y-5">
            {/* Step 1: Transfer Channel - ONLY USDT */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-2.5">
                ১. ট্রান্সফার মেথড (USDT TRC20)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3.5 rounded-2xl border bg-emerald-50/80 border-[#26A17B] ring-2 ring-[#26A17B]/25 flex items-center gap-3 shadow-xs">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center overflow-hidden shrink-0">
                    <img src={USDT_LOGO_URL} alt="USDT" className="w-9 h-9 object-contain" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-slate-900 block">USDT (ইউএসডিডি)</span>
                    <span className="text-[11px] text-emerald-700 font-mono">Tron Network · TRC20 Instant Transfer</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Step 2: Official Receiving USDT Address Display Box */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-slate-500">
                  অফিসিয়াল রিসিভিং USDT (TRC20) অ্যাড্রেস
                </p>
                <p className="font-mono font-extrabold text-slate-900 mt-0.5 text-xs sm:text-sm tracking-wider tabular-nums break-all">
                  {OFFICIAL_USDT_ADDRESS}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyRecipientId}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition shrink-0 cursor-pointer"
              >
                {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId ? 'কপি হয়েছে' : 'অ্যাড্রেস কপি'}</span>
              </button>
            </div>

            {/* Step 3: Amount in USD starting from 5 */}
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-bold text-slate-800">২. ইউএসডিডি (USDT) পরিমাণ</label>
                <span className="text-[11px] font-medium text-slate-400">$৫ – $১০০,০০০ (সর্বনিম্ন ৫ ডলার)</span>
              </div>
              <div className="relative">
                <span className="absolute left-4 top-3 text-lg font-black text-slate-400">$</span>
                <input
                  type="number"
                  min="5"
                  max="100000"
                  step="any"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="5"
                  className="w-full border-2 border-slate-200 focus:border-emerald-600 rounded-2xl pl-10 pr-4 py-3 text-base font-extrabold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-100 transition"
                />
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 mt-2.5">
                {quickAmounts.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setAmount(String(val));
                      setErrorMsg('');
                    }}
                    className={`py-2 rounded-xl border text-center font-bold text-[11px] transition cursor-pointer tabular-nums ${
                      parseFloat(amount) === val
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    ${val}
                  </button>
                ))}
              </div>

              <div className="mt-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-700">ব্যালেন্স থেকে কাটা হবে:</span>
                  <span className="font-extrabold text-rose-600 tabular-nums">
                    ৳{(parseFloat(amount || '0') * 120).toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100/80 px-2.5 py-0.5 rounded-md">
                  রেট: $১ = ৳১২০ BDT
                </span>
              </div>
            </div>

            {/* Step 3: Transaction ID (TrxID / TxHash) */}
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-bold text-slate-800">
                  ৩. ট্রানজেকশন আইডি (TrxID / TxHash)
                </label>
                <span className="text-[11px] text-emerald-600 font-semibold">* আবশ্যক</span>
              </div>
              <div className="relative">
                <Hash className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  value={trxId}
                  onChange={(e) => {
                    setTrxId(e.target.value);
                    setErrorMsg('');
                  }}
                  placeholder="যেমন: 8f9a2c...TxHash বা BI79KLM42P"
                  className="w-full border-2 border-slate-200 focus:border-emerald-600 rounded-2xl pl-10 pr-4 py-3 text-xs sm:text-sm font-bold uppercase text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-100 transition"
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                USDT পাঠানোর পর আপনার ট্রানজেকশন হ্যাশ (TxID) এখানে লিখুন।
              </p>
            </div>

            <button
              type="submit"
              className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold py-3.5 px-6 rounded-2xl shadow-md shadow-emerald-600/20 transition flex items-center justify-center gap-2 text-xs sm:text-sm cursor-pointer active:scale-[0.99]"
            >
              <span>ব্যালেন্স ট্রান্সফার রিকোয়েস্ট সাবমিট করুন</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Recent Balance Transfers History */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-200/80">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-600" />
            <h3 className="font-bold text-slate-900 text-sm">সাম্প্রতিক USDT ব্যালেন্স ট্রান্সফার</h3>
          </div>
          <span className="text-xs text-slate-500 font-semibold">{myTransfers.length}টি</span>
        </div>

        {myTransfers.length === 0 ? (
          <p className="text-center py-8 text-xs text-slate-400">এখনও কোনো ব্যালেন্স ট্রান্সফার করা হয়নি।</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {myTransfers.slice(0, 15).map((item) => {
              const isSent = item.fromMerchantId.trim().toLowerCase() === currentIdLower;
              return (
                <div key={item.transferId} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      isSent ? 'bg-amber-50 text-amber-600' : 'bg-emerald-50 text-emerald-600'
                    }`}>
                      {isSent ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownLeft className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">
                        {isSent ? `Sent to ${item.toMerchantName}` : `From ${item.fromMerchantName}`}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono truncate">
                        {item.transferId} · {new Date(item.createdAt).toLocaleString()}
                        {item.note ? ` · ${item.note}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className={`font-extrabold tabular-nums ${isSent ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {isSent ? '-' : '+'}${Number(item.amount).toFixed(2)} USDT
                    </p>
                    <p className="text-[10px] text-slate-500 font-mono">
                      (৳{(item.bdtAmount || Number(item.amount) * 120).toLocaleString('en-BD')} BDT)
                    </p>
                    <span className="text-[10px] font-semibold text-emerald-700">{item.status}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
