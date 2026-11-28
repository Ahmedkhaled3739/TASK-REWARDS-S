import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Send,
  ShieldAlert,
  X,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { TaskItem } from '../types';

interface TasksViewProps {
  tasks: TaskItem[];
  loading: boolean;
  onRefresh: () => Promise<void>;
}

export function TasksView({ tasks, loading, onRefresh }: TasksViewProps) {
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [proofText, setProofText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  function statusLabel(status?: TaskItem['submission_status']) {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>مكتملة ومعتمدة</span>
        </span>
      );
    }
    if (status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300">
          <Clock className="w-3.5 h-3.5" />
          <span>قيد المراجعة</span>
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400">
          <XCircle className="w-3.5 h-3.5" />
          <span>مرفوضة — أعد المحاولة</span>
        </span>
      );
    }
    return <span className="text-xs text-[#A9B8C9]">متاحة للتنفيذ</span>;
  }

  async function handleSubmitProof(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTask) return;
    setFeedback(null);
    if (proofText.trim().length < 3) {
      setFeedback({ type: 'error', text: 'يرجى كتابة تفاصيل إثبات تنفيذ المهمة.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/tasks/${selectedTask.id}/submit`,
        {
          method: 'POST',
          body: { proof_text: proofText.trim() },
        }
      );
      setFeedback({ type: 'success', text: res.message });
      setProofText('');
      await onRefresh();
      setTimeout(() => {
        setSelectedTask(null);
        setFeedback(null);
      }, 1200);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذر إرسال إثبات المهمة.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-white">المهام المتاحة</h1>
          <p className="text-sm text-[#A9B8C9] mt-0.5">
            لا تُضاف النقاط لمجرد الضغط؛ يتم التحقق من إتمام المهمة عبر الخادم أولاً.
          </p>
        </div>
        <div className="text-xs text-[#A9B8C9] font-mono-nums">
          المهام النشطة: {tasks.length}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-24 rounded-2xl bg-[#10233A] border border-white/[0.06] animate-pulse"
            />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-8 text-center">
          <p className="text-sm text-[#A9B8C9]">
            لا توجد مهام نشطة منشورة حاليًا. راجع هذا القسم لاحقًا أو أضف مهام من لوحة الإدارة.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tasks.map((task) => {
            const disabled =
              task.submission_status === 'pending' || task.submission_status === 'approved';
            return (
              <article
                key={task.id}
                className="rounded-2xl bg-[#10233A] border border-white/[0.08] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-display font-bold text-base sm:text-lg text-white leading-snug">
                      {task.title}
                    </h2>
                    <span className="font-mono-nums text-sm font-bold text-[#E8B84B] whitespace-nowrap shrink-0">
                      +{task.reward_points} نقطة
                    </span>
                  </div>

                  <p className="text-sm text-[#A9B8C9] leading-relaxed">
                    {task.description || 'أكمل المطلوب بدقة ثم أرسل إثبات التنفيذ للتحقق.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-3">
                  <div>{statusLabel(task.submission_status)}</div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setSelectedTask(task);
                      setProofText('');
                      setFeedback(null);
                    }}
                    className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                      disabled
                        ? 'bg-white/[0.06] text-[#8094AB] cursor-not-allowed'
                        : 'bg-[#E8B84B] hover:bg-[#D9A33A] text-[#241A08]'
                    }`}
                  >
                    {task.submission_status === 'approved'
                      ? 'تمت المكافأة'
                      : task.submission_status === 'pending'
                      ? 'بانتظار المراجعة'
                      : 'تنفيذ المهمة'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Task Verification Modal / Bottom Sheet */}
      {selectedTask && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-[#10233A] border-t sm:border border-white/10 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="w-10 h-1 bg-white/20 rounded-full mx-auto sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-white">
                  {selectedTask.title}
                </h3>
                <div className="text-xs text-[#E8B84B] font-mono-nums mt-0.5">
                  المكافأة عند التحقق: +{selectedTask.reward_points} نقطة
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTask(null)}
                aria-label="إغلاق"
                className="w-11 h-11 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] flex items-center justify-center text-[#A9B8C9]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-[#C4D0DE] leading-relaxed">
              {selectedTask.description || 'نفّذ المهمة المطلوبة ثم أرسل الإثبات للتحقق من صحتها.'}
            </p>

            {selectedTask.action_url && (
              <a
                href={selectedTask.action_url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-11 rounded-xl bg-[#183451] hover:bg-[#234361] border border-white/10 text-sm font-medium text-[#E8B84B] flex items-center justify-center gap-2 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>فتح رابط المهمة</span>
              </a>
            )}

            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#071426] border border-white/[0.06] text-xs text-[#A9B8C9] leading-relaxed">
              <ShieldAlert className="w-4 h-4 text-[#E8B84B] shrink-0 mt-0.5" />
              <span>
                يُرسل هذا النموذج طلب تحقق إلى الخادم، وتُضاف النقاط إلى محفظتك فقط بعد مراجعة وإثبات إتمام المهمة.
              </span>
            </div>

            <form onSubmit={handleSubmitProof} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#C4D0DE] mb-1.5">
                  تفاصيل إثبات الإتمام (اسم المستخدم / البريد / ملاحظة التحقق)
                </label>
                <textarea
                  rows={3}
                  value={proofText}
                  onChange={(e) => setProofText(e.target.value)}
                  placeholder="اكتب ما يثبت إتمامك للمهمة..."
                  className="w-full p-3.5 rounded-xl bg-[#071426] border border-white/10 text-white text-sm focus:outline-none focus:border-[#E8B84B]"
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
                className="w-full h-12 rounded-xl bg-[#E8B84B] hover:bg-[#D9A33A] text-[#241A08] font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'جارٍ الإرسال...' : 'إرسال للتحقق'}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
