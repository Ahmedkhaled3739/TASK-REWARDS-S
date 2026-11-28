import React, { useState } from 'react';
import { CheckCircle2, Clock, ExternalLink, Layers, Lock, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { OfferwallProvider, OfferwallStatus, PartnerOffer } from '../types';

interface OffersViewProps {
  providers: OfferwallProvider[];
}

export function OffersView({ providers }: OffersViewProps) {
  const [selectedProvider, setSelectedProvider] = useState<OfferwallProvider | null>(null);
  const [offers, setOffers] = useState<PartnerOffer[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [loadingOffers, setLoadingOffers] = useState(false);

  function renderStatus(status: OfferwallStatus) {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>مقبولة</span>
        </span>
      );
    }
    if (status === 'pending_review') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300">
          <Clock className="w-3.5 h-3.5" />
          <span>قيد المراجعة</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A9B8C9]">
        <Lock className="w-3.5 h-3.5" />
        <span>غير مفعّلة</span>
      </span>
    );
  }

  async function openProvider(provider: OfferwallProvider) {
    setSelectedProvider(provider);
    setOffers([]);
    setStatusMessage(null);
    setLoadingOffers(true);
    try {
      const res = await apiRequest<{
        connected: boolean;
        offers: PartnerOffer[];
        message?: string;
      }>(`/api/offerwalls/${provider.provider_key}/offers`);
      setOffers(res.offers || []);
      setStatusMessage(res.message || null);
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'تعذر تحميل حالة العروض من الخادم.'
      );
    } finally {
      setLoadingOffers(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
          الشركات والعروض
        </h1>
        <p className="text-sm text-[#A9B8C9] mt-0.5">
          شركاء العروض والاستطلاعات المرتبطون بالتحقق الخادمي عبر Postback. لا تُعرض عروض وهمية.
        </p>
      </div>

      {/* Independent Card for Each Company */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {providers.map((provider) => {
          const isSelected = selectedProvider?.provider_key === provider.provider_key;
          return (
            <section
              key={provider.provider_key}
              className={`rounded-2xl bg-[#10233A] border p-5 flex flex-col justify-between gap-4 transition-colors ${
                isSelected ? 'border-[#E8B84B]/60' : 'border-white/[0.08]'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-lg font-bold text-white" dir="ltr">
                    {provider.display_name}
                  </h2>
                  {renderStatus(provider.status)}
                </div>

                <p className="text-sm text-[#A9B8C9] leading-relaxed">
                  {provider.description}
                </p>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8094AB] pt-1">
                  <span>
                    App ID:{' '}
                    <strong className="text-[#D7E0E9]">
                      {provider.app_id_configured ? 'مضاف' : 'غير مضاف'}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    مفتاح API الخادمي:{' '}
                    <strong className="text-[#D7E0E9]">
                      {provider.api_key_configured ? 'مهيأ' : 'بانتظار الإعداد'}
                    </strong>
                  </span>
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1.5 text-xs text-[#8094AB]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#E8B84B]" />
                  <span>تحقق Postback بالخادم</span>
                </div>
                <button
                  type="button"
                  onClick={() => void openProvider(provider)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#183451] hover:bg-[#234361] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  عرض العروض والحالة
                </button>
              </div>
            </section>
          );
        })}
      </div>

      {/* Selected Provider Offers Panel */}
      {selectedProvider && (
        <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
            <div className="flex items-center gap-2.5">
              <Layers className="w-5 h-5 text-[#E8B84B]" />
              <h3 className="font-display text-lg font-bold text-white" dir="ltr">
                {selectedProvider.display_name}
              </h3>
              <span aria-hidden="true" className="text-[#8094AB]">·</span>
              {renderStatus(selectedProvider.status)}
            </div>
            <button
              type="button"
              onClick={() => setSelectedProvider(null)}
              className="min-h-[40px] px-3 text-xs text-[#A9B8C9] hover:text-white"
            >
              إغلاق
            </button>
          </div>

          {loadingOffers ? (
            <div className="py-6 text-center text-sm text-[#A9B8C9]">
              جارٍ التحقق من العروض المتاحة عبر الخادم...
            </div>
          ) : offers.length > 0 ? (
            <div className="divide-y divide-white/[0.06]">
              {offers.map((offer) => (
                <div
                  key={offer.id}
                  className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-white truncate">
                      {offer.title}
                    </div>
                    <div className="text-xs text-[#A9B8C9] mt-0.5 line-clamp-2">
                      {offer.description}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono-nums text-sm font-bold text-[#E8B84B]">
                      +{offer.points} نقطة
                    </span>
                    {offer.click_url && (
                      <a
                        href={offer.click_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] px-4 rounded-xl bg-[#E8B84B] hover:bg-[#D9A33A] text-[#241A08] text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <span>ابدأ العرض</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-4 text-sm text-[#C4D0DE] leading-relaxed">
              {statusMessage ||
                'لا توجد عروض نشطة معروضة حاليًا لهذه الشركة. ستظهر العروض الحقيقية هنا فور اعتماد الحساب وربط مفاتيح API على الخادم.'}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
