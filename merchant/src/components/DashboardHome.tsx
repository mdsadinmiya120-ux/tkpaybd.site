import React from 'react';
import {
  CreditCard,
  ArrowDownLeft,
  ArrowUpRight,
  Plug,
  BookOpen,
  ShieldCheck,
  Settings as SettingsIcon,
  ChevronRight,
  Clock,
  CheckCircle2,
  XCircle,
  Banknote,
  Percent,
  Wallet
} from 'lucide-react';
import { MerchantProfile, Transaction } from '../types';

interface DashboardHomeProps {
  merchant: MerchantProfile;
  transactions: Transaction[];
  setActiveTab: (tab: string) => void;
  onSelectTransaction: (tx: Transaction) => void;
  isSuperAdmin?: boolean;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  merchant,
  transactions,
  setActiveTab,
  onSelectTransaction,
  isSuperAdmin = false,
}) => {
  const formatBDT = (amount: number) => {
    return `৳${amount.toLocaleString('en-BD', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT`;
  };

  const isCommissionActive =
    merchant.isCommissionActive === false ||
    merchant.commissionStatus === 'Inactive' ||
    merchant.commissionStatus === 'Deactive'
      ? false
      : true;

  const currentMerchantLower = (merchant.merchantId || '').trim().toLowerCase();
  const merchantTransactions = transactions.filter(
    (t) => (t.merchantId || '').trim().toLowerCase() === currentMerchantLower
  );

  const payinTransactions = merchantTransactions.filter((t) => t.type === 'Payin' && t.status === 'Success');
  const payoutTransactions = merchantTransactions.filter((t) => t.type === 'Payout' && t.status === 'Success');

  const showTotals = !(merchant.isPartnerAgent && merchant.partnershipStatus !== 'Approved');

  const totalMerchantDeposits = showTotals
    ? payinTransactions.reduce((sum, t) => sum + t.amount, 0)
    : 0;

  const totalMerchantWithdrawals = showTotals
    ? payoutTransactions.reduce((sum, t) => sum + t.amount, 0)
    : 0;

  const todayPayins = payinTransactions
    .filter((t) => new Date(t.createdAt).toDateString() === new Date().toDateString())
    .reduce((sum, t) => sum + t.amount, 0);

  const todayPayouts = payoutTransactions
    .filter((t) => new Date(t.createdAt).toDateString() === new Date().toDateString())
    .reduce((sum, t) => sum + t.amount, 0);

  const recentTransactions = merchantTransactions.slice(0, 5);

  return (
    <div className="space-y-4 sm:space-y-5 pb-6">
      {/* Top Financial Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
        {/* 1. AVAILABLE BALANCE — Midnight Vault Focal Card */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1739] via-[#112457] to-[#1A3578] p-4 sm:p-5 text-white shadow-lg shadow-slate-900/15 border border-indigo-400/20 flex flex-col justify-between min-h-[148px]">
          <div className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-sky-400/15 blur-2xl" />
          <div className="pointer-events-none absolute bottom-3 right-4 opacity-10">
            <Wallet className="w-16 h-16 text-sky-200" />
          </div>

          <div className="relative z-10">
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 backdrop-blur-sm flex items-center justify-center text-sky-300 shadow-inner">
                <CreditCard className="w-4.5 h-4.5" />
              </div>
              <span className="text-[11px] font-semibold tracking-wide text-sky-200/80">
                Merchant Wallet
              </span>
            </div>

            <p className="text-xs font-medium text-sky-200/85 mb-1">
              Available Balance
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white tabular-nums">
              {formatBDT(merchant.balance)}
            </h2>
          </div>

          <div className="relative z-10 mt-4 pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-sky-200/80">
            <span className="font-mono truncate">{merchant.merchantId}</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-emerald-300 whitespace-nowrap shrink-0">
              Instant Settlement
            </span>
          </div>
        </div>

        {/* 2. TOTAL DEPOSITS — Luminous Emerald Card */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-white via-emerald-50/45 to-teal-50/75 p-4 sm:p-5 border border-emerald-200/80 shadow-sm hover:border-emerald-300 hover:shadow-md hover:shadow-emerald-900/5 transition duration-200 flex flex-col justify-between min-h-[148px]">
          <div className="pointer-events-none absolute -top-8 -right-8 h-24 w-24 rounded-full bg-emerald-400/10 blur-xl" />

          <div className="relative z-10">
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm shadow-emerald-600/25">
                <ArrowDownLeft className="w-4.5 h-4.5 stroke-[2.25]" />
              </div>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => setActiveTab('deposit')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1 transition shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Deposit</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <p className="text-xs font-semibold text-emerald-900/70 mb-1">
              Total Deposits
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight tabular-nums mb-1.5">
              {formatBDT(totalMerchantDeposits)}
            </h2>

            <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
              <span className="font-semibold text-emerald-700">{payinTransactions.length} TXs</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>
                Today: <strong className="font-semibold text-slate-800">{formatBDT(todayPayins)}</strong>
              </span>
            </div>
          </div>

          <div className="relative z-10 mt-3.5 pt-2.5 border-t border-emerald-200/60 flex items-center justify-between gap-2">
            <p className={`text-[11px] font-semibold flex items-center gap-1 truncate ${
              isCommissionActive ? 'text-emerald-800' : 'text-slate-400'
            }`}>
              <Percent className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {isCommissionActive
                  ? `Payin: ${Number(merchant.commissionPayin ?? 0).toFixed(2)}% ${merchant.feeType || 'Commission'}`
                  : 'Payin Fee: 0.00% (Deactive)'}
              </span>
            </p>
            <span className={`inline-flex items-center gap-1 text-[11px] font-bold whitespace-nowrap shrink-0 ${
              isCommissionActive ? 'text-emerald-700' : 'text-rose-600'
            }`}>
              {isCommissionActive ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
              <span>{isCommissionActive ? 'Active' : 'Deactive'}</span>
            </span>
          </div>
        </div>

        {/* 3. TOTAL WITHDRAWALS — Warm Amber Gold Card */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-white via-amber-50/45 to-orange-50/75 p-4 sm:p-5 border border-amber-200/80 shadow-sm hover:border-amber-300 hover:shadow-md hover:shadow-amber-900/5 transition duration-200 flex flex-col justify-between min-h-[148px] sm:col-span-2 lg:col-span-1">
          <div className="pointer-events-none absolute -top-8 -right-8 h-24 w-24 rounded-full bg-amber-400/10 blur-xl" />

          <div className="relative z-10">
            <div className="flex items-center justify-between mb-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-sm shadow-amber-600/25">
                <Banknote className="w-4.5 h-4.5" />
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('payout')}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center gap-1 transition shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Withdraw</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <p className="text-xs font-semibold text-amber-900/70 mb-1">
              Total Withdrawals
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight tabular-nums mb-1.5">
              {formatBDT(totalMerchantWithdrawals)}
            </h2>

            <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
              <span className="font-semibold text-amber-700">{payoutTransactions.length} TXs</span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>
                Today: <strong className="font-semibold text-slate-800">{formatBDT(todayPayouts)}</strong>
              </span>
            </div>
          </div>

          <div className="relative z-10 mt-3.5 pt-2.5 border-t border-amber-200/60 flex items-center justify-between gap-2">
            <p className={`text-[11px] font-semibold flex items-center gap-1 truncate ${
              isCommissionActive ? 'text-amber-900/80' : 'text-slate-400'
            }`}>
              <Percent className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {isCommissionActive
                  ? `Payout: ${Number(merchant.commissionPayout ?? 0).toFixed(2)}% ${merchant.feeType || 'Commission'}`
                  : 'Payout Fee: 0.00% (Deactive)'}
              </span>
            </p>
            <span className={`inline-flex items-center gap-1 text-[11px] font-bold whitespace-nowrap shrink-0 ${
              isCommissionActive ? 'text-emerald-700' : 'text-rose-600'
            }`}>
              {isCommissionActive ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
              <span>{isCommissionActive ? 'Active' : 'Deactive'}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Lower Workspace Grid: Recent Transactions & Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* RECENT TRANSACTIONS LEDGER */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200/80 lg:col-span-2 flex flex-col">
          <div className="flex items-center justify-between pb-3.5 mb-1 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                Recent Transactions
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('transactions')}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 px-3 py-1.5 rounded-lg transition border border-indigo-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              View All
            </button>
          </div>

          <div className="overflow-x-auto -mx-4 sm:mx-0 flex-1">
            <div className="inline-block min-w-full align-middle px-4 sm:px-0">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-400 tracking-wide">
                    <th className="py-3 px-2">Transaction ID</th>
                    <th className="py-3 px-2">Type</th>
                    <th className="py-3 px-2">Amount</th>
                    <th className="py-3 px-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {recentTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-center py-10 text-slate-400">
                        No recent transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    recentTransactions.map((tx) => {
                      const isPayin = tx.type === 'Payin';
                      return (
                        <tr
                          key={tx.id}
                          onClick={() => onSelectTransaction(tx)}
                          className="hover:bg-slate-50/90 cursor-pointer transition-colors"
                        >
                          <td className="py-3 px-2 font-mono font-semibold text-slate-800 whitespace-nowrap">
                            {tx.transactionId}
                          </td>
                          <td className="py-3 px-2">
                            <span className={`inline-flex items-center gap-1 font-semibold text-xs ${
                              isPayin ? 'text-emerald-700' : 'text-sky-700'
                            }`}>
                              {isPayin ? (
                                <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <ArrowUpRight className="w-3.5 h-3.5 text-sky-600" />
                              )}
                              <span>{tx.type}</span>
                            </span>
                          </td>
                          <td className="py-3 px-2 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatBDT(tx.amount)}
                          </td>
                          <td className="py-3 px-2 text-right whitespace-nowrap">
                            <span className={`inline-flex items-center gap-1 text-xs font-semibold ${
                              tx.status === 'Success'
                                ? 'text-emerald-700'
                                : tx.status === 'Pending'
                                  ? 'text-amber-600'
                                  : 'text-rose-600'
                            }`}>
                              {tx.status === 'Success' && <CheckCircle2 className="w-3.5 h-3.5" />}
                              {tx.status === 'Pending' && <Clock className="w-3.5 h-3.5" />}
                              {tx.status === 'Failed' && <XCircle className="w-3.5 h-3.5" />}
                              <span>{tx.status}</span>
                            </span>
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

        {/* QUICK ACTIONS BENTO GRID */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200/80 flex flex-col">
          <div className="pb-3.5 mb-3.5 border-b border-slate-100">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">Quick Actions</h3>
            <p className="text-xs text-slate-500 mt-0.5">Developer tools &amp; account controls</p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-1 gap-2.5 flex-1">
            {/* API Keys */}
            <button
              type="button"
              onClick={() => setActiveTab('apikeys')}
              className="p-3 rounded-xl border border-emerald-200/70 bg-gradient-to-r from-emerald-50/50 to-white hover:from-emerald-50 hover:to-teal-50/60 hover:border-emerald-300 transition text-left group flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white shadow-xs shadow-emerald-600/20 flex items-center justify-center shrink-0">
                  <Plug className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-xs text-slate-900">API Keys</h4>
                  <p className="text-[11px] text-slate-500 truncate">Credentials</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-emerald-600/60 group-hover:translate-x-0.5 transition-transform shrink-0 hidden sm:block" />
            </button>

            {/* API Docs */}
            <button
              type="button"
              onClick={() => setActiveTab('documentation')}
              className="p-3 rounded-xl border border-sky-200/70 bg-gradient-to-r from-sky-50/50 to-white hover:from-sky-50 hover:to-indigo-50/50 hover:border-sky-300 transition text-left group flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-sky-600 text-white shadow-xs shadow-sky-600/20 flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-xs text-slate-900">API Docs</h4>
                  <p className="text-[11px] text-slate-500 truncate">Integration Guide</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-sky-600/60 group-hover:translate-x-0.5 transition-transform shrink-0 hidden sm:block" />
            </button>

            {/* Security */}
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="p-3 rounded-xl border border-amber-200/70 bg-gradient-to-r from-amber-50/50 to-white hover:from-amber-50 hover:to-orange-50/50 hover:border-amber-300 transition text-left group flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-amber-500 text-white shadow-xs shadow-amber-500/20 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-xs text-slate-900">Security</h4>
                  <p className="text-[11px] text-slate-500 truncate">2FA &amp; Protection</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-amber-600/60 group-hover:translate-x-0.5 transition-transform shrink-0 hidden sm:block" />
            </button>

            {/* Settings */}
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="p-3 rounded-xl border border-indigo-200/70 bg-gradient-to-r from-indigo-50/50 to-white hover:from-indigo-50 hover:to-violet-50/50 hover:border-indigo-300 transition text-left group flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white shadow-xs shadow-indigo-600/20 flex items-center justify-center shrink-0">
                  <SettingsIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-xs text-slate-900">Settings</h4>
                  <p className="text-[11px] text-slate-500 truncate">Merchant Profile</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-indigo-600/60 group-hover:translate-x-0.5 transition-transform shrink-0 hidden sm:block" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
