import React, { useEffect, useRef, useState } from 'react';
import { Clock, Info, PlayCircle, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AdStatus } from '../types';

interface AdsViewProps {
  adStatus: AdStatus | null;
  onRefreshAll: () => Promise<void>;
}

export function AdsView({ adStatus, onRefreshAll }: AdsViewProps) {
  const [countdownText, setCountdownText] = useState<string>('');
  const [activeSession, setActiveSession] = useState<{
    session_nonce: string;
    signature: string;
    vast_url: string;
    min_watch_seconds: number;
    reward_points: number;
  } | null>(null);
  const [watchSecondsElapsed, setWatchSecondsElapsed] = useState(0);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!adStatus?.next_available_at) {
      setCountdownText('');
      return;
    }

    const updateTimer = () => {
      const diffMs = new Date(adStatus.next_available_at!).getTime() - Date.now();
      if (diffMs <= 0) {
        setCountdownText('');
        void onRefreshAll();
        return;
      }
      const mins = Math.floor(diffMs / 60000);
      const secs = Math.floor((diffMs % 60000) / 1000);
      setCountdownText(
        `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      );
    };

    updateTimer();
    const id = setInterval(updateTimer, 1000);
    return () => clearInterval(id);
  }, [adStatus?.next_available_at, onRefreshAll]);

  useEffect(() => {
    if (!activeSession) return;
    const id = setInterval(() => {
      setWatchSecondsElapsed((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [activeSession]);

  async function handleStartAd() {
    setFeedback(null);
    setLoading(true);
    try {
      const res = await apiRequest<{
        session_nonce: string;
        signature: string;
        vast_url: string;
        min_watch_seconds: number;
        reward_points: number;
      }>('/api/ads/start', { method: 'POST' });
      setWatchSecondsElapsed(0);
      setActiveSession(res);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر بدء جلسة الإعلان.',
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyCompletion() {
    if (!activeSession) return;
    setVerifying(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ awarded: number; message: string }>('/api/ads/verify', {
        method: 'POST',
        body: {
          session_nonce: activeSession.session_nonce,
          signature: activeSession.signature,
        },
      });
      setActiveSession(null);
      setFeedback({ type: 'success', text: res.message });
      await onRefreshAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'لم يتم تأكيد اكتمال الإعلان.',
      });
    } finally {
      setVerifying(false);
    }
  }

  const remaining = adStatus?.remaining_this_hour ?? 2;
  const limit = adStatus?.hourly_limit ?? 2;
  const reward = adStatus?.reward_points ?? 2;
  const networkConnected = Boolean(adStatus?.ad_network_configured);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
          مشاهدة الإعلانات
        </h1>
        <p className="text-sm text-[#A9B8C9] mt-0.5">
          حد أقصى {limit} إعلان في الساعة بمكافأة {reward} نقطة لكل إعلان مكتمل ومؤكد من الخادم.
        </p>
      </div>

      {/* Quota & Timer Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5">
          <div className="text-xs text-[#A9B8C9]">الإعلانات المتبقية هذه الساعة</div>
          <div className="font-mono-nums text-3xl font-bold text-white mt-2">
            {remaining} <span className="text-base font-normal text-[#8094AB]">/ {limit}</span>
          </div>
        </div>

        <div className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5">
          <div className="text-xs text-[#A9B8C9]">مكافأة الإعلان المكتمل</div>
          <div className="font-mono-nums text-3xl font-bold text-[#E8B84B] mt-2">
            +{reward} <span className="text-base font-normal text-[#D7E0E9]">نقطة</span>
          </div>
        </div>

        <div className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5">
          <div className="text-xs text-[#A9B8C9]">وقت الانتظار التالي</div>
          <div className="font-mono-nums text-2xl sm:text-3xl font-bold text-white mt-2 flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#E8B84B]" />
            <span>{countdownText ? countdownText : remaining > 0 ? 'متاح الآن' : '60:00'}</span>
          </div>
        </div>
      </div>

      {/* Real Video Ad Player / Honest Connection State */}
      <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 sm:p-6 space-y-5">
        {!networkConnected ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-[#E8B84B] shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <h2 className="font-display text-base sm:text-lg font-bold text-white">
                  حالة شبكة الإعلانات: غير متصلة بعد
                </h2>
                <p className="text-sm text-[#A9B8C9] leading-relaxed">
                  هذا القسم مهيأ بالتحقق الخادمي الكامل (Server-Side Verification)، والحد الساعي، ومنع التكرار. لا يتم عرض أي إعلانات وهمية أو منح نقاط من المتصفح، وسيعمل التشغيل فور ربط رابط شبكة الإعلانات الحقيقية (<span dir="ltr">AD_VAST_TAG_URL</span>) ومفتاح التحقق (<span dir="ltr">AD_SSV_SECRET</span>) على الخادم.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#8094AB] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>نقطة استقبال SSV جاهزة على الخادم: <span dir="ltr">/api/ads/ssv-callback</span></span>
              </div>
              <button
                type="button"
                disabled
                className="min-h-[44px] px-5 rounded-xl bg-white/[0.06] text-[#8094AB] text-sm font-semibold cursor-not-allowed"
              >
                بانتظار ربط شبكة الإعلانات
              </button>
            </div>
          </div>
        ) : activeSession ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs sm:text-sm text-[#C4D0DE]">
              <span>جارٍ تشغيل إعلان الفيديو الموثق</span>
              <span className="font-mono-nums text-[#E8B84B]">
                {watchSecondsElapsed} / {activeSession.min_watch_seconds} ثانية
              </span>
            </div>

            <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-white/10">
              <video
                ref={videoRef}
                src={activeSession.vast_url}
                controls={false}
                autoPlay
                playsInline
                onEnded={() => void handleVerifyCompletion()}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-xs text-[#A9B8C9]">
                لا تغلق النافذة قبل اكتمال الإعلان حتى يتم التحقق وإضافة النقاط.
              </p>
              <button
                type="button"
                disabled={verifying || watchSecondsElapsed < activeSession.min_watch_seconds}
                onClick={() => void handleVerifyCompletion()}
                className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl bg-[#E8B84B] hover:bg-[#D9A33A] text-[#241A08] font-bold text-sm disabled:opacity-50"
              >
                {verifying ? 'جارٍ التحقق من الخادم...' : 'تأكيد إتمام المشاهدة'}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-white">
                إعلان فيديو بمكافأة جاهز للتشغيل
              </h2>
              <p className="text-sm text-[#A9B8C9] mt-1">
                اضغط لبدء جلسة إعلان موثقة بالخادم. لن تُحتسب المكافأة إلا بعد اكتمال المشاهدة.
              </p>
            </div>
            <button
              type="button"
              disabled={loading || remaining <= 0}
              onClick={() => void handleStartAd()}
              className="min-h-[48px] px-6 rounded-xl bg-[#E8B84B] hover:bg-[#D9A33A] text-[#241A08] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <PlayCircle className="w-5 h-5" />
              <span>
                {loading
                  ? 'جارٍ التحضير...'
                  : remaining <= 0
                  ? 'استُنفد الحد الساعي'
                  : 'مشاهدة إعلان الآن'}
              </span>
            </button>
          </div>
        )}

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
    </div>
  );
}
