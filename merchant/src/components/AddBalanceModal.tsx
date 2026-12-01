import React, { useState, useEffect, useMemo } from 'react';
import {
  PlusCircle,
  Wallet,
  Copy,
  Check,
  AlertCircle,
  CheckCircle2,
  Clock,
  XCircle,
  Phone,
  Hash,
  X,
  Send,
  ArrowRight
} from 'lucide-react';
import { AddBalanceRequest, MerchantProfile, PaymentMethod } from '../types';
import { USDT_LOGO_URL, BKASH_LOGO_URL, NAGAD_LOGO_URL, ROCKET_LOGO_URL } from '../constants/logos';
import { getSystemAddBalanceNumbers, DepositWalletNumber } from '../utils/wallet';
import { database } from '../firebase';
import { ref, set, onValue } from 'firebase/database';

interface AddBalanceModalProps {
  merchant: MerchantProfile;
  onSuccessReturn: () => void;
}

const STORAGE_KEY_ADD_BALANCE = 'chaopaopay_add_balance_requests';

export const AddBalanceModal: React.FC<AddBalanceModalProps> = ({
  merchant,
  onSuccessReturn,
}) => {
  const [method, setMethod] = useState<PaymentMethod | 'USDT'>('USDT');
  const [amount, setAmount] = useState('1000');
  const [senderPhone, setSenderPhone] = useState('');
  const [trxId, setTrxId] = useState('');
  const [copiedNum, setCopiedNum] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedReq, setSubmittedReq] = useState<AddBalanceRequest | null>(null);
  const [step, setStep] = useState<'form' | 'payment'>('form');
  const [timeLeft, setTimeLeft] = useState(14 * 60 + 59);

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

  const [requests, setRequests] = useState<AddBalanceRequest[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ADD_BALANCE);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [adminNumbers, setAdminNumbers] = useState<DepositWalletNumber[]>(() => {
    return getSystemAddBalanceNumbers();
  });

  useEffect(() => {
    const refresh = () => setAdminNumbers(getSystemAddBalanceNumbers());
    window.addEventListener('systemAddBalanceNumbersUpdated', refresh);
    window.addEventListener('storage', refresh);

    if (database) {
      const sysNumRef = ref(database, 'system_add_balance_numbers');
      const unsubNum = onValue(sysNumRef, (snap) => {
        if (snap.exists()) {
          const val = snap.val();
          const list = Array.isArray(val) ? val : Object.values(val);
          if (list.length > 0) {
            setAdminNumbers(list as DepositWalletNumber[]);
          }
        }
      });

      const reqRef = ref(database, 'add_balance_requests');
      const unsubReq = onValue(reqRef, (snap) => {
        if (snap.exists()) {
          const raw = snap.val();
          const list = (Array.isArray(raw) ? raw : Object.values(raw)) as AddBalanceRequest[];
          const sorted = list
            .filter((r) => r && r.requestId)
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          setRequests(sorted);
          try {
            localStorage.setItem(STORAGE_KEY_ADD_BALANCE, JSON.stringify(sorted));
          } catch {}
        }
      });

      return () => {
        unsubNum();
        unsubReq();
        window.removeEventListener('systemAddBalanceNumbersUpdated', refresh);
        window.removeEventListener('storage', refresh);
      };
    }

    return () => {
      window.removeEventListener('systemAddBalanceNumbersUpdated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const receiverWallet = useMemo(() => {
    const active = adminNumbers.filter(
      (n) => n && n.method && n.method.toLowerCase() === method.toLowerCase() && n.isActive !== false && n.number
    );
    if (active.length > 0) return active[0];
    return {
      number: method === 'USDT' ? 'TMBXHoZLCUjQzeFvcQTWpbRU46VHDMqWsm' : '01926516246',
      label: method === 'USDT' ? ('TRC20' as const) : ('Personal' as const),
    };
  }, [adminNumbers, method]);

  const currentIdLower = (merchant.merchantId || '').trim().toLowerCase();
  const myRequests = useMemo(() => {
    return requests.filter(
      (r) => (r.merchantId || '').trim().toLowerCase() === currentIdLower
    );
  }, [requests, currentIdLower]);

  const formatBDT = (val: number) =>
    `৳${val.toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT`;

  const handleCopyNumber = () => {
    try {
      navigator.clipboard.writeText(receiverWallet.number);
      setCopiedNum(true);
      setTimeout(() => setCopiedNum(false), 2000);
    } catch {}
  };

  const handleProceedToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const numAmount = parseFloat(amount) || 0;
    const minAmount = method === 'USDT' ? 5 : 100;
    if (numAmount < minAmount || numAmount > 100000) {
      setErrorMsg(method === 'USDT' ? 'ইউএসডিটি পরিমাণ সর্বনিম্ন ৫ এবং সর্বোচ্চ ১০০,০০০ হতে হবে।' : 'টাকার পরিমাণ সর্বনিম্ন ৳১০০ এবং সর্বোচ্চ ৳১,০০,০০০ হতে হবে।');
      return;
    }

    setStep('payment');
  };

  const handleSubmitFinal = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    let cleanPhone = senderPhone.trim();
    let cleanTrx = trxId.trim().toUpperCase();

    if (method !== 'USDT') {
      if (!/^01\d{9}$/.test(cleanPhone)) {
        setErrorMsg('সঠিক ১১ ডিজিটের প্রেরক মোবাইল নম্বর লিখুন (যেমন: 017XXXXXXXX)।');
        return;
      }
      if (cleanTrx.length < 6) {
        setErrorMsg('সঠিক ট্রানজেকশন আইডি (TrxID) লিখুন।');
        return;
      }
    } else {
      cleanPhone = 'USDT TRC20';
      if (cleanTrx.length < 6) {
        setErrorMsg('সঠিক ট্রানজেকশন হ্যাশ (TxID / Hash) লিখুন।');
        return;
      }
    }

    setLoading(true);
    try {
      const requestId =
        'ADD' +
        new Date().toISOString().replace(/[-:T.]/g, '').slice(0, 14) +
        Math.random().toString(36).substring(2, 6).toUpperCase();

      const rawAmt = parseFloat(amount) || 0;
      const isUsdt = method === 'USDT';
      const bdtAmt = isUsdt ? Math.round(rawAmt * 120 * 100) / 100 : rawAmt;

      const newReq: AddBalanceRequest = {
        id: requestId,
        requestId,
        merchantId: merchant.merchantId,
        merchantName: merchant.name || merchant.merchantId,
        method,
        amount: rawAmt,
        bdtAmount: bdtAmt,
        rate: isUsdt ? 120 : 1,
        receiverNumber: receiverWallet.number,
        senderPhone: cleanPhone,
        trxId: cleanTrx,
        status: 'Pending',
        createdAt: new Date().toISOString(),
      };

      const nextList = [newReq, ...requests];
      setRequests(nextList);
      try {
        localStorage.setItem(STORAGE_KEY_ADD_BALANCE, JSON.stringify(nextList));
      } catch {}

      if (database) {
        await set(ref(database, `add_balance_requests/${requestId}`), newReq).catch(() => {});
      }

      setSubmittedReq(newReq);
      setStep('form');
      setSenderPhone('');
      setTrxId('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5 pb-16">
      {/* Top Wallet Balance Card */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#062E26] via-[#0B463A] to-[#0E6251] p-5 text-white shadow-lg shadow-emerald-950/15 border border-emerald-400/20 flex items-center justify-between gap-4">
        <div className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-emerald-400/15 blur-2xl" />
        <div className="relative z-10">
          <p className="text-xs font-medium text-emerald-200/85 mb-1">Available Wallet Balance</p>
          <h2 className="text-2xl font-extrabold tracking-tight tabular-nums">
            {formatBDT(merchant.balance)}
          </h2>
          <p className="text-[11px] text-emerald-200/75 mt-1 font-mono">
            {merchant.merchantId} · Direct Wallet Top-Up
          </p>
        </div>
        <div className="relative z-10 w-11 h-11 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-emerald-300 shrink-0">
          <Wallet className="w-5 h-5" />
        </div>
      </div>

      {submittedReq ? (
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-emerald-200 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-base sm:text-lg">
                  Add Balance রিকোয়েস্ট জমা হয়েছে
                </h3>
                <p className="text-xs text-slate-500 font-mono">Request ID: {submittedReq.requestId}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSubmittedReq(null)}
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-200/60">
              <span className="text-slate-500">পরিমাণ:</span>
              <span className="font-extrabold text-slate-900 tabular-nums">
                {submittedReq.method === 'USDT'
                  ? `$${submittedReq.amount} USDT (৳${(submittedReq.bdtAmount || submittedReq.amount * 120).toLocaleString('en-BD')} BDT)`
                  : formatBDT(submittedReq.amount)}
              </span>
            </div>
            {submittedReq.method === 'USDT' && (
              <div className="flex justify-between py-1 border-b border-slate-200/60">
                <span className="text-slate-500">ডলারের রেট:</span>
                <span className="font-bold text-emerald-700">$১ = ৳১২০.০০ BDT (সরাসরি মূল ব্যালেন্সে যোগ হবে)</span>
              </div>
            )}
            <div className="flex justify-between py-1 border-b border-slate-200/60">
              <span className="text-slate-500">পেমেন্ট মাধ্যম:</span>
              <span className="font-bold text-slate-800">{submittedReq.method}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-200/60">
              <span className="text-slate-500">TrxID / TxHash:</span>
              <span className="font-mono font-bold text-indigo-700">{submittedReq.trxId}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-500">বর্তমান অবস্থা:</span>
              <span className="font-bold text-amber-600">Pending (অ্যাপ্রুভ হলে সরাসরি মূল ব্যালেন্সে যোগ হবে)</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => setSubmittedReq(null)}
              className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl text-xs transition cursor-pointer"
            >
              নতুন Add Balance করুন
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
        method === 'USDT' ? (
          /* Stunner Binance USDT Deposit Card & Crypto Gateway */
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
                      Deposit USDT to Binance
                    </h3>
                    <span className="bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-emerald-500/30">
                      TRX TRC20
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">
                    Secure Crypto Gateway · Instant Deposit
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

            {/* Amount & Invoice Card */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4 relative z-10">
              <div>
                <p className="text-xs font-medium text-slate-400">ধাপ ১: পেমেন্ট অ্যামাউন্ট</p>
                <h2 className="text-3xl font-black text-emerald-400 tracking-tight tabular-nums mt-0.5">
                  ${Number(amount).toFixed(2)} <span className="text-sm font-bold text-slate-300">USDT</span>
                </h2>
                <p className="text-xs text-emerald-300 font-semibold mt-1">
                  মূল ব্যালেন্সে যোগ হবে: ৳{(Number(amount) * 120).toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT (রেট: ১২০ টাকা)
                </p>
              </div>
              <div className="text-right sm:text-right">
                <p className="text-xs font-medium text-slate-400">সময়সীমা</p>
                <p className={`text-sm font-mono font-bold mt-0.5 tabular-nums ${timeLeft < 120 ? 'text-rose-400 animate-pulse' : 'text-amber-400'}`}>
                  ⏳ {formatTime(timeLeft)} মিনিট
                </p>
              </div>
            </div>

            {/* Binance USDT Deposit Card */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 text-slate-900 shadow-xl border border-amber-400/40 space-y-4 relative z-10">
              <div className="text-center space-y-1">
                <h4 className="font-black text-slate-900 text-base sm:text-lg">Deposit USDT to Binance</h4>
                <p className="text-xs text-slate-500 font-mono">Network: TRX · Tron (TRC20)</p>
              </div>

              <div className="rounded-2xl bg-slate-900 text-white p-4 space-y-2">
                <div className="flex justify-between items-center text-xs text-slate-300">
                  <span>Address (TRC20):</span>
                  <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-bold">Binance Verified</span>
                </div>
                <div className="flex items-center justify-between gap-3 bg-white/10 p-3 rounded-xl border border-white/10">
                  <p className="font-mono font-extrabold text-xs text-emerald-300 break-all tabular-nums">
                    {receiverWallet.number}
                  </p>
                  <button
                    type="button"
                    onClick={handleCopyNumber}
                    className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 transition shrink-0 cursor-pointer shadow-md"
                  >
                    {copiedNum ? <Check className="w-3.5 h-3.5 text-slate-950" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedNum ? 'কপি হয়েছে' : 'কপি'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* TrxID / TxHash Input Form */}
            <form onSubmit={handleSubmitFinal} className="space-y-4 relative z-10">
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
                <span>{loading ? 'প্রসেসিং হচ্ছে...' : 'পেমেন্ট সম্পন্ন করেছি (Confirm & Submit)'}</span>
              </button>
            </form>
          </div>
        ) : (
          /* Payment Page for bKash, Nagad, Rocket */
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-emerald-200 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <Wallet className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base sm:text-lg">
                    পেমেন্ট পেজ (Payment Checkout)
                  </h3>
                  <p className="text-xs text-slate-500">
                    নিচের অফিসিয়াল নম্বরে টাকা পাঠিয়ে পেমেন্ট কনফার্ম করুন
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStep('form')}
                className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold transition cursor-pointer"
              >
                ফিরে যান
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2 font-medium">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-emerald-800">
                  পেমেন্ট মাধ্যম: <span className="font-bold">{method}</span>
                </p>
                <p className="text-xs font-semibold text-emerald-800 mt-0.5">
                  পরিমাণ: <span className="font-extrabold">{`৳${Number(amount).toLocaleString()} BDT`}</span>
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-[10px] font-medium text-slate-500">সময়সীমা</p>
                  <p className={`text-xs font-mono font-bold tabular-nums ${timeLeft < 120 ? 'text-rose-600 animate-pulse' : 'text-amber-600'}`}>
                    ⏳ {formatTime(timeLeft)}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-xs overflow-hidden p-1">
                  {method === 'bKash' ? (
                    <img src={BKASH_LOGO_URL} alt="bKash" className="w-full h-full object-contain" />
                  ) : method === 'Nagad' ? (
                    <img src={NAGAD_LOGO_URL} alt="Nagad" className="w-full h-full object-contain" />
                  ) : (
                    <img src={ROCKET_LOGO_URL} alt="Rocket" className="w-full h-full object-contain" />
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900 text-white p-5 space-y-3 shadow-md">
              <div className="flex justify-between items-center">
                <span className="text-xs text-slate-300 font-medium">
                  {`অফিসিয়াল ${method} (${receiverWallet.label || 'Personal'}) নম্বর`}
                </span>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2.5 py-0.5 rounded-full font-bold">সুপার এডমিন ভেরিফাইড</span>
              </div>
              <div className="flex items-center justify-between gap-3 bg-white/10 p-3.5 rounded-xl border border-white/10">
                <p className="font-mono font-extrabold tracking-wider text-xl text-white tabular-nums">
                  {receiverWallet.number}
                </p>
                <button
                  type="button"
                  onClick={handleCopyNumber}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition shrink-0 cursor-pointer"
                >
                  {copiedNum ? <Check className="w-3.5 h-3.5 text-white" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedNum ? 'কপি হয়েছে' : 'নম্বর কপি করুন'}</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-300">
                আপনার {method} অ্যাপ থেকে উপরোক্ত নম্বরে Send Money / Cash In করুন।
              </p>
            </div>

            <form onSubmit={handleSubmitFinal} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    যে নম্বর থেকে পাঠিয়েছেন
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      value={senderPhone}
                      onChange={(e) => {
                        setSenderPhone(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="017XXXXXXXX"
                      className="w-full border border-slate-200 focus:border-emerald-600 rounded-xl pl-10 pr-3 py-2.5 text-xs sm:text-sm font-bold text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-100 transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    ট্রানজেকশন আইডি (TrxID)
                  </label>
                  <div className="relative">
                    <Hash className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      value={trxId}
                      onChange={(e) => {
                        setTrxId(e.target.value);
                        setErrorMsg('');
                      }}
                      placeholder="যেমন: BI79KLM42P"
                      className="w-full border border-slate-200 focus:border-emerald-600 rounded-xl pl-10 pr-3 py-2.5 text-xs sm:text-sm font-bold uppercase text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-emerald-100 transition"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="px-5 py-3.5 rounded-2xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer"
                >
                  বাতিল / এডিট
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold py-3.5 px-6 rounded-2xl shadow-md shadow-emerald-600/20 transition flex items-center justify-center gap-2 disabled:opacity-50 text-xs sm:text-sm cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{loading ? 'প্রসেসিং হচ্ছে...' : 'পেমেন্ট কনফার্ম করুন ও রিকোয়েস্ট পাঠান'}</span>
                </button>
              </div>
            </form>
          </div>
        )
      ) : (
        /* Form View (Step 1) */
        <div className="bg-white rounded-3xl p-5 sm:p-7 shadow-sm border border-slate-200/80 space-y-5">
          <div className="border-b border-slate-100 pb-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <PlusCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-base sm:text-lg">
                  ওয়ালেট ব্যালেন্স এড করুন (Add Balance)
                </h3>
                <p className="text-xs text-slate-500">
                  সুপার এডমিন কর্তৃক নির্ধারিত অফিসিয়াল মাধ্যমে ব্যালেন্স টপ-আপ করুন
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
            {/* Step 1: Payment Method - USDT TRC20 */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-2.5">
                ১. পেমেন্ট মেথড (USDT TRC20)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3.5 rounded-2xl border bg-emerald-50/80 border-[#26A17B] ring-2 ring-[#26A17B]/25 flex items-center gap-3 shadow-xs">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center overflow-hidden shrink-0">
                    <img src={USDT_LOGO_URL} alt="USDT" className="w-9 h-9 object-contain" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-slate-900 block">USDT (ইউএসডিডি)</span>
                    <span className="text-[11px] text-emerald-700 font-mono">Tron Network · TRC20 Instant Deposit</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Official Receiving USDT Address Box */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-slate-500">
                  অফিসিয়াল রিসিভিং USDT (TRC20) অ্যাড্রেস
                </p>
                <p className="font-mono font-extrabold text-slate-900 mt-0.5 text-xs sm:text-sm tracking-wider tabular-nums break-all">
                  {receiverWallet.number}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyNumber}
                className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition shrink-0 cursor-pointer"
              >
                {copiedNum ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedNum ? 'কপি হয়েছে' : 'অ্যাড্রেস কপি'}</span>
              </button>
            </div>

            {/* Step 2: Amount in USD starting from 5 */}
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
                {[5, 10, 25, 50, 100, 500].map((val) => (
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
                  <span className="font-bold text-slate-700">মূল ব্যালেন্সে যোগ হবে:</span>
                  <span className="font-extrabold text-emerald-700 tabular-nums">
                    ৳{(parseFloat(amount || '0') * 120).toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100/80 px-2.5 py-0.5 rounded-md">
                  রেট: $১ = ৳১২০ BDT
                </span>
              </div>
            </div>

            <button
              type="submit"
              className="w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-extrabold py-3.5 px-6 rounded-2xl shadow-md shadow-emerald-600/20 transition flex items-center justify-center gap-2 text-xs sm:text-sm cursor-pointer active:scale-[0.99]"
            >
              <span>Add Balance রিকোয়েস্ট সাবমিট করুন</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Recent Add Balance Requests History */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-200/80">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-emerald-600" />
            <h3 className="font-bold text-slate-900 text-sm">সাম্প্রতিক Add Balance রিকোয়েস্ট</h3>
          </div>
          <span className="text-xs text-slate-500 font-semibold">{myRequests.length}টি</span>
        </div>

        {myRequests.length === 0 ? (
          <p className="text-center py-8 text-xs text-slate-400">এখনও কোনো Add Balance রিকোয়েস্ট করা হয়নি।</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {myRequests.slice(0, 15).map((req) => (
              <div key={req.requestId} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-slate-900 font-mono truncate">
                    {req.requestId} · {req.method} · TrxID: {req.trxId}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    Sender: {req.senderPhone} · {new Date(req.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-extrabold text-slate-900 tabular-nums">
                    {req.method === 'USDT' ? `$${req.amount} USDT` : formatBDT(req.amount)}
                  </p>
                  {req.method === 'USDT' && (
                    <p className="text-[10px] text-emerald-700 font-mono font-bold">
                      +৳{(req.bdtAmount || Number(req.amount) * 120).toLocaleString('en-BD')} BDT
                    </p>
                  )}
                  <span className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                    req.status === 'Approved'
                      ? 'text-emerald-700'
                      : req.status === 'Pending'
                        ? 'text-amber-600'
                        : 'text-rose-600'
                  }`}>
                    {req.status === 'Approved' && <CheckCircle2 className="w-3 h-3" />}
                    {req.status === 'Pending' && <Clock className="w-3 h-3" />}
                    {req.status === 'Rejected' && <XCircle className="w-3 h-3" />}
                    <span>{req.status}</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
