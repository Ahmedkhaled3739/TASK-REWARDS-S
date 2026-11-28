import React, { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Wallet } from 'lucide-react';
import type { PointTransaction } from '../types';

interface WalletViewProps {
  balance: number;
  totalEarned: number;
  totalRedeemed: number;
  transactions: PointTransaction[];
  loading: boolean;
}

export function WalletView({
  balance,
  totalEarned,
  totalRedeemed,
  transactions,
  loading,
}: WalletViewProps) {
  const [filter, setFilter] = useState<'all' | 'credit' | 'debit'>('all');

  const filtered = transactions.filter((tx) => {
    if (filter === 'credit') return Number(tx.amount) > 0;
    if (filter === 'debit') return Number(tx.amount) < 0;
    return true;
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
          المحفظة وسجل النقاط
        </h1>
        <p className="text-sm text-[#A9B8C9] mt-0.5">
          الرصيد محسوب مباشرةً من سجل العمليات الموثق (point_transactions) دون إمكانية التعديل اليدوي.
        </p>
      </div>

      {/* Balance Breakdown */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5">
          <div className="text-xs text-[#A9B8C9] flex items-center gap-1.5">
            <Wallet className="w-4 h-4 text-[#E8B84B]" />
            <span>الرصيد الفعلي الحالي</span>
          </div>
          <div className="font-mono-nums text-3xl font-bold text-[#E8B84B] mt-2">
            {balance.toLocaleString('en-US')}{' '}
            <span className="text-sm font-normal text-[#D7E0E9]">نقطة</span>
          </div>
        </div>

        <div className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5">
          <div className="text-xs text-[#A9B8C9]">إجمالي النقاط المكتسبة</div>
          <div className="font-mono-nums text-3xl font-bold text-emerald-400 mt-2">
            +{totalEarned.toLocaleString('en-US')}
          </div>
        </div>

        <div className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5">
          <div className="text-xs text-[#A9B8C9]">إجمالي النقاط المستبدلة</div>
          <div className="font-mono-nums text-3xl font-bold text-white mt-2">
            {totalRedeemed.toLocaleString('en-US')}
          </div>
        </div>
      </div>

      {/* Transaction History */}
      <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold text-white">سجل العمليات</h2>

          <div className="inline-flex items-center gap-1 p-1 bg-[#071426] rounded-xl border border-white/[0.06] self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                filter === 'all' ? 'bg-[#183451] text-[#E8B84B]' : 'text-[#A9B8C9] hover:text-white'
              }`}
            >
              الكل ({transactions.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('credit')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                filter === 'credit'
                  ? 'bg-[#183451] text-emerald-400'
                  : 'text-[#A9B8C9] hover:text-white'
              }`}
            >
              الإضافة
            </button>
            <button
              type="button"
              onClick={() => setFilter('debit')}
              className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                filter === 'debit'
                  ? 'bg-[#183451] text-red-400'
                  : 'text-[#A9B8C9] hover:text-white'
              }`}
            >
              الخصم
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-6 text-sm text-[#A9B8C9]">جارٍ تحميل سجل النقاط...</div>
        ) : filtered.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#A9B8C9]">
            لا توجد حركات نقاط مطابقة حتى الآن.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {filtered.map((tx, idx) => {
              const amount = Number(tx.amount || 0);
              const isCredit = amount > 0;
              return (
                <div
                  key={tx.id ?? idx}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isCredit
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : 'bg-red-500/10 text-red-400'
                      }`}
                    >
                      {isCredit ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-medium text-sm text-white truncate">
                        {tx.reason || (isCredit ? 'إضافة نقاط' : 'خصم نقاط')}
                      </div>
                      <div className="font-mono-nums text-xs text-[#8094AB] mt-0.5">
                        {new Date(tx.created_at).toLocaleString('ar-EG')}
                      </div>
                    </div>
                  </div>
                  <div
                    dir="ltr"
                    className={`font-mono-nums text-sm sm:text-base font-bold shrink-0 ${
                      isCredit ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {isCredit ? `+${amount}` : amount}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
