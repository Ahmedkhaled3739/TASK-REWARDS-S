import React from 'react';
import {
  ArrowUpLeft,
  CheckCircle2,
  Gift,
  Layers,
  PlayCircle,
  Wallet,
} from 'lucide-react';
import type {
  AdStatus,
  AppTab,
  OfferwallProvider,
  TaskItem,
  UserSessionSummary,
} from '../types';

interface HomeViewProps {
  user: UserSessionSummary;
  tasks: TaskItem[];
  adStatus: AdStatus | null;
  offerwalls: OfferwallProvider[];
  onNavigate: (tab: AppTab) => void;
}

export function HomeView({
  user,
  tasks,
  adStatus,
  offerwalls,
  onNavigate,
}: HomeViewProps) {
  const activeTasks = tasks.slice(0, 3);
  const approvedOfferwalls = offerwalls.filter((o) => o.status === 'approved').length;

  return (
    <div className="space-y-6">
      {/* Primary Balance & Wallet Hero Card */}
      <section className="relative overflow-hidden rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-[#A9B8C9]">
              <span>حساب موثق</span>
              <span aria-hidden="true">·</span>
              <span dir="ltr" className="truncate max-w-[220px] sm:max-w-xs">
                {user.email}
              </span>
            </div>

            <div className="flex items-baseline gap-2.5">
              <span className="font-mono-nums text-4xl sm:text-5xl font-bold text-[#E8B84B] tracking-tight">
                {user.balance.toLocaleString('en-US')}
              </span>
              <span className="text-sm sm:text-base font-medium text-[#D7E0E9]">
                نقطة متاحة
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#A9B8C9] pt-1">
              <span>
                إجمالي النقاط المكتسبة:{' '}
                <strong className="font-mono-nums text-emerald-400">
                  +{user.total_earned.toLocaleString('en-US')}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                المستبدل:{' '}
                <strong className="font-mono-nums text-white">
                  {user.total_redeemed.toLocaleString('en-US')}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('redeem')}
              className="h-12 px-5 rounded-xl bg-[#E8B84B] hover:bg-[#D9A33A] text-[#241A08] font-bold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Gift className="w-4 h-4" />
              <span>استبدال النقاط</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('wallet')}
              className="h-12 px-5 rounded-xl bg-[#183451] hover:bg-[#234361] border border-white/10 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Wallet className="w-4 h-4 text-[#E8B84B]" />
              <span>الانتقال إلى المحفظة</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Feature Cards Grid: Watch Ads + Offerwall Companies */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Watch Ads Card */}
        <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <PlayCircle className="w-5 h-5 text-[#E8B84B]" />
                <span>مشاهدة الإعلانات</span>
              </h2>
              <p className="text-sm text-[#A9B8C9] mt-1 leading-relaxed">
                شاهد إعلان فيديو مكتمل واحصل على{' '}
                <span className="font-mono-nums text-[#E8B84B] font-semibold">
                  {adStatus?.reward_points ?? 2}
                </span>{' '}
                نقطة عند التحقق الخادمي.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] text-xs sm:text-sm">
            <div className="text-[#A9B8C9]">
              المتبقي هذه الساعة:{' '}
              <span className="font-mono-nums font-bold text-white">
                {adStatus?.remaining_this_hour ?? 2} / {adStatus?.hourly_limit ?? 2}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('ads')}
              className="min-h-[44px] px-4 rounded-xl bg-[#183451] hover:bg-[#234361] text-[#E8B84B] font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>قسم الإعلانات</span>
              <ArrowUpLeft className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* Offerwalls Summary Card */}
        <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#E8B84B]" />
              <span>الشركات والعروض</span>
            </h2>
            <p className="text-sm text-[#A9B8C9] mt-1 leading-relaxed">
              تكامل جاهز مع{' '}
              <span dir="ltr" className="text-white font-medium">
                ayeT-Studios · AdGem · BitLabs · Lootably
              </span>{' '}
              بالتحقق عبر الخادم.
            </p>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] text-xs sm:text-sm">
            <div className="text-[#A9B8C9]">
              الشركات المفعّلة:{' '}
              <span className="font-mono-nums font-bold text-white">
                {approvedOfferwalls} / {offerwalls.length || 4}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('offers')}
              className="min-h-[44px] px-4 rounded-xl bg-[#183451] hover:bg-[#234361] text-[#E8B84B] font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>استعراض الشركات</span>
              <ArrowUpLeft className="w-4 h-4" />
            </button>
          </div>
        </section>
      </div>

      {/* Available Tasks Preview */}
      <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#E8B84B]" />
              <span>المهام المتاحة</span>
            </h2>
            <p className="text-xs text-[#A9B8C9] mt-0.5">
              المهام النشطة المرتبطة بقاعدة البيانات مع مراجعة التحقق
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="min-h-[44px] px-3 text-xs sm:text-sm font-semibold text-[#E8B84B] hover:underline whitespace-nowrap"
          >
            عرض كل المهام ({tasks.length})
          </button>
        </div>

        {activeTasks.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#A9B8C9]">
            لا توجد مهام نشطة حاليًا. ستظهر المهام هنا فور نشرها من الإدارة.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {activeTasks.map((task) => (
              <div
                key={task.id}
                className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-sm sm:text-base text-white truncate">
                    {task.title}
                  </div>
                  <div className="text-xs text-[#A9B8C9] line-clamp-1 mt-0.5">
                    {task.description || 'أكمل خطوات المهمة وأرسل الإثبات للتحقق'}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono-nums text-sm font-bold text-[#E8B84B] whitespace-nowrap">
                    +{task.reward_points} نقطة
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('tasks')}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#183451] hover:bg-[#234361] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    تنفيذ
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
