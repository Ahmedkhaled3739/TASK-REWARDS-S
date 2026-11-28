import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Mail, RefreshCw, ShieldCheck, ArrowRight } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface AuthScreenProps {
  recoveryMode: boolean;
  onExitRecovery: () => void;
  onAuthenticated: (isNewSignup?: boolean) => void;
}

type AuthTab = 'login' | 'signup' | 'reset';

export function AuthScreen({
  recoveryMode,
  onExitRecovery,
  onAuthenticated,
}: AuthScreenProps) {
  const [mode, setMode] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setNeedsConfirmation(false);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || password.length < 6) {
      setFeedback({ type: 'error', text: 'أدخل بريدًا إلكترونيًا صحيحًا وكلمة مرور لا تقل عن 6 أحرف.' });
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      if (error) {
        const msg = error.message.toLowerCase().includes('email not confirmed')
          ? 'يرجى تأكيد بريدك الإلكتروني أولاً عبر الرابط المرسل إليك.'
          : error.message.toLowerCase().includes('invalid login')
          ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
          : error.message;
        if (error.message.toLowerCase().includes('email not confirmed')) {
          setNeedsConfirmation(true);
        }
        setFeedback({ type: 'error', text: msg });
        return;
      }
      onAuthenticated(false);
    } catch {
      setFeedback({ type: 'error', text: 'تعذر الاتصال بالخدمة. تحقق من اتصال الإنترنت وحاول مرة أخرى.' });
    } finally {
      setLoading(false);
    }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setNeedsConfirmation(false);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || password.length < 6) {
      setFeedback({ type: 'error', text: 'أدخل بريدًا صحيحًا وكلمة مرور من 6 أحرف على الأقل.' });
      return;
    }
    if (password !== confirmPassword) {
      setFeedback({ type: 'error', text: 'كلمتا المرور غير متطابقتين.' });
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          emailRedirectTo: window.location.origin,
        },
      });
      if (error) {
        setFeedback({ type: 'error', text: error.message });
        return;
      }
      if (data.session) {
        onAuthenticated(true);
      } else {
        setNeedsConfirmation(true);
        setFeedback({
          type: 'success',
          text: 'تم إنشاء الحساب بنجاح. افحص بريدك الإلكتروني واضغط على رابط التأكيد لتفعيل الحساب.',
        });
      }
    } catch {
      setFeedback({ type: 'error', text: 'تعذر إنشاء الحساب بسبب مشكلة في الاتصال. حاول مرة أخرى.' });
    } finally {
      setLoading(false);
    }
  }

  async function handleResetRequest(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFeedback({ type: 'error', text: 'أدخل بريدك الإلكتروني أولاً.' });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo: window.location.origin,
      });
      if (error) {
        setFeedback({ type: 'error', text: error.message });
        return;
      }
      setFeedback({
        type: 'success',
        text: 'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.',
      });
    } catch {
      setFeedback({ type: 'error', text: 'تعذر إرسال رابط الاستعادة. تحقق من اتصالك وحاول مرة أخرى.' });
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdateRecoveredPassword(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (password.length < 6) {
      setFeedback({ type: 'error', text: 'يجب أن تكون كلمة المرور الجديدة 6 أحرف على الأقل.' });
      return;
    }
    if (password !== confirmPassword) {
      setFeedback({ type: 'error', text: 'كلمتا المرور غير متطابقتين.' });
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setFeedback({ type: 'error', text: error.message });
        return;
      }
      setFeedback({ type: 'success', text: 'تم تحديث كلمة المرور بنجاح.' });
      setTimeout(() => {
        onExitRecovery();
        onAuthenticated(false);
      }, 900);
    } catch {
      setFeedback({ type: 'error', text: 'تعذر تحديث كلمة المرور. حاول مرة أخرى.' });
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setFeedback(null);
    setGoogleLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      });
      if (error) {
        setFeedback({
          type: 'error',
          text: `تعذر تسجيل الدخول عبر Google: ${error.message}`,
        });
        setGoogleLoading(false);
      }
    } catch {
      setFeedback({ type: 'error', text: 'تعذر بدء تسجيل الدخول عبر Google.' });
      setGoogleLoading(false);
    }
  }

  async function handleResendConfirmation() {
    if (!email.trim()) return;
    setResending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) {
        setFeedback({ type: 'error', text: error.message });
      } else {
        setFeedback({
          type: 'success',
          text: 'تمت إعادة إرسال رسالة تأكيد البريد الإلكتروني.',
        });
      }
    } catch {
      setFeedback({ type: 'error', text: 'تعذر إعادة إرسال رسالة التأكيد. حاول مرة أخرى.' });
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#071426] text-[#F5F7FA] flex flex-col lg:grid lg:grid-cols-12">
      {/* Visual Brand Column (Desktop full height / Mobile compact header) */}
      <div className="lg:col-span-6 relative overflow-hidden bg-[#0D2037] border-b lg:border-b-0 lg:border-l border-white/[0.08] flex flex-col justify-between p-6 lg:p-12">
        <img
          src="/src/assets/images/rewards_hero_backdrop_1795792120418.jpg"
          alt="خلفية TASK REWARDS"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#071426] via-[#071426]/60 to-transparent pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3.5">
          <img
            src="/src/assets/images/task_rewards_emblem_1795792119643.jpg"
            alt="شعار TASK REWARDS"
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-xl object-cover border border-[#E8B84B]/30"
          />
          <div>
            <div className="font-display font-extrabold text-xl tracking-wide text-white" dir="ltr">
              TASK <span className="text-[#E8B84B]">REWARDS</span>
            </div>
            <div className="text-xs text-[#A9B8C9]">منصة المهام والمكافآت الموثقة</div>
          </div>
        </div>

        <div className="relative z-10 my-6 lg:my-0 max-w-lg">
          <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold leading-snug text-white [text-wrap:balance]">
            أنجز المهام اليومية وتابع رصيدك واستبدل نقاطك بأمان
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#C4D0DE] leading-relaxed">
            حساب واحد يحفظ جميع نقاطك وسجل معاملاتك وطلبات الاستبدال عبر قاعدة بيانات موثقة والتحقق من الخادم.
          </p>

          <div className="mt-6 hidden sm:flex items-center gap-3 text-xs text-[#A9B8C9]">
            <span>تحقق خادمي للنقاط</span>
            <span aria-hidden="true">·</span>
            <span>سجل معاملات شفاف</span>
            <span aria-hidden="true">·</span>
            <span>تأكيد البريد الإلكتروني</span>
          </div>
        </div>

        <div className="relative z-10 hidden lg:flex items-center gap-2 text-xs text-[#8094AB]">
          <ShieldCheck className="w-4 h-4 text-[#E8B84B]" />
          <span>حماية الجلسات والبيانات عبر Supabase Auth</span>
        </div>
      </div>

      {/* Form Column */}
      <div className="lg:col-span-6 flex items-center justify-center p-5 sm:p-8 lg:p-12">
        <div className="w-full max-w-md bg-[#10233A] border border-white/[0.08] rounded-2xl p-6 sm:p-8">
          {recoveryMode ? (
            <form onSubmit={handleUpdateRecoveredPassword} className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-bold text-white">تعيين كلمة مرور جديدة</h2>
                <p className="text-sm text-[#A9B8C9] mt-1">
                  أدخل كلمة المرور الجديدة لحفظها في حسابك.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C4D0DE] mb-1.5">
                  كلمة المرور الجديدة
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="6 أحرف على الأقل"
                  className="w-full h-12 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm focus:outline-none focus:border-[#E8B84B]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#C4D0DE] mb-1.5">
                  تأكيد كلمة المرور
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="أعد كتابة كلمة المرور"
                  className="w-full h-12 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm focus:outline-none focus:border-[#E8B84B]"
                />
              </div>

              {feedback && (
                <div
                  className={`text-sm p-3 rounded-xl border ${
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
                disabled={loading}
                className="w-full h-12 rounded-xl bg-[#E8B84B] hover:bg-[#D9A33A] text-[#241A08] font-bold text-sm transition-colors disabled:opacity-50"
              >
                {loading ? 'جارٍ الحفظ...' : 'حفظ كلمة المرور الجديدة'}
              </button>

              <button
                type="button"
                onClick={onExitRecovery}
                className="w-full h-11 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-[#C4D0DE] text-sm transition-colors"
              >
                العودة لتسجيل الدخول
              </button>
            </form>
          ) : (
            <>
              {/* Segmented Auth Mode Switch */}
              {mode !== 'reset' ? (
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#071426] rounded-xl border border-white/[0.06] mb-6">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setFeedback(null);
                    }}
                    className={`h-11 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                      mode === 'login'
                        ? 'bg-[#183451] text-[#E8B84B]'
                        : 'text-[#A9B8C9] hover:text-white'
                    }`}
                  >
                    تسجيل الدخول
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setFeedback(null);
                    }}
                    className={`h-11 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                      mode === 'signup'
                        ? 'bg-[#183451] text-[#E8B84B]'
                        : 'text-[#A9B8C9] hover:text-white'
                    }`}
                  >
                    إنشاء حساب
                  </button>
                </div>
              ) : (
                <div className="mb-6">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setFeedback(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-[#A9B8C9] hover:text-white min-h-[44px]"
                  >
                    <ArrowRight className="w-4 h-4" />
                    <span>العودة إلى تسجيل الدخول</span>
                  </button>
                  <h2 className="font-display text-xl font-bold text-white">استعادة كلمة المرور</h2>
                  <p className="text-xs text-[#A9B8C9] mt-1">
                    سنرسل رابط إعادة تعيين كلمة المرور إلى بريدك المسجل.
                  </p>
                </div>
              )}

              <form
                onSubmit={
                  mode === 'login'
                    ? handleLogin
                    : mode === 'signup'
                    ? handleSignUp
                    : handleResetRequest
                }
                className="space-y-4"
              >
                <div>
                  <label htmlFor="auth-email" className="block text-xs font-medium text-[#C4D0DE] mb-1.5">
                    البريد الإلكتروني
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#8094AB] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-email"
                      type="email"
                      dir="ltr"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full h-12 pr-10 pl-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm text-left focus:outline-none focus:border-[#E8B84B]"
                    />
                  </div>
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="auth-password" className="text-xs font-medium text-[#C4D0DE]">
                        كلمة المرور
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('reset');
                            setFeedback(null);
                          }}
                          className="text-xs text-[#E8B84B] hover:underline"
                        >
                          نسيت كلمة المرور؟
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#8094AB] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        required
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-12 pr-10 pl-11 rounded-xl bg-[#071426] border border-white/10 text-white text-sm text-left focus:outline-none focus:border-[#E8B84B]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                        className="absolute left-1.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[#8094AB] hover:text-white"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {mode === 'signup' && (
                  <div>
                    <label
                      htmlFor="auth-confirm-password"
                      className="block text-xs font-medium text-[#C4D0DE] mb-1.5"
                    >
                      تأكيد كلمة المرور
                    </label>
                    <input
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-12 px-4 rounded-xl bg-[#071426] border border-white/10 text-white text-sm text-left focus:outline-none focus:border-[#E8B84B]"
                    />
                  </div>
                )}

                {feedback && (
                  <div
                    role="status"
                    aria-live="polite"
                    className={`text-xs sm:text-sm p-3.5 rounded-xl border leading-relaxed ${
                      feedback.type === 'error'
                        ? 'bg-red-500/10 border-red-500/30 text-red-300'
                        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}

                {needsConfirmation && (
                  <button
                    type="button"
                    onClick={handleResendConfirmation}
                    disabled={resending}
                    className="w-full h-11 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-[#E8B84B] flex items-center justify-center gap-2 transition-colors"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                    <span>{resending ? 'جارٍ الإرسال...' : 'إعادة إرسال رسالة تأكيد البريد'}</span>
                  </button>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full h-12 rounded-xl bg-[#E8B84B] hover:bg-[#D9A33A] text-[#241A08] font-bold text-sm transition-colors disabled:opacity-50"
                >
                  {loading
                    ? 'يرجى الانتظار...'
                    : mode === 'login'
                    ? 'تسجيل الدخول'
                    : mode === 'signup'
                    ? 'إنشاء حساب جديد'
                    : 'إرسال رابط الاستعادة'}
                </button>
              </form>

              {mode !== 'reset' && (
                <>
                  <div className="my-5 flex items-center gap-3 text-xs text-[#8094AB]">
                    <div className="h-px flex-1 bg-white/[0.08]" />
                    <span>أو المتابعة باستخدام</span>
                    <div className="h-px flex-1 bg-white/[0.08]" />
                  </div>

                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={googleLoading}
                    className="w-full h-12 rounded-xl bg-[#1B1730] hover:bg-[#241F3F] border border-white/10 text-white text-sm font-medium flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
                      />
                    </svg>
                    <span>
                      {googleLoading ? 'جارٍ التوجيه إلى Google...' : 'تسجيل الدخول باستخدام Google'}
                    </span>
                  </button>
                </>
              )}
            </>
          )}
          <p className="mt-6 text-center text-[11px] leading-relaxed text-[#8094AB]">
            سجّل الدخول للوصول إلى حسابك ومتابعة نقاطك ومكافآتك.
          </p>
        </div>
      </div>
    </div>
  );
}
