
import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  RefreshCw,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { supabase } from '../lib/supabase';

import heroBackground from '../assets/images/rewards_hero_backdrop_1795792120418.jpg';
import emblem from '../assets/images/task_rewards_emblem_1795792119643.jpg';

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
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setNeedsConfirmation(false);

    const trimmedEmail = email.trim();

    if (!trimmedEmail || password.length < 6) {
      setFeedback({
        type: 'error',
        text: 'أدخل بريدًا إلكترونيًا صحيحًا وكلمة مرور لا تقل عن 6 أحرف.',
      });
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        const message = error.message.toLowerCase();

        const msg = message.includes('email not confirmed')
          ? 'يرجى تأكيد بريدك الإلكتروني أولاً عبر الرابط المرسل إليك.'
          : message.includes('invalid login')
          ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
          : error.message;

        if (message.includes('email not confirmed')) {
          setNeedsConfirmation(true);
        }

        setFeedback({ type: 'error', text: msg });
        return;
      }

      onAuthenticated(false);
    } catch {
      setFeedback({
        type: 'error',
        text: 'تعذر الاتصال بالخدمة. تحقق من اتصال الإنترنت وحاول مرة أخرى.',
      });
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
      setFeedback({
        type: 'error',
        text: 'أدخل بريدًا صحيحًا وكلمة مرور من 6 أحرف على الأقل.',
      });
      return;
    }

    if (password !== confirmPassword) {
      setFeedback({
        type: 'error',
        text: 'كلمتا المرور غير متطابقتين.',
      });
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
      setFeedback({
        type: 'error',
        text: 'تعذر إنشاء الحساب بسبب مشكلة في الاتصال. حاول مرة أخرى.',
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleResetRequest(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setFeedback({
        type: 'error',
        text: 'أدخل بريدك الإلكتروني أولاً.',
      });
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        trimmedEmail,
        {
          redirectTo: window.location.origin,
        }
      );

      if (error) {
        setFeedback({ type: 'error', text: error.message });
        return;
      }

      setFeedback({
        type: 'success',
        text: 'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'تعذر إرسال رابط الاستعادة. تحقق من اتصالك وحاول مرة أخرى.',
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdateRecoveredPassword(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (password.length < 6) {
      setFeedback({
        type: 'error',
        text: 'يجب أن تكون كلمة المرور الجديدة 6 أحرف على الأقل.',
      });
      return;
    }

    if (password !== confirmPassword) {
      setFeedback({
        type: 'error',
        text: 'كلمتا المرور غير متطابقتين.',
      });
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        setFeedback({ type: 'error', text: error.message });
        return;
      }

      setFeedback({
        type: 'success',
        text: 'تم تحديث كلمة المرور بنجاح.',
      });

      setTimeout(() => {
        onExitRecovery();
        onAuthenticated(false);
      }, 900);
    } catch {
      setFeedback({
        type: 'error',
        text: 'تعذر تحديث كلمة المرور. حاول مرة أخرى.',
      });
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
      setFeedback({
        type: 'error',
        text: 'تعذر بدء تسجيل الدخول عبر Google.',
      });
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
        options: {
          emailRedirectTo: window.location.origin,
        },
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
      setFeedback({
        type: 'error',
        text: 'تعذر إعادة إرسال رسالة التأكيد. حاول مرة أخرى.',
      });
    } finally {
      setResending(false);
    }
  }

  const inputClass =
    'w-full h-12 rounded-xl bg-[#071426] border border-white/10 px-4 text-white text-sm outline-none transition focus:border-[#E8B84B] focus:ring-2 focus:ring-[#E8B84B]/10';

  const labelClass =
    'block text-xs font-semibold text-[#C4D0DE] mb-2';

  return (
    <main className="relative isolate min-h-[100svh] overflow-x-hidden bg-[#071426] text-[#F5F7FA]">

      {/* Background */}
      <div className="fixed inset-0 -z-10">
        <img
          src={heroBackground}
          alt=""
          className="h-full w-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#071426]/95 via-[#071426]/90 to-[#10233A]/95" />
        <div className="absolute -top-32 -right-32 h-80 w-80 rounded-full bg-[#E8B84B]/10 blur-[100px]" />
        <div className="absolute -bottom-32 -left-32 h-80 w-80 rounded-full bg-blue-500/10 blur-[100px]" />
      </div>

      {/* Main Layout */}
      <div className="relative z-10 mx-auto flex min-h-[100svh] w-full max-w-7xl flex-col items-center justify-center gap-6 px-4 py-7 sm:px-6 lg:grid lg:grid-cols-2 lg:gap-12 lg:px-10 lg:py-12">

        {/* Brand Section */}
        <section className="flex w-full max-w-md flex-col justify-center lg:max-w-none lg:py-12">

          <div className="flex items-center justify-center gap-3 lg:justify-start">
            <img
              src={emblem}
              alt="شعار TASK REWARDS"
              className="h-14 w-14 rounded-2xl border border-[#E8B84B]/40 object-cover shadow-lg shadow-black/30"
            />

            <div>
              <h1
                className="font-display text-2xl font-extrabold tracking-wide text-white sm:text-3xl"
                dir="ltr"
              >
                TASK <span className="text-[#E8B84B]">REWARDS</span>
              </h1>
              <p className="mt-1 text-xs text-[#A9B8C9]">
                منصة المهام والمكافآت
              </p>
            </div>
          </div>

          <div className="mt-5 hidden text-center lg:mt-12 lg:block lg:text-right">
            <h2 className="font-display text-3xl font-extrabold leading-relaxed text-white xl:text-5xl">
              أنجز مهامك
              <br />
              واجمع مكافآتك
              <br />
              <span className="text-[#E8B84B]">
                في مكان واحد
              </span>
            </h2>

            <p className="mt-6 max-w-lg text-base leading-8 text-[#A9B8C9]">
              تابع نقاطك ومهامك وسجل معاملاتك من خلال منصة واحدة،
              مع حساب شخصي يحفظ تقدمك.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              {[
                'المهام اليومية',
                'المحفظة والنقاط',
                'العروض والمكافآت',
              ].map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-[#E8B84B]/20 bg-[#10233A]/80 px-4 py-2 text-xs text-[#E8B84B]"
                >
                  {item}
                </span>
              ))}
            </div>

            <div className="mt-12 flex items-center gap-2 text-xs text-[#8094AB]">
              <ShieldCheck className="h-4 w-4 text-[#E8B84B]" />
              <span>حماية الحساب عبر Supabase Auth</span>
            </div>
          </div>
        </section>

        {/* Authentication Card */}
        <section className="w-full max-w-md">

          <div className="overflow-hidden rounded-3xl border border-[#E8B84B]/20 bg-[#10233A]/95 p-5 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-8">

            {recoveryMode ? (
              <form
                onSubmit={handleUpdateRecoveredPassword}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-xl font-bold text-white">
                    تعيين كلمة مرور جديدة
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[#A9B8C9]">
                    أدخل كلمة المرور الجديدة لحفظها في حسابك.
                  </p>
                </div>

                <div>
                  <label className={labelClass}>
                    كلمة المرور الجديدة
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="6 أحرف على الأقل"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    تأكيد كلمة المرور
                  </label>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="أعد كتابة كلمة المرور"
                    className={inputClass}
                  />
                </div>

                <PasswordVisibility
                  showPassword={showPassword}
                  setShowPassword={setShowPassword}
                />

                {feedback && (
                  <FeedbackBox feedback={feedback} />
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="h-12 w-full rounded-xl bg-[#E8B84B] font-bold text-[#241A08] transition hover:bg-[#D9A33A] disabled:opacity-50"
                >
                  {loading ? 'جارٍ الحفظ...' : 'حفظ كلمة المرور الجديدة'}
                </button>

                <button
                  type="button"
                  onClick={onExitRecovery}
                  className="h-12 w-full rounded-xl border border-white/10 bg-white/5 text-sm text-[#C4D0DE] transition hover:bg-white/10"
                >
                  العودة لتسجيل الدخول
                </button>
              </form>
            ) : (
              <>
                <div className="mb-6 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E8B84B]/30 bg-[#E8B84B]/10">
                    <KeyRound className="h-6 w-6 text-[#E8B84B]" />
                  </div>

                  <h2 className="text-2xl font-extrabold text-white">
                    {mode === 'login'
                      ? 'مرحبًا بعودتك'
                      : mode === 'signup'
                      ? 'أنشئ حسابك'
                      : 'استعادة كلمة المرور'}
                  </h2>

                  <p className="mt-2 text-sm text-[#A9B8C9]">
                    {mode === 'login'
                      ? 'سجّل الدخول لمتابعة نقاطك ومكافآتك'
                      : mode === 'signup'
                      ? 'ابدأ رحلتك مع TASK REWARDS'
                      : 'سنرسل رابط الاستعادة إلى بريدك الإلكتروني'}
                  </p>
                </div>

                {mode !== 'reset' ? (
                  <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-white/[0.06] bg-[#071426] p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setFeedback(null);
                      }}
                      className={`h-11 rounded-lg text-sm font-bold transition ${
                        mode === 'login'
                          ? 'bg-[#E8B84B] text-[#241A08] shadow-lg'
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
                      className={`h-11 rounded-lg text-sm font-bold transition ${
                        mode === 'signup'
                          ? 'bg-[#E8B84B] text-[#241A08] shadow-lg'
                          : 'text-[#A9B8C9] hover:text-white'
                      }`}
                    >
                      إنشاء حساب
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setFeedback(null);
                    }}
                    className="mb-5 flex min-h-11 items-center gap-2 text-sm text-[#E8B84B] hover:text-white"
                  >
                    <ArrowRight className="h-4 w-4" />
                    العودة لتسجيل الدخول
                  </button>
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
                    <label htmlFor="auth-email" className={labelClass}>
                      البريد الإلكتروني
                    </label>

                    <div className="relative">
                      <Mail className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8094AB]" />

                      <input
                        id="auth-email"
                        type="email"
                        dir="ltr"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@example.com"
                        className={`${inputClass} pr-10 text-left`}
                      />
                    </div>
                  </div>

                  {mode !== 'reset' && (
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <label
                          htmlFor="auth-password"
                          className="text-xs font-semibold text-[#C4D0DE]"
                        >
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
                        <KeyRound className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8094AB]" />

                        <input
                          id="auth-password"
                          type={showPassword ? 'text' : 'password'}
                          dir="ltr"
                          required
                          minLength={6}
                          autoComplete={
                            mode === 'login'
                              ? 'current-password'
                              : 'new-password'
                          }
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className={`${inputClass} pr-10 pl-12 text-left`}
                        />

                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={
                            showPassword
                              ? 'إخفاء كلمة المرور'
                              : 'إظهار كلمة المرور'
                          }
                          className="absolute left-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-[#8094AB] hover:text-white"
                        >
                          {showPassword ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {mode === 'signup' && (
                    <div>
                      <label
                        htmlFor="auth-confirm-password"
                        className={labelClass}
                      >
                        تأكيد كلمة المرور
                      </label>

                      <input
                        id="auth-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        dir="ltr"
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        className={`${inputClass} text-left`}
                      />
                    </div>
                  )}

                  {feedback && <FeedbackBox feedback={feedback} />}

                  {needsConfirmation && (
                    <button
                      type="button"
                      onClick={handleResendConfirmation}
                      disabled={resending}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 text-xs font-semibold text-[#E8B84B] transition hover:bg-white/10 disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${
                          resending ? 'animate-spin' : ''
                        }`}
                      />
                      {resending
                        ? 'جارٍ الإرسال...'
                        : 'إعادة إرسال رسالة التأكيد'}
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="h-12 w-full rounded-xl bg-gradient-to-r from-[#E8B84B] to-[#D9A33A] font-extrabold text-[#241A08] shadow-lg shadow-[#E8B84B]/10 transition hover:brightness-110 disabled:opacity-50"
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
                      <div className="h-px flex-1 bg-white/10" />
                      <span>أو المتابعة باستخدام</span>
                      <div className="h-px flex-1 bg-white/10" />
                    </div>

                    <button
                      type="button"
                      onClick={handleGoogleLogin}
                      disabled={googleLoading}
                      className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-white/10 bg-[#071426] text-sm font-semibold text-white transition hover:border-[#E8B84B]/40 hover:bg-[#14243A] disabled:opacity-50"
                    >
                      <GoogleIcon />
                      <span>
                        {googleLoading
                          ? 'جارٍ التوجيه إلى Google...'
                          : 'تسجيل الدخول باستخدام Google'}
                      </span>
                    </button>
                  </>
                )}
              </>
            )}

            <div className="mt-6 border-t border-white/[0.07] pt-4 text-center">
              <p className="text-[11px] leading-6 text-[#8094AB]">
                TASK REWARDS
                <br />
                منصة المهام والمكافآت
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function FeedbackBox({
  feedback,
}: {
  feedback: { type: 'success' | 'error'; text: string };
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-xl border p-3 text-xs leading-6 ${
        feedback.type === 'error'
          ? 'border-red-500/30 bg-red-500/10 text-red-300'
          : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
      }`}
    >
      {feedback.text}
    </div>
  );
}

function PasswordVisibility({
  showPassword,
  setShowPassword,
}: {
  showPassword: boolean;
  setShowPassword: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  return (
    <button
      type="button"
      onClick={() => setShowPassword((value) => !value)}
      className="flex min-h-10 items-center gap-2 text-xs text-[#A9B8C9]"
    >
      {showPassword ? (
        <EyeOff className="h-4 w-4" />
      ) : (
        <Eye className="h-4 w-4" />
      )}
      {showPassword ? 'إخفاء كلمات المرور' : 'إظهار كلمات المرور'}
    </button>
  );
}

function GoogleIcon() {
  return (
    <svg
      viewBox="0 0 48 48"
      className="h-5 w-5 shrink-0"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11c-.5 2.5-1.9 4.6-4 6v5h6.5c3.8-3.5 6.1-8.6 6.1-14.7z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.4 0 10-1.8 13.4-4.8l-6.5-5c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.9v5.2C9.2 39.5 16 44 24 44z"
      />
      <path
        fill="#FBBC05"
        d="M12.6 27.7c-.4-1.2-.7-2.4-.7-3.7s.2-2.5.7-3.7v-5.2H5.9C4.5 17.9 3.7 20.9 3.7 24s.8 6.1 2.2 8.9l6.7-5.2z"
      />
      <path
        fill="#EA4335"
        d="M24 9.6c2.9 0 5.5 1 7.5 3l5.6-5.6C33.9 3.7 29.4 2 24 2 16 2 9.2 6.5 5.9 13.1l6.7 5.2C14.2 13.2 18.7 9.6 24 9.6z"
      />
    </svg>
  );
}
