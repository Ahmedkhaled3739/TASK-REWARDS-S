import React, { useState } from 'react';
import { CheckCircle2, Clock, Gift, X, XCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { RedemptionRequest, RewardItem } from '../types';

interface RedeemViewProps {
  balance: number;
  rewards: RewardItem[];
  requests: RedemptionRequest[];
  loading: boolean;
  onRefreshAll: () => Promise<void>;
}

export function RedeemView({
  balance,
  rewards,
  requests,
  loading,
  onRefreshAll,
}: RedeemViewProps) {
  const [selectedReward, setSelectedReward] = useState<RewardItem | null>(null);
  const [customPoints, setCustomPoints] = useState('');
  const [accountDetails, setAccountDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const pendingTotal = requests
    .filter((r) => r.status === 'pending')
    .reduce((sum, r) => sum + Number(r.points || 0), 0);
  const availableForRedeem = Math.max(0, balance - pendingTotal);

  function renderStatus(status: string) {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>مقبول</span>
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400">
          <XCircle className="w-3.5 h-3.5" />
          <span>مرفوض</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300">
        <Clock className="w-3.5 h-3.5" />
        <span>قيد الانتظار</span>
      </span>
    );
  }

  async function handleRewardRedeem(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedReward) return;
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/redeem', {
        method: 'POST',
        body: {
          reward_id: selectedReward.id,
          account_details: accountDetails.trim(),
        },
      });
      setFeedback({ type: 'success', text: res.message });
      setAccountDetails('');
      await onRefreshAll();
      setTimeout(() => {
        setSelectedReward(null);
        setFeedback(null);
      }, 1200);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر تسجيل طلب الاستبدال.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCustomRedeem(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const pts = Number(customPoints);
    if (!Number.isInteger(pts) || pts <= 0) {
      setFeedback({ type: 'error', text: 'أدخل عدد نقاط صحيحًا أكبر من صفر.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/redeem', {
        method: 'POST',
        body: {
          points: pts,
          account_details: accountDetails.trim(),
        },
      });
      setFeedback({ type: 'success', text: res.message });
      setCustomPoints('');
      setAccountDetails('');
      await onRefreshAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر إرسال الطلب.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
            استبدال النقاط والمكافآت
          </h1>
          <p className="text-sm text-[#A9B8C9] mt-0.5">
            تُخصم النقاط بأمان عند اعتماد الطلب من الإدارة دون السماح بالتكرار أو الخصم المزدوج.
          </p>
        </div>
        <div className="text-xs sm:text-sm text-[#A9B8C9]">
          المتاح للاستبدال:{' '}
          <strong className="font-mono-nums text-[#E8B84B] text-base">
            {availableForRedeem.toLocaleString('en-US')} نقطة
          </strong>
        </div>
      </div>

      {/* Rewards Catalog */}
      {rewards.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {rewards.map((reward, index) => {
            const enough = availableForRedeem >= reward.points_required;
            const fallbackImg =
              index % 2 === 0
                ? '/src/assets/images/reward_voucher_card_1795792120325.jpg'
                : '/src/assets/images/reward_wallet_credit_1795792121339.jpg';

            return (
              <article
                key={reward.id}
                className="rounded-2xl bg-[#10233A] border border-white/[0.08] overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] bg-[#071426] overflow-hidden">
                    <img
                      src={reward.image_url || fallbackImg}
                      alt={reward.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-display font-bold text-base text-white">
                        {reward.title}
                      </h2>
                      <span className="font-mono-nums text-sm font-bold text-[#E8B84B] whitespace-nowrap">
                        {reward.points_required.toLocaleString('en-US')} نقطة
                      </span>
                    </div>
                    <p className="text-xs text-[#A9B8C9] leading-relaxed">
                      {reward.description || 'مكافأة رقمية تُراجع وتُعتمد من الإدارة.'}
                    </p>
                  </div>
                </div>

                <div className="p-4 pt-0">
                  <button
                    type="button"
                    disabled={!enough}
                    onClick={() => {
                      setSelectedReward(reward);
                      setFeedback(null);
                    }}
                    className={`w-full min-h-[44px] rounded-xl text-sm font-bold transition-colors ${
                      enough
                        ? 'bg-[#E8B84B] hover:bg-[#D9A33A] text-[#241A08]'
                        : 'bg-white/[0.05] text-[#8094AB] cursor-not-allowed'
                    }`}
                  >
                    {enough ? 'طلب الاستبدال' : 'الرصيد غير كافٍ'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Compatible Custom Points Redemption Form when catalog is empty */
        <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <Gift className="w-5 h-5 text-[#E8B84B] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                تقديم طلب استبدال نقاط
              </h2>
              <p className="text-xs sm:text-sm text-[#A9B8C9] mt-0.5">
                لا توجد باقات مكافآت مضافة في الكتالوج حاليًا؛ يمكنك تسجيل طلب استبدال بعدد نقاط محدد ليراجعه المشرف.
              </p>
            </div>
          </div>

          <form onSubmit={handleCustomRedeem} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-[#C4D0DE] mb-1.5">عدد النقاط المطلوبة</label>
              <input
                type="number"
                min={1}
                step={1}
                value={customPoints}
                onChange={(e) => setCustomPoints(e.target.value)}
                placeholder="مثال: 100"
                className="w-full h-12 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm font-mono-nums focus:outline-none focus:border-[#E8B84B]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C4D0DE] mb-1.5">
                بيانات الاستلام (اختياري)
              </label>
              <input
                type="text"
                value={accountDetails}
                onChange={(e) => setAccountDetails(e.target.value)}
                placeholder="البريد أو معرف الحساب"
                className="w-full h-12 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm focus:outline-none focus:border-[#E8B84B]"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-xl bg-[#E8B84B] hover:bg-[#D9A33A] text-[#241A08] font-bold text-sm transition-colors disabled:opacity-50"
              >
                {submitting ? 'جارٍ الإرسال...' : 'طلب الاستبدال'}
              </button>
            </div>
          </form>

          {feedback && (
            <div
              className={`text-sm p-3.5 rounded-xl border ${
                feedback.type === 'error'
                  ? 'bg-red-500/10 border-red-500/30 text-red-300'
                  : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              }`}
            >
              {feedback.text}
            </div>
          )}
        </section>
      )}

      {/* User Redemption History */}
      <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold text-white mb-4">سجل طلبات الاستبدال</h2>
        {loading ? (
          <div className="py-6 text-sm text-[#A9B8C9]">جارٍ تحميل السجل...</div>
        ) : requests.length === 0 ? (
          <div className="py-6 text-sm text-[#A9B8C9]">لا توجد طلبات استبدال حتى الآن.</div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {requests.map((req, idx) => (
              <div
                key={req.id ?? idx}
                className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-white truncate">
                    {req.reward_title || `${Number(req.points).toLocaleString('en-US')} نقطة`}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#8094AB] mt-0.5">
                    <span className="font-mono-nums">
                      {new Date(req.created_at).toLocaleString('ar-EG')}
                    </span>
                    {req.admin_note && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#C4D0DE]">{req.admin_note}</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="font-mono-nums text-sm font-bold text-[#E8B84B]">
                    {Number(req.points).toLocaleString('en-US')} نقطة
                  </span>
                  {renderStatus(req.status)}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Reward Confirmation Modal */}
      {selectedReward && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-[#10233A] border-t sm:border border-white/10 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                تأكيد طلب: {selectedReward.title}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedReward(null)}
                aria-label="إغلاق"
                className="w-11 h-11 rounded-xl bg-white/[0.05] flex items-center justify-center text-[#A9B8C9]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-sm text-[#C4D0DE]">
              سيتم حجز ومراجعة خصم{' '}
              <strong className="font-mono-nums text-[#E8B84B]">
                {selectedReward.points_required.toLocaleString('en-US')} نقطة
              </strong>{' '}
              عند اعتماد الطلب.
            </div>

            <form onSubmit={handleRewardRedeem} className="space-y-3">
              <div>
                <label className="block text-xs text-[#C4D0DE] mb-1.5">
                  بيانات التسليم (البريد الإلكتروني أو معرّف الحساب)
                </label>
                <input
                  type="text"
                  required
                  value={accountDetails}
                  onChange={(e) => setAccountDetails(e.target.value)}
                  placeholder="أدخل بيانات الاستلام الصحيحة"
                  className="w-full h-12 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm focus:outline-none focus:border-[#E8B84B]"
                />
              </div>

              {feedback && (
                <div
                  className={`text-xs sm:text-sm p-3 rounded-xl border ${
                    feedback.type === 'error'
                      ? 'bg-red-500/10 border-red-500/30 text-red-300'
                      : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-xl bg-[#E8B84B] hover:bg-[#D9A33A] text-[#241A08] font-bold text-sm disabled:opacity-50"
              >
                {submitting ? 'جارٍ الإرسال...' : 'تأكيد إرسال الطلب'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
