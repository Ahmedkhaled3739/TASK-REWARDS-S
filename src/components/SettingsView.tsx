import React, { useState } from 'react';
import {
  Bell,
  FileText,
  Info,
  KeyRound,
  LogOut,
  Mail,
  Shield,
  Ticket,
  UserCheck,
  X,
  Trash2,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { supabase } from '../lib/supabase';
import type { UserSessionSummary } from '../types';

interface SettingsViewProps {
  user: UserSessionSummary;
  hasPublicCoupons: boolean;
  onRefreshAll: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function SettingsView({
  user,
  hasPublicCoupons,
  onRefreshAll,
  onSignOut,
}: SettingsViewProps) {
  const [promoCode, setPromoCode] = useState('');
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoFeedback, setPromoFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [pwFeedback, setPwFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [notifyEmail, setNotifyEmail] = useState(user.notify_email);
  const [notifyRedemptions, setNotifyRedemptions] = useState(user.notify_redemptions);
  const [savingNotify, setSavingNotify] = useState(false);

  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactLoading, setContactLoading] = useState(false);
  const [contactFeedback, setContactFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | null>(null);
  const [showDeleteAccountPage, setShowDeleteAccountPage] = useState(false);
  const [deleteConfirmed, setDeleteConfirmed] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState(false);

  if (showDeleteAccountPage) {
    return (
      <div className="max-w-2xl mx-auto space-y-5" dir="rtl">
        <button
          type="button"
          onClick={() => { setShowDeleteAccountPage(false); setDeleteConfirmed(false); setDeleteNotice(false); }}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#A9B8C9] hover:text-white transition-colors"
        >
          <ArrowRight className="w-4 h-4" /> العودة إلى الإعدادات
        </button>
        <section className="rounded-3xl border border-red-400/25 bg-[#10233A] p-6 sm:p-8 space-y-5 shadow-2xl shadow-black/20">
          <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-400/20 flex items-center justify-center">
            <Trash2 className="w-7 h-7 text-red-300" />
          </div>
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-extrabold text-white">حذف الحساب</h1>
            <p className="text-sm leading-7 text-[#C4D0DE]">هذه صفحة مخصصة لمراجعة خيار حذف الحساب. اقرأ التنبيه جيدًا قبل المتابعة.</p>
          </div>
          <div className="rounded-2xl border border-amber-300/20 bg-amber-400/10 p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[#E8B84B] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-[#F5D78E] text-sm">تنبيه مهم</p>
              <p className="text-xs leading-6 text-[#D7E0E9]">لن يتم حذف حسابك أو أي بيانات أو نقاط أو معاملات أو طلبات استبدال. زر التأكيد هنا تجريبي فقط ولا يتصل بأي وظيفة حذف.</p>
            </div>
          </div>
          <label className="flex items-start gap-3 rounded-xl border border-white/10 bg-[#071426]/60 p-4 cursor-pointer">
            <input type="checkbox" checked={deleteConfirmed} onChange={(e) => { setDeleteConfirmed(e.target.checked); setDeleteNotice(false); }} className="mt-1 h-4 w-4 accent-[#E8B84B]" />
            <span className="text-sm leading-6 text-[#D7E0E9]">أفهم أن هذا مجرد تأكيد تجريبي، وأن الضغط على الزر لن يحذف حسابي أو بياناتي.</span>
          </label>
          {deleteNotice && (
            <div role="status" className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm leading-6 text-emerald-200">تم تسجيل التأكيد التجريبي على الشاشة فقط. لم يتم حذف الحساب أو تغيير أي بيانات.</div>
          )}
          <div className="flex flex-col-reverse sm:flex-row gap-3">
            <button type="button" onClick={() => { setShowDeleteAccountPage(false); setDeleteConfirmed(false); setDeleteNotice(false); }} className="h-12 flex-1 rounded-xl border border-white/10 bg-[#183451] text-white font-bold text-sm hover:bg-[#234361] transition-colors">إلغاء والعودة</button>
            <button type="button" disabled={!deleteConfirmed} onClick={() => setDeleteNotice(true)} className="h-12 flex-1 rounded-xl bg-red-500/15 border border-red-400/30 text-red-200 font-bold text-sm disabled:opacity-40 disabled:cursor-not-allowed hover:bg-red-500/20 transition-colors">تأكيد تجريبي فقط</button>
          </div>
        </section>
      </div>
    );
  }

  async function handleRedeemPromo(e: React.FormEvent) {
    e.preventDefault();
    setPromoFeedback(null);
    if (!promoCode.trim()) {
      setPromoFeedback({ type: 'error', text: 'يرجى إدخال الرمز الترويجي.' });
      return;
    }
    setPromoLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/promo/redeem', {
        method: 'POST',
        body: { code: promoCode.trim() },
      });
      setPromoFeedback({ type: 'success', text: res.message });
      setPromoCode('');
      await onRefreshAll();
    } catch (err) {
      setPromoFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر تفعيل الرمز الترويجي.',
      });
    } finally {
      setPromoLoading(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwFeedback(null);
    if (newPassword.length < 6) {
      setPwFeedback({ type: 'error', text: 'يجب أن تكون كلمة المرور 6 أحرف على الأقل.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwFeedback({ type: 'error', text: 'كلمتا المرور غير متطابقتين.' });
      return;
    }
    setPwLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setPwFeedback({ type: 'error', text: error.message });
      } else {
        setPwFeedback({ type: 'success', text: 'تم تحديث كلمة المرور بنجاح.' });
        setNewPassword('');
        setConfirmPassword('');
      }
    } finally {
      setPwLoading(false);
    }
  }

  async function handleToggleNotify(nextEmail: boolean, nextRedeem: boolean) {
    setNotifyEmail(nextEmail);
    setNotifyRedemptions(nextRedeem);
    setSavingNotify(true);
    try {
      await apiRequest('/api/settings/notifications', {
        method: 'POST',
        body: {
          notify_email: nextEmail,
          notify_redemptions: nextRedeem,
        },
      });
    } finally {
      setSavingNotify(false);
    }
  }

  async function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault();
    setContactFeedback(null);
    setContactLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/contact', {
        method: 'POST',
        body: { subject: contactSubject, message: contactMessage },
      });
      setContactFeedback({ type: 'success', text: res.message });
      setContactSubject('');
      setContactMessage('');
    } catch (err) {
      setContactFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر إرسال رسالتك.',
      });
    } finally {
      setContactLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-bold text-white">الإعدادات</h1>
        <p className="text-sm text-[#A9B8C9] mt-0.5">
          إدارة حسابك، الرموز الترويجية، الإشعارات، ومعلومات التطبيق.
        </p>
      </div>

      {/* Promo Codes Section */}
      <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Ticket className="w-5 h-5 text-[#E8B84B]" />
              <span>الرموز الترويجية (Promo Codes)</span>
            </h2>
            <p className="text-sm text-[#A9B8C9] mt-1">
              {hasPublicCoupons
                ? 'أدخل الرمز الترويجي الصالح لإضافة المكافأة إلى محفظتك.'
                : 'لا توجد كوبونات متاحة حاليًا'}
            </p>
          </div>
        </div>

        <form onSubmit={handleRedeemPromo} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            dir="ltr"
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
            placeholder="أدخل الرمز الترويجي"
            className="flex-1 h-12 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm text-left font-mono-nums focus:outline-none focus:border-[#E8B84B]"
          />
          <button
            type="submit"
            disabled={promoLoading}
            className="h-12 px-6 rounded-xl bg-[#E8B84B] hover:bg-[#D9A33A] text-[#241A08] font-bold text-sm transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {promoLoading ? 'جارٍ التحقق...' : 'تفعيل'}
          </button>
        </form>

        {promoFeedback && (
          <div
            className={`text-sm p-3 rounded-xl border ${
              promoFeedback.type === 'error'
                ? 'bg-red-500/10 border-red-500/30 text-red-300'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
            }`}
          >
            {promoFeedback.text}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Account Details */}
        <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-[#E8B84B]" />
            <span>بيانات الحساب</span>
          </h2>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-2 py-2 border-b border-white/[0.06]">
              <span className="text-[#A9B8C9]">البريد الإلكتروني</span>
              <span dir="ltr" className="text-white font-medium truncate max-w-[220px]">
                {user.email}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 py-2 border-b border-white/[0.06]">
              <span className="text-[#A9B8C9]">معرّف الحساب</span>
              <span dir="ltr" className="font-mono-nums text-xs text-[#C4D0DE]">
                {user.id.slice(0, 14)}...
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 py-2">
              <span className="text-[#A9B8C9]">نوع الصلاحية</span>
              <span className="text-white font-medium">
                {user.is_admin ? 'مشرف / إدارة' : 'مستخدم'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => { setShowDeleteAccountPage(true); setDeleteConfirmed(false); setDeleteNotice(false); }}
            className="w-full h-12 rounded-xl bg-red-500/[0.06] hover:bg-red-500/10 border border-red-500/20 text-red-200 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>حذف الحساب</span>
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="w-full h-12 rounded-xl bg-[#183451] hover:bg-[#234361] border border-white/10 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج الآمن</span>
          </button>
        </section>

        {/* Change Password */}
        <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#E8B84B]" />
            <span>تغيير كلمة المرور</span>
          </h2>

          <form onSubmit={handleChangePassword} className="space-y-3">
            <div>
              <label className="block text-xs text-[#C4D0DE] mb-1">كلمة المرور الجديدة</label>
              <input
                type="password"
                dir="ltr"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="6 أحرف على الأقل"
                className="w-full h-11 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm text-left focus:outline-none focus:border-[#E8B84B]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C4D0DE] mb-1">تأكيد كلمة المرور</label>
              <input
                type="password"
                dir="ltr"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="أعد كتابة كلمة المرور"
                className="w-full h-11 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm text-left focus:outline-none focus:border-[#E8B84B]"
              />
            </div>

            {pwFeedback && (
              <div
                className={`text-xs p-3 rounded-xl border ${
                  pwFeedback.type === 'error'
                    ? 'bg-red-500/10 border-red-500/30 text-red-300'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                }`}
              >
                {pwFeedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={pwLoading}
              className="w-full h-11 rounded-xl bg-[#183451] hover:bg-[#234361] border border-white/10 text-white font-semibold text-sm transition-colors disabled:opacity-50"
            >
              {pwLoading ? 'جارٍ التحديث...' : 'حفظ كلمة المرور'}
            </button>
          </form>
        </section>

        {/* Notification Preferences */}
        <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#E8B84B]" />
              <span>إعدادات الإشعارات</span>
            </h2>
            {savingNotify && <span className="text-xs text-[#A9B8C9]">جارٍ الحفظ...</span>}
          </div>

          <div className="space-y-3">
            <label className="flex items-center justify-between gap-3 py-2 border-b border-white/[0.06] cursor-pointer">
              <div>
                <div className="text-sm font-medium text-white">إشعارات البريد الإلكتروني</div>
                <div className="text-xs text-[#8094AB]">
                  رسائل الترحيب وتنبيهات الحساب العامة
                </div>
              </div>
              <input
                type="checkbox"
                checked={notifyEmail}
                onChange={(e) => void handleToggleNotify(e.target.checked, notifyRedemptions)}
                className="w-5 h-5 accent-[#E8B84B]"
              />
            </label>

            <label className="flex items-center justify-between gap-3 py-2 cursor-pointer">
              <div>
                <div className="text-sm font-medium text-white">تنبيهات طلبات الاستبدال</div>
                <div className="text-xs text-[#8094AB]">
                  إشعار فوري عند تسجيل طلب الاستبدال أو قبوله أو رفضه
                </div>
              </div>
              <input
                type="checkbox"
                checked={notifyRedemptions}
                onChange={(e) => void handleToggleNotify(notifyEmail, e.target.checked)}
                className="w-5 h-5 accent-[#E8B84B]"
              />
            </label>
          </div>
        </section>

        {/* Contact Us */}
        <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
            <Mail className="w-5 h-5 text-[#E8B84B]" />
            <span>تواصل معنا</span>
          </h2>

          <form onSubmit={handleContactSubmit} className="space-y-3">
            <input
              type="text"
              value={contactSubject}
              onChange={(e) => setContactSubject(e.target.value)}
              placeholder="موضوع الرسالة"
              className="w-full h-11 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm focus:outline-none focus:border-[#E8B84B]"
            />
            <textarea
              rows={3}
              value={contactMessage}
              onChange={(e) => setContactMessage(e.target.value)}
              placeholder="اكتب استفسارك أو مشكلتك بالتفصيل..."
              className="w-full p-3.5 rounded-xl bg-[#071426] border border-white/10 text-white text-sm focus:outline-none focus:border-[#E8B84B]"
            />
            {contactFeedback && (
              <div
                className={`text-xs p-3 rounded-xl border ${
                  contactFeedback.type === 'error'
                    ? 'bg-red-500/10 border-red-500/30 text-red-300'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                }`}
              >
                {contactFeedback.text}
              </div>
            )}
            <button
              type="submit"
              disabled={contactLoading}
              className="w-full h-11 rounded-xl bg-[#183451] hover:bg-[#234361] border border-white/10 text-white font-semibold text-sm transition-colors disabled:opacity-50"
            >
              {contactLoading ? 'جارٍ الإرسال...' : 'إرسال الرسالة'}
            </button>
          </form>
        </section>
      </div>

      {/* App Info, Privacy Policy, Terms of Use */}
      <section className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <Info className="w-5 h-5 text-[#E8B84B] shrink-0 mt-0.5" />
          <div>
            <div className="font-display font-bold text-white text-base">معلومات التطبيق</div>
            <div className="text-xs text-[#A9B8C9] mt-0.5">
              TASK REWARDS — منصة عربية لإدارة المهام والمحفظة وطلبات الاستبدال عبر تحقق خادمي.
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setLegalModal('privacy')}
            className="min-h-[44px] px-4 rounded-xl bg-[#183451] hover:bg-[#234361] text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Shield className="w-3.5 h-3.5 text-[#E8B84B]" />
            <span>سياسة الخصوصية</span>
          </button>
          <button
            type="button"
            onClick={() => setLegalModal('terms')}
            className="min-h-[44px] px-4 rounded-xl bg-[#183451] hover:bg-[#234361] text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5 text-[#E8B84B]" />
            <span>شروط الاستخدام</span>
          </button>
        </div>
      </section>

      {/* Legal Policy Modal */}
      {legalModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-[#10233A] border-t sm:border border-white/10 rounded-t-3xl sm:rounded-2xl p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                {legalModal === 'privacy' ? 'سياسة الخصوصية — TASK REWARDS' : 'شروط الاستخدام — TASK REWARDS'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="إغلاق"
                className="w-11 h-11 rounded-xl bg-white/[0.05] flex items-center justify-center text-[#A9B8C9]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {legalModal === 'privacy' ? (
              <div className="space-y-3 text-sm text-[#C4D0DE] leading-relaxed">
                <p>
                  نجمع في TASK REWARDS فقط البيانات الضرورية لتشغيل حسابك، مثل البريد الإلكتروني وسجل المهام وحركات النقاط وطلبات الاستبدال.
                </p>
                <p>
                  تُحفظ كلمات المرور والمصادقة بأمان عبر Supabase Auth ولا تُخزن كنص صريح، كما تبقى مفاتيح الربط الحساسة على الخادم فقط.
                </p>
                <p>
                  لا نبيع بيانات المستخدمين لأطراف ثالثة، وتُستخدم بيانات التحقق فقط لمنع الاحتيال وتأكيد تنفيذ العروض والإعلانات.
                </p>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-[#C4D0DE] leading-relaxed">
                <p>
                  يُحظر استخدام أي أدوات آلية أو حسابات متعددة أو محاولة التلاعب بسجلات النقاط أو طلبات الاستبدال.
                </p>
                <p>
                  لا تُمنح نقاط المهام أو الإعلانات أو العروض إلا بعد اكتمال التحقق الفعلي عبر الخادم أو موافقة الإدارة.
                </p>
                <p>
                  تخضع جميع طلبات الاستبدال للمراجعة للتأكد من صحة الرصيد وعدم تكرار الطلبات قبل الاعتماد النهائي.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
