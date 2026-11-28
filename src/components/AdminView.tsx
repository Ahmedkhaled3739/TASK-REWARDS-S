import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Gift,
  Layers,
  ListTodo,
  PlayCircle,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AdminOverviewData, OfferwallStatus } from '../types';

type AdminSection = 'tasks' | 'redemptions' | 'rewards_promos' | 'ads_offers' | 'users_setup';

export function AdminView({ onDataChanged }: { onDataChanged: () => Promise<void> }) {
  const [section, setSection] = useState<AdminSection>('tasks');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [schemaSql, setSchemaSql] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Forms
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskPoints, setTaskPoints] = useState('5');
  const [taskUrl, setTaskUrl] = useState('');

  const [rewardTitle, setRewardTitle] = useState('');
  const [rewardDesc, setRewardDesc] = useState('');
  const [rewardPoints, setRewardPoints] = useState('100');

  const [promoCode, setPromoCode] = useState('');
  const [promoPoints, setPromoPoints] = useState('10');
  const [promoMaxUses, setPromoMaxUses] = useState('100');

  const [adRewardPoints, setAdRewardPoints] = useState('2');
  const [adHourlyLimit, setAdHourlyLimit] = useState('2');
  const [adMinSeconds, setAdMinSeconds] = useState('15');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await apiRequest<AdminOverviewData>('/api/admin/overview');
      setData(overview);
      setAdRewardPoints(String(overview.ad_settings.reward_points));
      setAdHourlyLimit(String(overview.ad_settings.hourly_limit));
      setAdMinSeconds(String(overview.ad_settings.min_watch_seconds));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل بيانات لوحة الإدارة.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  async function runAdminAction(fn: () => Promise<void>, successText: string) {
    setActionMsg(null);
    setError(null);
    try {
      await fn();
      setActionMsg(successText);
      await loadOverview();
      await onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تنفيذ العملية.');
    }
  }

  async function handleCopy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Ignore clipboard errors
    }
  }

  async function handleLoadSql() {
    if (schemaSql) {
      await handleCopy('sql', schemaSql);
      return;
    }
    const res = await apiRequest<{ sql: string }>('/api/admin/schema-sql');
    setSchemaSql(res.sql);
    await handleCopy('sql', res.sql);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">لوحة الإدارة</h1>
          <p className="text-sm text-[#A9B8C9] mt-0.5">
            إدارة المهام، مراجعة طلبات الاستبدال، المكافآت، الإعلانات، والشركات بصلاحيات خادمية موثقة.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadOverview()}
          className="min-h-[44px] px-4 rounded-xl bg-[#183451] hover:bg-[#234361] border border-white/10 text-xs font-semibold text-white inline-flex items-center gap-2 self-start"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>تحديث البيانات</span>
        </button>
      </div>

      {/* Section Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-[#10233A] rounded-xl border border-white/[0.08] overflow-x-auto">
        {[
          { id: 'tasks', label: 'المهام والتحقق', icon: ListTodo },
          { id: 'redemptions', label: 'طلبات الاستبدال', icon: Gift },
          { id: 'rewards_promos', label: 'المكافآت والرموز', icon: Plus },
          { id: 'ads_offers', label: 'الإعلانات والشركات', icon: PlayCircle },
          { id: 'users_setup', label: 'المستخدمون والربط', icon: Users },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id as AdminSection)}
              className={`min-h-[42px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                active ? 'bg-[#E8B84B] text-[#241A08]' : 'text-[#A9B8C9] hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {actionMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-sm text-emerald-300">
          {actionMsg}
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-300 flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading && !data ? (
        <div className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-8 text-center text-sm text-[#A9B8C9]">
          جارٍ تحميل لوحة الإدارة...
        </div>
      ) : data ? (
        <>
          {/* SECTION 1: Tasks & Task Submissions */}
          {section === 'tasks' && (
            <div className="space-y-6">
              <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-white">إضافة مهمة جديدة</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAdminAction(async () => {
                      await apiRequest('/api/admin/tasks', {
                        method: 'POST',
                        body: {
                          title: taskTitle,
                          description: taskDesc,
                          reward_points: Number(taskPoints),
                          action_url: taskUrl,
                          is_active: true,
                        },
                      });
                      setTaskTitle('');
                      setTaskDesc('');
                      setTaskPoints('5');
                      setTaskUrl('');
                    }, 'تمت إضافة المهمة بنجاح.');
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  <input
                    type="text"
                    required
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    placeholder="عنوان المهمة"
                    className="h-11 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm"
                  />
                  <input
                    type="number"
                    min={1}
                    required
                    value={taskPoints}
                    onChange={(e) => setTaskPoints(e.target.value)}
                    placeholder="عدد النقاط"
                    className="h-11 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm font-mono-nums"
                  />
                  <input
                    type="text"
                    value={taskDesc}
                    onChange={(e) => setTaskDesc(e.target.value)}
                    placeholder="وصف المهمة وخطوات التنفيذ"
                    className="h-11 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm"
                  />
                  <input
                    type="url"
                    dir="ltr"
                    value={taskUrl}
                    onChange={(e) => setTaskUrl(e.target.value)}
                    placeholder="https://... (رابط المهمة اختياري)"
                    className="h-11 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm text-left"
                  />
                  <div className="sm:col-span-2">
                    <button
                      type="submit"
                      className="h-11 px-6 rounded-xl bg-[#E8B84B] hover:bg-[#D9A33A] text-[#241A08] font-bold text-sm"
                    >
                      حفظ ونشر المهمة
                    </button>
                  </div>
                </form>
              </section>

              {/* Existing Tasks Table */}
              <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-white">
                  المهام الحالية ({data.tasks.length})
                </h2>
                <div className="divide-y divide-white/[0.06]">
                  {data.tasks.map((t) => (
                    <div
                      key={t.id}
                      className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-white">{t.title}</div>
                        <div className="text-xs text-[#A9B8C9] mt-0.5">
                          <span className="font-mono-nums text-[#E8B84B]">{t.reward_points} نقطة</span>
                          <span aria-hidden="true"> · </span>
                          <span>{t.is_active ? 'مفعّلة' : 'موقوفة'}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void runAdminAction(
                              () =>
                                apiRequest(`/api/admin/tasks/${t.id}`, {
                                  method: 'PATCH',
                                  body: { is_active: !t.is_active },
                                }),
                              t.is_active ? 'تم إيقاف المهمة.' : 'تم تفعيل المهمة.'
                            )
                          }
                          className="min-h-[40px] px-3 rounded-lg bg-[#183451] hover:bg-[#234361] text-xs font-medium text-white"
                        >
                          {t.is_active ? 'إيقاف' : 'تفعيل'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void runAdminAction(
                              () =>
                                apiRequest(`/api/admin/tasks/${t.id}`, {
                                  method: 'DELETE',
                                }),
                              'تم حذف المهمة.'
                            )
                          }
                          aria-label="حذف المهمة"
                          className="min-h-[40px] px-3 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-300"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Task Submissions Review */}
              <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-white">
                  مراجعة إثباتات المهام ({data.submissions.length})
                </h2>
                {data.submissions.length === 0 ? (
                  <p className="text-sm text-[#A9B8C9]">لا توجد طلبات تحقق من المهام حاليًا.</p>
                ) : (
                  <div className="divide-y divide-white/[0.06]">
                    {data.submissions.map((sub) => (
                      <div
                        key={sub.id}
                        className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="font-semibold text-sm text-white">
                            {sub.task_title} —{' '}
                            <span dir="ltr" className="text-[#E8B84B]">
                              {sub.user_email}
                            </span>
                          </div>
                          <div className="text-xs text-[#C4D0DE]">الإثبات: {sub.proof_text}</div>
                          <div className="text-xs text-[#8094AB] font-mono-nums">
                            {new Date(sub.created_at).toLocaleString('ar-EG')} · +{sub.reward_points} نقطة
                          </div>
                        </div>

                        {sub.status === 'pending' ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                void runAdminAction(
                                  () =>
                                    apiRequest(`/api/admin/submissions/${sub.id}/review`, {
                                      method: 'POST',
                                      body: { decision: 'approved' },
                                    }),
                                  'تم اعتماد المهمة وإضافة النقاط للمستخدم.'
                                )
                              }
                              className="min-h-[40px] px-3.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <Check className="w-4 h-4" />
                              <span>اعتماد</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void runAdminAction(
                                  () =>
                                    apiRequest(`/api/admin/submissions/${sub.id}/review`, {
                                      method: 'POST',
                                      body: { decision: 'rejected' },
                                    }),
                                  'تم رفض طلب المهمة.'
                                )
                              }
                              className="min-h-[40px] px-3.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 text-xs font-semibold inline-flex items-center gap-1"
                            >
                              <X className="w-4 h-4" />
                              <span>رفض</span>
                            </button>
                          </div>
                        ) : (
                          <span
                            className={`text-xs font-semibold ${
                              sub.status === 'approved' ? 'text-emerald-400' : 'text-red-400'
                            }`}
                          >
                            {sub.status === 'approved' ? 'معتمد' : 'مرفوض'}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* SECTION 2: Redemption Requests */}
          {section === 'redemptions' && (
            <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-white">
                طلبات الاستبدال ({data.redemptions.length})
              </h2>
              {data.redemptions.length === 0 ? (
                <p className="text-sm text-[#A9B8C9]">لا توجد طلبات استبدال مسجلة.</p>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {data.redemptions.map((req, idx) => (
                    <div
                      key={req.id ?? idx}
                      className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="font-semibold text-sm text-white">
                          {req.reward_title || 'استبدال نقاط'} ·{' '}
                          <span className="font-mono-nums text-[#E8B84B]">{req.points} نقطة</span>
                        </div>
                        <div className="text-xs text-[#C4D0DE]" dir="ltr">
                          {req.user_email}{' '}
                          {req.account_details ? `· ${req.account_details}` : ''}
                        </div>
                        <div className="text-xs text-[#8094AB] font-mono-nums">
                          {new Date(req.created_at).toLocaleString('ar-EG')}
                        </div>
                      </div>

                      {req.status === 'pending' && req.id ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void runAdminAction(
                                () =>
                                  apiRequest(`/api/admin/redemptions/${req.id}/review`, {
                                    method: 'POST',
                                    body: { decision: 'approved' },
                                  }),
                                'تم قبول الطلب وخصم النقاط بأمان.'
                              )
                            }
                            className="min-h-[40px] px-3.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Check className="w-4 h-4" />
                            <span>قبول وخصم</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void runAdminAction(
                                () =>
                                  apiRequest(`/api/admin/redemptions/${req.id}/review`, {
                                    method: 'POST',
                                    body: { decision: 'rejected' },
                                  }),
                                'تم رفض طلب الاستبدال.'
                              )
                            }
                            className="min-h-[40px] px-3.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <X className="w-4 h-4" />
                            <span>رفض</span>
                          </button>
                        </div>
                      ) : (
                        <span
                          className={`text-xs font-semibold ${
                            req.status === 'approved' ? 'text-emerald-400' : 'text-red-400'
                          }`}
                        >
                          {req.status === 'approved' ? 'مقبول' : 'مرفوض'}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* SECTION 3: Rewards Catalog & Promo Codes */}
          {section === 'rewards_promos' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Rewards Management */}
              <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-white">إدارة المكافآت</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAdminAction(async () => {
                      await apiRequest('/api/admin/rewards', {
                        method: 'POST',
                        body: {
                          title: rewardTitle,
                          description: rewardDesc,
                          points_required: Number(rewardPoints),
                        },
                      });
                      setRewardTitle('');
                      setRewardDesc('');
                      setRewardPoints('100');
                    }, 'تمت إضافة المكافأة.');
                  }}
                  className="space-y-3"
                >
                  <input
                    type="text"
                    required
                    value={rewardTitle}
                    onChange={(e) => setRewardTitle(e.target.value)}
                    placeholder="اسم المكافأة (مثال: بطاقة هدايا)"
                    className="w-full h-11 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      min={1}
                      required
                      value={rewardPoints}
                      onChange={(e) => setRewardPoints(e.target.value)}
                      placeholder="النقاط المطلوبة"
                      className="h-11 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm font-mono-nums"
                    />
                    <input
                      type="text"
                      value={rewardDesc}
                      onChange={(e) => setRewardDesc(e.target.value)}
                      placeholder="وصف مختصر"
                      className="h-11 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-11 px-5 rounded-xl bg-[#E8B84B] hover:bg-[#D9A33A] text-[#241A08] font-bold text-sm"
                  >
                    إضافة مكافأة
                  </button>
                </form>

                <div className="divide-y divide-white/[0.06] pt-2">
                  {data.rewards.map((r) => (
                    <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-white">{r.title}</div>
                        <div className="text-xs text-[#A9B8C9] font-mono-nums">
                          {r.points_required} نقطة · {r.is_active ? 'مفعّلة' : 'موقوفة'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void runAdminAction(
                              () =>
                                apiRequest(`/api/admin/rewards/${r.id}`, {
                                  method: 'PATCH',
                                  body: { is_active: !r.is_active },
                                }),
                              'تم تحديث حالة المكافأة.'
                            )
                          }
                          className="min-h-[38px] px-3 rounded-lg bg-[#183451] text-xs text-white"
                        >
                          {r.is_active ? 'إيقاف' : 'تفعيل'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void runAdminAction(
                              () => apiRequest(`/api/admin/rewards/${r.id}`, { method: 'DELETE' }),
                              'تم حذف المكافأة.'
                            )
                          }
                          aria-label="حذف المكافأة"
                          className="min-h-[38px] px-2.5 rounded-lg bg-red-500/10 text-red-300"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Promo Codes Management */}
              <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-white">إدارة الرموز الترويجية</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAdminAction(async () => {
                      await apiRequest('/api/admin/promo-codes', {
                        method: 'POST',
                        body: {
                          code: promoCode,
                          reward_points: Number(promoPoints),
                          max_uses: Number(promoMaxUses),
                        },
                      });
                      setPromoCode('');
                    }, 'تم إنشاء الرمز الترويجي.');
                  }}
                  className="space-y-3"
                >
                  <input
                    type="text"
                    dir="ltr"
                    required
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="WELCOME2026"
                    className="w-full h-11 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm text-left font-mono-nums"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      min={1}
                      required
                      value={promoPoints}
                      onChange={(e) => setPromoPoints(e.target.value)}
                      placeholder="المكافأة (نقاط)"
                      className="h-11 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm font-mono-nums"
                    />
                    <input
                      type="number"
                      min={1}
                      required
                      value={promoMaxUses}
                      onChange={(e) => setPromoMaxUses(e.target.value)}
                      placeholder="الحد الأقصى للاستخدام"
                      className="h-11 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm font-mono-nums"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-11 px-5 rounded-xl bg-[#E8B84B] hover:bg-[#D9A33A] text-[#241A08] font-bold text-sm"
                  >
                    إنشاء رمز ترويجي
                  </button>
                </form>

                <div className="divide-y divide-white/[0.06] pt-2">
                  {data.promo_codes.map((p) => (
                    <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div dir="ltr" className="text-sm font-mono-nums font-bold text-[#E8B84B]">
                          {p.code}
                        </div>
                        <div className="text-xs text-[#A9B8C9] font-mono-nums">
                          +{p.reward_points} نقطة · الاستخدام: {p.uses_count}/{p.max_uses} ·{' '}
                          {p.is_active ? 'نشط' : 'موقوف'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          void runAdminAction(
                            () =>
                              apiRequest(`/api/admin/promo-codes/${p.id}`, {
                                method: 'PATCH',
                                body: { is_active: !p.is_active },
                              }),
                            'تم تحديث حالة الرمز.'
                          )
                        }
                        className="min-h-[38px] px-3 rounded-lg bg-[#183451] text-xs text-white"
                      >
                        {p.is_active ? 'إيقاف' : 'تفعيل'}
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* SECTION 4: Ads & Offerwall Settings */}
          {section === 'ads_offers' && (
            <div className="space-y-6">
              <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-white">إعدادات مشاهدة الإعلانات</h2>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runAdminAction(
                      () =>
                        apiRequest('/api/admin/ad-settings', {
                          method: 'PATCH',
                          body: {
                            reward_points: Number(adRewardPoints),
                            hourly_limit: Number(adHourlyLimit),
                            min_watch_seconds: Number(adMinSeconds),
                          },
                        }),
                      'تم حفظ إعدادات الإعلانات.'
                    );
                  }}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-3"
                >
                  <div>
                    <label className="block text-xs text-[#C4D0DE] mb-1">نقاط كل إعلان</label>
                    <input
                      type="number"
                      min={1}
                      value={adRewardPoints}
                      onChange={(e) => setAdRewardPoints(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm font-mono-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#C4D0DE] mb-1">الحد الأقصى في الساعة</label>
                    <input
                      type="number"
                      min={1}
                      value={adHourlyLimit}
                      onChange={(e) => setAdHourlyLimit(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm font-mono-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#C4D0DE] mb-1">أقل مدة مشاهدة (ثانية)</label>
                    <input
                      type="number"
                      min={5}
                      value={adMinSeconds}
                      onChange={(e) => setAdMinSeconds(e.target.value)}
                      className="w-full h-11 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm font-mono-nums"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      className="h-11 px-6 rounded-xl bg-[#E8B84B] hover:bg-[#D9A33A] text-[#241A08] font-bold text-sm"
                    >
                      حفظ إعدادات الإعلانات
                    </button>
                  </div>
                </form>
              </section>

              <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                  <Layers className="w-5 h-5 text-[#E8B84B]" />
                  <span>حالة شركات العروض وروابط Postback</span>
                </h2>

                <div className="divide-y divide-white/[0.06]">
                  {data.offerwalls.map((ow) => (
                    <div
                      key={ow.provider_key}
                      className="py-4 first:pt-0 last:pb-0 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="font-display font-bold text-white" dir="ltr">
                          {ow.display_name}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-[#8094AB]">
                          <span dir="ltr" className="truncate max-w-xs sm:max-w-md font-mono-nums">
                            {ow.postback_url}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopy(ow.provider_key, ow.postback_url)}
                            className="text-[#E8B84B] hover:underline inline-flex items-center gap-1 shrink-0"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>{copiedKey === ow.provider_key ? 'تم النسخ' : 'نسخ'}</span>
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {(['inactive', 'pending_review', 'approved'] as OfferwallStatus[]).map(
                          (st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                void runAdminAction(
                                  () =>
                                    apiRequest(`/api/admin/offerwalls/${ow.provider_key}`, {
                                      method: 'PATCH',
                                      body: { status: st },
                                    }),
                                  `تم تحديث حالة ${ow.display_name}.`
                                )
                              }
                              className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors ${
                                ow.status === st
                                  ? 'bg-[#E8B84B] text-[#241A08] font-bold'
                                  : 'bg-[#183451] text-[#C4D0DE] hover:text-white'
                              }`}
                            >
                              {st === 'inactive'
                                ? 'غير مفعّلة'
                                : st === 'pending_review'
                                ? 'قيد المراجعة'
                                : 'مقبولة'}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* SECTION 5: Users, Balances, Transactions & DB Migration */}
          {section === 'users_setup' && (
            <div className="space-y-6">
              <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                      <Database className="w-5 h-5 text-[#E8B84B]" />
                      <span>جاهزية الجداول والربط الخادمي</span>
                    </h2>
                    <p className="text-xs text-[#A9B8C9] mt-0.5">
                      تحقق من تفعيل الجداول التكميلية في Supabase عبر ملف schema_update.sql.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleLoadSql()}
                    className="min-h-[40px] px-4 rounded-xl bg-[#E8B84B] text-[#241A08] font-bold text-xs inline-flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedKey === 'sql' ? 'تم نسخ كود SQL' : 'نسخ كود تحديث SQL'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  {Object.entries(data.capabilities.schema_tables).map(([table, ready]) => (
                    <div
                      key={table}
                      className="p-3 rounded-xl bg-[#071426] border border-white/[0.06] flex items-center justify-between"
                    >
                      <span dir="ltr" className="font-mono-nums text-[#D7E0E9]">
                        {table}
                      </span>
                      <span className={ready ? 'text-emerald-400 font-semibold' : 'text-amber-300'}>
                        {ready ? 'جاهز' : 'غير مضاف'}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-white">
                  المستخدمون والأرصدة ({data.users.length})
                </h2>
                <div className="divide-y divide-white/[0.06]">
                  {data.users.map((u) => (
                    <div key={u.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div dir="ltr" className="text-sm font-medium text-white truncate">
                          {u.email}
                        </div>
                        <div className="text-xs text-[#8094AB] font-mono-nums">
                          {u.role} · إجمالي المكتسب: +{u.total_earned}
                        </div>
                      </div>
                      <div className="font-mono-nums text-sm font-bold text-[#E8B84B] shrink-0">
                        {u.balance.toLocaleString('en-US')} نقطة
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 space-y-4">
                <h2 className="font-display text-lg font-bold text-white">
                  أحدث حركات النقاط ({data.recent_transactions.length})
                </h2>
                <div className="divide-y divide-white/[0.06]">
                  {data.recent_transactions.map((tx, idx) => (
                    <div key={tx.id ?? idx} className="py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-sm text-white truncate">{tx.reason}</div>
                        <div className="text-xs text-[#8094AB] font-mono-nums truncate" dir="ltr">
                          {tx.user_email} · {new Date(tx.created_at).toLocaleString('ar-EG')}
                        </div>
                      </div>
                      <div
                        dir="ltr"
                        className={`font-mono-nums text-sm font-bold shrink-0 ${
                          Number(tx.amount) > 0 ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {Number(tx.amount) > 0 ? `+${tx.amount}` : tx.amount}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
