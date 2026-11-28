import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { createClient } from '@supabase/supabase-js';
import type { SupabaseClient, User } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.VITE_SUPABASE_URL ||
  'https://nnlfmufjtqxqglfavitv.supabase.co';
const SUPABASE_PUBLISHABLE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_XRAZa5YUOVXpJGO4KvITrA_4uSir2y6';
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

const EPHEMERAL_AD_HMAC_SECRET = crypto.randomBytes(32).toString('hex');

const supabaseAdmin: SupabaseClient | null = SUPABASE_SERVICE_ROLE_KEY
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  : null;

function createUserClient(accessToken: string): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

interface AuthenticatedRequest extends Request {
  authUser?: User;
  accessToken?: string;
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

async function verifySupabaseJwt(token: string): Promise<User | null> {
  try {
    if (supabaseAdmin) {
      const { data, error } = await supabaseAdmin.auth.getUser(token);
      if (!error && data.user) return data.user;
    }

    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) return null;
    const user = (await res.json()) as User;
    return user && user.id ? user : null;
  } catch {
    return null;
  }
}

async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'يجب تسجيل الدخول أولاً.' });
    return;
  }
  const user = await verifySupabaseJwt(token);
  if (!user) {
    res.status(401).json({ error: 'انتهت صلاحية الجلسة أو الرمز غير صالح.' });
    return;
  }
  req.authUser = user;
  req.accessToken = token;
  next();
}

function getConfiguredAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

async function isUserAdmin(user: User, accessToken: string): Promise<boolean> {
  const email = (user.email || '').toLowerCase();
  const envAdmins = getConfiguredAdminEmails();
  if (email && envAdmins.includes(email)) {
    return true;
  }

  try {
    const db = supabaseAdmin || createUserClient(accessToken);
    const { data } = await db
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();
    if (data && typeof data.role === 'string' && data.role.toLowerCase() === 'admin') {
      return true;
    }
  } catch {
    // Ignore if profiles row or role column doesn't exist yet
  }
  return false;
}

async function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  await requireAuth(req, res, async () => {
    if (!req.authUser || !req.accessToken) return;
    const allowed = await isUserAdmin(req.authUser, req.accessToken);
    if (!allowed) {
      res.status(403).json({ error: 'غير مصرح لك بالوصول إلى لوحة الإدارة.' });
      return;
    }
    next();
  });
}

async function checkTableExists(tableName: string): Promise<boolean> {
  try {
    const client =
      supabaseAdmin || createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    const { error, status } = await client.from(tableName).select('*').limit(1);
    if (!error) return true;
    if (
      status === 404 ||
      error.code === 'PGRST205' ||
      error.message?.includes('Could not find the table')
    ) {
      return false;
    }
    // 401 / 42501 permission denied means the table DOES exist (RLS protected)
    return true;
  } catch {
    return false;
  }
}

async function getSystemCapabilities() {
  const [rewards, task_submissions, ad_views, promo_codes, offerwall_providers, app_settings] =
    await Promise.all([
      checkTableExists('rewards'),
      checkTableExists('task_submissions'),
      checkTableExists('ad_views'),
      checkTableExists('promo_codes'),
      checkTableExists('offerwall_providers'),
      checkTableExists('app_settings'),
    ]);

  return {
    service_role_configured: Boolean(supabaseAdmin),
    email_configured: Boolean((process.env.RESEND_API_KEY || '').trim()),
    ad_network_configured: Boolean((process.env.AD_VAST_TAG_URL || '').trim()),
    schema_tables: {
      rewards,
      task_submissions,
      ad_views,
      promo_codes,
      offerwall_providers,
      app_settings,
    },
  };
}

async function computeUserWalletStats(db: SupabaseClient, userId: string) {
  const { data, error } = await db
    .from('point_transactions')
    .select('amount')
    .eq('user_id', userId);

  if (error) {
    throw new Error(error.message);
  }

  let balance = 0;
  let total_earned = 0;
  let total_redeemed = 0;
  for (const row of data || []) {
    const amt = Number(row.amount || 0);
    balance += amt;
    if (amt > 0) total_earned += amt;
    if (amt < 0) total_redeemed += Math.abs(amt);
  }

  return { balance, total_earned, total_redeemed };
}

async function getAdsConfig() {
  const defaults = { reward_points: 2, hourly_limit: 2, min_watch_seconds: 15 };
  try {
    const db = supabaseAdmin || createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    const { data, error } = await db
      .from('app_settings')
      .select('value')
      .eq('key', 'ads_config')
      .maybeSingle();
    if (!error && data?.value && typeof data.value === 'object') {
      const v = data.value as Record<string, unknown>;
      return {
        reward_points: Math.max(1, Number(v.reward_points ?? defaults.reward_points)),
        hourly_limit: Math.max(1, Number(v.hourly_limit ?? defaults.hourly_limit)),
        min_watch_seconds: Math.max(5, Number(v.min_watch_seconds ?? defaults.min_watch_seconds)),
      };
    }
  } catch {
    // Fallback to defaults if app_settings isn't created yet
  }
  return defaults;
}

interface EmailResult {
  sent: boolean;
  reason?: string;
}

async function sendTaskRewardsEmail(params: {
  to: string;
  subject: string;
  title: string;
  bodyLines: string[];
}): Promise<EmailResult> {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey) {
    return {
      sent: false,
      reason: 'مزود البريد الإلكتروني (RESEND_API_KEY) غير مهيأ على الخادم بعد.',
    };
  }

  const from = (process.env.EMAIL_FROM || 'TASK REWARDS <onboarding@resend.dev>').trim();
  const safeLines = params.bodyLines
    .map((line) => `<p style="margin:0 0 12px;color:#d8d2ea;line-height:1.7;">${escapeHtml(line)}</p>`)
    .join('');

  const html = `
    <div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;background:#0b0914;color:#f7f4ff;padding:28px;">
      <div style="max-width:540px;margin:0 auto;background:#151226;border:1px solid #2b2447;border-radius:16px;padding:24px;">
        <div style="font-size:18px;font-weight:800;color:#f5c451;margin-bottom:16px;">TASK REWARDS</div>
        <h2 style="margin:0 0 14px;font-size:20px;color:#ffffff;">${escapeHtml(params.title)}</h2>
        ${safeLines}
        <hr style="border:0;border-top:1px solid #2b2447;margin:20px 0;" />
        <p style="margin:0;font-size:12px;color:#8e86aa;">رسالة تلقائية من منصة TASK REWARDS.</p>
      </div>
    </div>
  `;

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        html,
      }),
    });
    if (!resp.ok) {
      const errTxt = await resp.text();
      return { sent: false, reason: `فشل إرسال البريد: ${errTxt.slice(0, 120)}` };
    }
    return { sent: true };
  } catch (err) {
    return { sent: false, reason: err instanceof Error ? err.message : 'خطأ في إرسال البريد' };
  }
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signAdSession(nonce: string, userId: string): string {
  const secret = (process.env.AD_SSV_SECRET || '').trim() || EPHEMERAL_AD_HMAC_SECRET;
  return crypto.createHmac('sha256', secret).update(`${nonce}:${userId}`).digest('hex');
}

function getBaseUrl(req: Request): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string) || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // --- Health & System Capabilities ---
  app.get('/api/system/status', async (_req: Request, res: Response) => {
    const capabilities = await getSystemCapabilities();
    res.json({ ok: true, capabilities });
  });

  // --- Authenticated User Summary ---
  app.get('/api/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const db = supabaseAdmin || createUserClient(req.accessToken!);
      const wallet = await computeUserWalletStats(db, user.id);
      const isAdmin = await isUserAdmin(user, req.accessToken!);

      let notifyEmail = true;
      let notifyRedemptions = true;

      try {
        const { data: profile } = await db
          .from('profiles')
          .select('notify_email, notify_redemptions, email')
          .eq('id', user.id)
          .maybeSingle();

        if (profile) {
          if (typeof profile.notify_email === 'boolean') notifyEmail = profile.notify_email;
          if (typeof profile.notify_redemptions === 'boolean')
            notifyRedemptions = profile.notify_redemptions;
        } else if (supabaseAdmin && user.email) {
          await supabaseAdmin
            .from('profiles')
            .upsert({ id: user.id, email: user.email }, { onConflict: 'id' });
        }
      } catch {
        // profiles columns might not be extended yet
      }

      const capabilities = await getSystemCapabilities();

      res.json({
        user: {
          id: user.id,
          email: user.email || '',
          created_at: user.created_at,
          is_admin: isAdmin,
          balance: wallet.balance,
          total_earned: wallet.total_earned,
          total_redeemed: wallet.total_redeemed,
          notify_email: notifyEmail,
          notify_redemptions: notifyRedemptions,
        },
        capabilities,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر تحميل بيانات الحساب.',
      });
    }
  });

  // --- Welcome Email Trigger (after signup) ---
  app.post('/api/auth/welcome', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (!user.email) {
      res.status(400).json({ error: 'البريد الإلكتروني غير متوفر.' });
      return;
    }
    const result = await sendTaskRewardsEmail({
      to: user.email,
      subject: 'مرحبًا بك في TASK REWARDS',
      title: 'أهلاً بك في منصة TASK REWARDS',
      bodyLines: [
        'تم تسجيل حسابك بنجاح في TASK REWARDS.',
        'يمكنك الآن متابعة المهام المتاحة، مشاهدة الإعلانات عند تفعيلها، ومتابعة رصيدك واستبدال نقاطك من المحفظة.',
      ],
    });
    res.json(result);
  });

  // --- Tasks List (with user submission state) ---
  app.get('/api/tasks', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const db = supabaseAdmin || createUserClient(req.accessToken!);
      const { data: tasks, error } = await db
        .from('tasks')
        .select('*')
        .eq('is_active', true)
        .order('id', { ascending: true });

      if (error) {
        res.status(500).json({ error: error.message });
        return;
      }

      const submissionsMap = new Map<number, { status: string; admin_note: string | null }>();
      const hasSubmissions = await checkTableExists('task_submissions');
      if (hasSubmissions) {
        const { data: subs } = await db
          .from('task_submissions')
          .select('task_id, status, admin_note')
          .eq('user_id', user.id);
        for (const s of subs || []) {
          submissionsMap.set(Number(s.task_id), {
            status: s.status,
            admin_note: s.admin_note || null,
          });
        }
      }

      const enriched = (tasks || []).map((t) => {
        const sub = submissionsMap.get(Number(t.id));
        return {
          ...t,
          submission_status: sub?.status || 'none',
          submission_note: sub?.admin_note || null,
        };
      });

      res.json({ tasks: enriched, submissions_supported: hasSubmissions });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر تحميل المهام.',
      });
    }
  });

  // --- Submit Task Proof for Server Verification (NEVER awards points on click) ---
  app.post('/api/tasks/:id/submit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const taskId = Number(req.params.id);
      const proofText = String(req.body?.proof_text || '').trim();
      if (!Number.isInteger(taskId) || taskId <= 0) {
        res.status(400).json({ error: 'معرّف المهمة غير صالح.' });
        return;
      }
      if (proofText.length < 3) {
        res.status(400).json({ error: 'يرجى إدخال تفاصيل إثبات تنفيذ المهمة قبل الإرسال.' });
        return;
      }
      if (!supabaseAdmin) {
        res.status(503).json({
          error: 'يتطلب التحقق من المهام إعداد SUPABASE_SERVICE_ROLE_KEY على الخادم أولاً.',
        });
        return;
      }
      const hasSubmissions = await checkTableExists('task_submissions');
      if (!hasSubmissions) {
        res.status(503).json({
          error: 'جدول task_submissions غير موجود بعد في قاعدة البيانات. نفّذ ملف supabase/schema_update.sql أولاً.',
        });
        return;
      }

      const { data: task, error: taskErr } = await supabaseAdmin
        .from('tasks')
        .select('id, title, is_active')
        .eq('id', taskId)
        .maybeSingle();

      if (taskErr || !task || !task.is_active) {
        res.status(404).json({ error: 'المهمة غير متاحة حاليًا.' });
        return;
      }

      const { data: existing } = await supabaseAdmin
        .from('task_submissions')
        .select('id, status')
        .eq('task_id', taskId)
        .eq('user_id', req.authUser!.id)
        .in('status', ['pending', 'approved'])
        .maybeSingle();

      if (existing) {
        res.status(409).json({
          error:
            existing.status === 'approved'
              ? 'تم التحقق من هذه المهمة ومنح نقاطها مسبقًا.'
              : 'طلب التحقق من هذه المهمة قيد المراجعة بالفعل.',
        });
        return;
      }

      const { data: inserted, error: insertErr } = await supabaseAdmin
        .from('task_submissions')
        .insert({
          task_id: taskId,
          user_id: req.authUser!.id,
          proof_text: proofText.slice(0, 500),
          status: 'pending',
        })
        .select()
        .single();

      if (insertErr) {
        res.status(500).json({ error: insertErr.message });
        return;
      }

      res.json({
        submission: inserted,
        message: 'تم إرسال إثبات المهمة للمراجعة. ستُضاف النقاط فور التحقق من الإتمام.',
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر إرسال طلب التحقق من المهمة.',
      });
    }
  });

  // --- Rewarded Ads Status ---
  app.get('/api/ads/status', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const cfg = await getAdsConfig();
      const adNetworkUrl = (process.env.AD_VAST_TAG_URL || '').trim();
      const schemaReady = await checkTableExists('ad_views');

      let viewsLastHour = 0;
      let nextAvailableAt: string | null = null;

      if (schemaReady) {
        const db = supabaseAdmin || createUserClient(req.accessToken!);
        const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
        const { data: views } = await db
          .from('ad_views')
          .select('completed_at')
          .eq('user_id', req.authUser!.id)
          .eq('status', 'completed')
          .gte('completed_at', oneHourAgo)
          .order('completed_at', { ascending: true });

        viewsLastHour = (views || []).length;
        if (viewsLastHour >= cfg.hourly_limit && views && views[0]?.completed_at) {
          const oldestMs = new Date(views[0].completed_at).getTime();
          nextAvailableAt = new Date(oldestMs + 60 * 60 * 1000).toISOString();
        }
      }

      res.json({
        reward_points: cfg.reward_points,
        hourly_limit: cfg.hourly_limit,
        min_watch_seconds: cfg.min_watch_seconds,
        views_last_hour: viewsLastHour,
        remaining_this_hour: Math.max(0, cfg.hourly_limit - viewsLastHour),
        next_available_at: nextAvailableAt,
        ad_network_configured: Boolean(adNetworkUrl),
        ad_provider_name: adNetworkUrl ? 'VAST / Server-Verified Video Network' : null,
        schema_ready: schemaReady,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر تحميل حالة الإعلانات.',
      });
    }
  });

  // --- Start Rewarded Ad Session (Real network required — never fakes an ad) ---
  app.post('/api/ads/start', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const adNetworkUrl = (process.env.AD_VAST_TAG_URL || '').trim();
      if (!adNetworkUrl) {
        res.status(503).json({
          error:
            'لم يتم ربط شبكة إعلانات فيديو حقيقية بعد (AD_VAST_TAG_URL). لا يتم عرض إعلانات وهمية.',
        });
        return;
      }
      if (!supabaseAdmin) {
        res.status(503).json({
          error: 'يتطلب التحقق من الإعلانات إعداد SUPABASE_SERVICE_ROLE_KEY على الخادم.',
        });
        return;
      }
      const schemaReady = await checkTableExists('ad_views');
      if (!schemaReady) {
        res.status(503).json({
          error: 'جدول ad_views غير موجود بعد. نفّذ ملف supabase/schema_update.sql أولاً.',
        });
        return;
      }

      const cfg = await getAdsConfig();
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const { data: recentViews } = await supabaseAdmin
        .from('ad_views')
        .select('completed_at')
        .eq('user_id', req.authUser!.id)
        .eq('status', 'completed')
        .gte('completed_at', oneHourAgo)
        .order('completed_at', { ascending: true });

      if ((recentViews || []).length >= cfg.hourly_limit) {
        const oldestMs = new Date(recentViews![0].completed_at).getTime();
        res.status(429).json({
          error: 'لقد وصلت إلى الحد الأقصى لمشاهدة الإعلانات هذه الساعة.',
          next_available_at: new Date(oldestMs + 60 * 60 * 1000).toISOString(),
        });
        return;
      }

      const nonce = crypto.randomUUID();
      const signature = signAdSession(nonce, req.authUser!.id);

      const { error: insertErr } = await supabaseAdmin.from('ad_views').insert({
        user_id: req.authUser!.id,
        session_nonce: nonce,
        status: 'started',
        points_awarded: 0,
        provider: 'vast_ssv',
      });

      if (insertErr) {
        res.status(500).json({ error: insertErr.message });
        return;
      }

      res.json({
        session_nonce: nonce,
        signature,
        vast_url: adNetworkUrl,
        min_watch_seconds: cfg.min_watch_seconds,
        reward_points: cfg.reward_points,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر بدء جلسة الإعلان.',
      });
    }
  });

  // --- Server-Side Ad Verification ---
  app.post('/api/ads/verify', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const adNetworkUrl = (process.env.AD_VAST_TAG_URL || '').trim();
      const ssvSecret = (process.env.AD_SSV_SECRET || '').trim();
      if (!adNetworkUrl || !supabaseAdmin) {
        res.status(503).json({ error: 'خدمة التحقق من الإعلانات غير مهيأة على الخادم.' });
        return;
      }

      const nonce = String(req.body?.session_nonce || '').trim();
      const signature = String(req.body?.signature || '').trim();
      const ssvToken = String(req.body?.ssv_token || '').trim();

      if (!nonce || !signature) {
        res.status(400).json({ error: 'بيانات جلسة الإعلان غير مكتملة.' });
        return;
      }

      const expectedSig = signAdSession(nonce, req.authUser!.id);
      if (!safeEqualStrings(signature, expectedSig)) {
        res.status(403).json({ error: 'توقيع جلسة الإعلان غير صالح.' });
        return;
      }

      // If AD_SSV_SECRET is configured, require matching server callback token or HMAC proof
      if (ssvSecret && !ssvToken) {
        res.status(403).json({
          error: 'بانتظار تأكيد إكمال المشاهدة من خادم شبكة الإعلانات (SSV).',
        });
        return;
      }
      if (ssvSecret && ssvToken) {
        const expectedSsv = crypto
          .createHmac('sha256', ssvSecret)
          .update(`${nonce}:${req.authUser!.id}:completed`)
          .digest('hex');
        if (!safeEqualStrings(ssvToken, expectedSsv)) {
          res.status(403).json({ error: 'رمز التحقق SSV غير صالح.' });
          return;
        }
      }

      const { data: sessionRow, error: fetchErr } = await supabaseAdmin
        .from('ad_views')
        .select('*')
        .eq('session_nonce', nonce)
        .eq('user_id', req.authUser!.id)
        .maybeSingle();

      if (fetchErr || !sessionRow) {
        res.status(404).json({ error: 'جلسة الإعلان غير موجودة.' });
        return;
      }

      if (sessionRow.status === 'completed') {
        res.status(409).json({ error: 'تم احتساب هذا الإعلان مسبقًا.' });
        return;
      }

      const cfg = await getAdsConfig();
      const startedMs = new Date(sessionRow.started_at).getTime();
      const elapsedSeconds = (Date.now() - startedMs) / 1000;
      if (elapsedSeconds < cfg.min_watch_seconds) {
        res.status(400).json({
          error: `لم يكتمل وقت مشاهدة الإعلان المطلوب (${cfg.min_watch_seconds} ثانية).`,
        });
        return;
      }

      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const { count } = await supabaseAdmin
        .from('ad_views')
        .select('*', { head: true, count: 'exact' })
        .eq('user_id', req.authUser!.id)
        .eq('status', 'completed')
        .gte('completed_at', oneHourAgo);

      if ((count || 0) >= cfg.hourly_limit) {
        res.status(429).json({ error: 'تم استنفاد الحد الساعي لمشاهدة الإعلانات.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const { data: updated, error: updateErr } = await supabaseAdmin
        .from('ad_views')
        .update({
          status: 'completed',
          points_awarded: cfg.reward_points,
          completed_at: nowIso,
        })
        .eq('id', sessionRow.id)
        .eq('status', 'started')
        .select()
        .maybeSingle();

      if (updateErr || !updated) {
        res.status(409).json({ error: 'تعذر إتمام التحقق أو تم احتساب الجلسة مسبقًا.' });
        return;
      }

      const { error: txErr } = await supabaseAdmin.from('point_transactions').insert({
        user_id: req.authUser!.id,
        amount: cfg.reward_points,
        reason: 'مكافأة مشاهدة إعلان فيديو مكتمل',
        reference_key: `ad_view_${nonce}`,
      });

      if (txErr) {
        res.status(500).json({ error: txErr.message });
        return;
      }

      res.json({
        awarded: cfg.reward_points,
        message: `تم التحقق وإضافة ${cfg.reward_points} نقاط إلى محفظتك.`,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'فشل التحقق من الإعلان.',
      });
    }
  });

  // --- SSV Callback Endpoint for Ad Network ---
  app.get('/api/ads/ssv-callback', async (req: Request, res: Response) => {
    const ssvSecret = (process.env.AD_SSV_SECRET || '').trim();
    if (!ssvSecret || !supabaseAdmin) {
      res.status(503).json({ error: 'SSV not configured' });
      return;
    }

    const nonce = String(req.query.custom_data || req.query.nonce || '').trim();
    const userId = String(req.query.user_id || '').trim();
    const sig = String(req.query.signature || '').trim();

    if (!nonce || !userId || !sig) {
      res.status(400).json({ error: 'Missing required parameters' });
      return;
    }

    const expected = crypto
      .createHmac('sha256', ssvSecret)
      .update(`${nonce}:${userId}`)
      .digest('hex');

    if (!safeEqualStrings(sig, expected)) {
      res.status(403).json({ error: 'Invalid SSV signature' });
      return;
    }

    const cfg = await getAdsConfig();
    const { data: updated } = await supabaseAdmin
      .from('ad_views')
      .update({
        status: 'completed',
        points_awarded: cfg.reward_points,
        completed_at: new Date().toISOString(),
      })
      .eq('session_nonce', nonce)
      .eq('user_id', userId)
      .eq('status', 'started')
      .select()
      .maybeSingle();

    if (updated) {
      await supabaseAdmin.from('point_transactions').insert({
        user_id: userId,
        amount: cfg.reward_points,
        reason: 'مكافأة إعلان فيديو (تحقق SSV)',
        reference_key: `ad_view_${nonce}`,
      });
    }

    res.status(200).send('OK');
  });

  // --- Offerwall Partners ---
  async function getOfferwallList(req: Request) {
    const baseUrl = getBaseUrl(req);
    const defaultPartners = [
      {
        provider_key: 'ayet',
        display_name: 'ayeT-Studios',
        description: 'شركة عروض ومهام تطبيقات واستطلاعات بمكافآت متدرجة عبر Postback.',
        status: 'inactive',
        app_id_configured: Boolean((process.env.AYET_APP_ID || '').trim()),
        api_key_configured: Boolean((process.env.AYET_API_KEY || '').trim()),
        postback_url: `${baseUrl}/api/postback/ayet`,
      },
      {
        provider_key: 'adgem',
        display_name: 'AdGem',
        description: 'جدار عروض للألعاب والتطبيقات مع تحقق S2S Postback.',
        status: 'inactive',
        app_id_configured: Boolean((process.env.ADGEM_APP_ID || '').trim()),
        api_key_configured: Boolean((process.env.ADGEM_POSTBACK_SECRET || '').trim()),
        postback_url: `${baseUrl}/api/postback/adgem`,
      },
      {
        provider_key: 'bitlabs',
        display_name: 'BitLabs',
        description: 'استطلاعات رأي وعروض موثقة مع تحقق توقيع الخادم.',
        status: 'inactive',
        app_id_configured: Boolean((process.env.BITLABS_API_TOKEN || '').trim()),
        api_key_configured: Boolean((process.env.BITLABS_SECRET_KEY || '').trim()),
        postback_url: `${baseUrl}/api/postback/bitlabs`,
      },
      {
        provider_key: 'lootably',
        display_name: 'Lootably',
        description: 'عروض مهام ومحتوى تفاعلي مع توقيع Callback آمن.',
        status: 'inactive',
        app_id_configured: Boolean((process.env.LOOTABLY_API_KEY || '').trim()),
        api_key_configured: Boolean((process.env.LOOTABLY_POSTBACK_SECRET || '').trim()),
        postback_url: `${baseUrl}/api/postback/lootably`,
      },
    ];

    try {
      const db = supabaseAdmin || createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
      const { data, error } = await db.from('offerwall_providers').select('*');
      if (!error && data?.length) {
        const dbMap = new Map(data.map((row) => [row.provider_key, row]));
        return defaultPartners.map((p) => {
          const dbRow = dbMap.get(p.provider_key);
          return {
            ...p,
            status: dbRow?.status || p.status,
            description: dbRow?.description || p.description,
            app_id_configured: p.app_id_configured || Boolean(dbRow?.app_id),
          };
        });
      }
    } catch {
      // Fallback to defaultPartners if table not yet created
    }

    return defaultPartners;
  }

  app.get('/api/offerwalls', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const partners = await getOfferwallList(req);
    res.json({ providers: partners });
  });

  app.get(
    '/api/offerwalls/:provider/offers',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      const providerKey = String(req.params.provider || '').toLowerCase();
      const partners = await getOfferwallList(req);
      const partner = partners.find((p) => p.provider_key === providerKey);
      if (!partner) {
        res.status(404).json({ error: 'الشركة المطلوبة غير موجودة.' });
        return;
      }
      if (partner.status !== 'approved' || !partner.api_key_configured) {
        res.json({
          connected: false,
          status: partner.status,
          offers: [],
          message:
            partner.status === 'pending_review'
              ? `حساب ${partner.display_name} قيد المراجعة حاليًا. ستظهر العروض فور الموافقة وإضافة المفاتيح في الخادم.`
              : `لم يتم تفعيل الربط الكامل مع ${partner.display_name} بعد. أضف بيانات API الخاصة بالشركة في إعدادات الخادم لتظهر العروض الحقيقية.`,
        });
        return;
      }

      // Real server-side offer fetching when credentials & approval exist
      try {
        const userId = encodeURIComponent(req.authUser!.id);
        if (providerKey === 'bitlabs' && process.env.BITLABS_API_TOKEN) {
          const r = await fetch(
            `https://api.bitlabs.ai/v2/client/surveys?uid=${userId}`,
            { headers: { 'X-Api-Token': process.env.BITLABS_API_TOKEN } }
          );
          if (r.ok) {
            const payload = (await r.json()) as {
              data?: { surveys?: Array<Record<string, unknown>> };
            };
            const surveys = (payload.data?.surveys || []).map((s) => ({
              id: String(s.id || ''),
              title: String(s.category || 'استطلاع رأي'),
              description: `المدة التقريبية: ${String(s.loi || 5)} دقائق`,
              points: Math.max(1, Math.round(Number(s.value || 1))),
              click_url: String(s.click_url || ''),
              category: 'استطلاع',
            }));
            res.json({ connected: true, status: partner.status, offers: surveys });
            return;
          }
        }

        if (providerKey === 'ayet' && process.env.AYET_API_KEY && process.env.AYET_APP_ID) {
          const r = await fetch(
            `https://www.ayetstudios.com/offers/offerwall_api/${encodeURIComponent(
              process.env.AYET_APP_ID
            )}?apiKey=${encodeURIComponent(process.env.AYET_API_KEY)}&externalIdentifier=${userId}`
          );
          if (r.ok) {
            const payload = (await r.json()) as { offers?: Array<Record<string, unknown>> };
            const offers = (payload.offers || []).map((o) => ({
              id: String(o.id || ''),
              title: String(o.name || 'عرض متاح'),
              description: String(o.conversion_instructions_short || o.description || ''),
              points: Math.max(1, Math.round(Number(o.payout_usd || 0) * 100)),
              click_url: String(o.tracking_link || ''),
              category: String(o.category || 'عرض'),
            }));
            res.json({ connected: true, status: partner.status, offers });
            return;
          }
        }

        res.json({
          connected: true,
          status: partner.status,
          offers: [],
          message: 'الشركة مفعّلة ولا توجد عروض متاحة لحسابك حاليًا.',
        });
      } catch {
        res.status(502).json({
          error: `تعذر جلب العروض من ${partner.display_name} حاليًا.`,
        });
      }
    }
  );

  // --- Offerwall Server-to-Server Postback / Callback ---
  app.all('/api/postback/:provider', async (req: Request, res: Response) => {
    if (!supabaseAdmin) {
      res.status(503).send('Server not configured');
      return;
    }

    const provider = String(req.params.provider || '').toLowerCase();
    const params = { ...req.query, ...(req.body || {}) } as Record<string, unknown>;

    const userId = String(
      params.uid || params.user_id || params.external_identifier || params.player_id || ''
    ).trim();
    const txId = String(
      params.tx || params.transaction_id || params.conversion_id || params.trans_id || ''
    ).trim();
    const points = Math.round(
      Number(params.val || params.amount || params.points || params.currency_amount || 0)
    );
    const providedHash = String(
      params.hash || params.sig || params.signature || req.headers['x-ayetstudios-security-hash'] || ''
    ).trim();

    if (!userId || !txId || !Number.isFinite(points) || points <= 0) {
      res.status(400).send('Invalid postback parameters');
      return;
    }

    // Verify per-provider secret
    let secret = '';
    if (provider === 'ayet') secret = (process.env.AYET_API_KEY || '').trim();
    else if (provider === 'adgem') secret = (process.env.ADGEM_POSTBACK_SECRET || '').trim();
    else if (provider === 'bitlabs') secret = (process.env.BITLABS_SECRET_KEY || '').trim();
    else if (provider === 'lootably') secret = (process.env.LOOTABLY_POSTBACK_SECRET || '').trim();
    else {
      res.status(404).send('Unknown provider');
      return;
    }

    if (!secret) {
      res.status(503).send('Provider secret not configured');
      return;
    }

    const tokenParam = String(params.secret || params.key || '').trim();
    const expectedHmac = crypto
      .createHmac('sha256', secret)
      .update(`${userId}:${txId}:${points}`)
      .digest('hex');

    const secretMatched =
      (tokenParam && safeEqualStrings(tokenParam, secret)) ||
      (providedHash && safeEqualStrings(providedHash, expectedHmac));

    if (!secretMatched) {
      res.status(403).send('Invalid postback signature');
      return;
    }

    const refKey = `offerwall_${provider}_${txId}`;
    const { data: existingTx } = await supabaseAdmin
      .from('point_transactions')
      .select('id')
      .eq('reference_key', refKey)
      .maybeSingle();

    if (existingTx) {
      res.status(200).send('OK: Duplicate ignored');
      return;
    }

    const { error } = await supabaseAdmin.from('point_transactions').insert({
      user_id: userId,
      amount: points,
      reason: `إتمام عرض عبر ${provider}`,
      reference_key: refKey,
    });

    if (error) {
      res.status(500).send(error.message);
      return;
    }

    res.status(200).send('OK');
  });

  // --- Rewards Catalog ---
  app.get('/api/rewards', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const schemaReady = await checkTableExists('rewards');
    if (!schemaReady) {
      res.json({ rewards: [], schema_ready: false });
      return;
    }
    const db = supabaseAdmin || createUserClient(req.accessToken!);
    const { data, error } = await db
      .from('rewards')
      .select('*')
      .eq('is_active', true)
      .order('points_required', { ascending: true });

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ rewards: data || [], schema_ready: true });
  });

  // --- Submit Redemption Request (Server-Verified Balance & Duplicate Protection) ---
  app.post('/api/redeem', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const rewardId = req.body?.reward_id ? Number(req.body.reward_id) : null;
      const customPoints = req.body?.points ? Number(req.body.points) : 0;
      const accountDetails = String(req.body?.account_details || '').trim();

      if (!supabaseAdmin) {
        res.status(503).json({
          error: 'يتطلب تسجيل طلبات الاستبدال الموثقة إعداد SUPABASE_SERVICE_ROLE_KEY على الخادم.',
        });
        return;
      }

      let pointsRequired = customPoints;
      let rewardTitle = 'استبدال نقاط';

      if (rewardId && (await checkTableExists('rewards'))) {
        const { data: reward, error: rErr } = await supabaseAdmin
          .from('rewards')
          .select('*')
          .eq('id', rewardId)
          .eq('is_active', true)
          .maybeSingle();

        if (rErr || !reward) {
          res.status(404).json({ error: 'المكافأة المختارة غير متاحة حاليًا.' });
          return;
        }
        pointsRequired = Number(reward.points_required);
        rewardTitle = String(reward.title);
      }

      if (!Number.isInteger(pointsRequired) || pointsRequired <= 0) {
        res.status(400).json({ error: 'عدد النقاط المطلوب يجب أن يكون رقمًا صحيحًا أكبر من صفر.' });
        return;
      }

      const wallet = await computeUserWalletStats(supabaseAdmin, user.id);

      // Sum pending requests to prevent double-spending before admin approval
      const { data: pendingReqs } = await supabaseAdmin
        .from('redemption_requests')
        .select('id, points, reward_id, created_at')
        .eq('user_id', user.id)
        .eq('status', 'pending');

      const pendingTotal = (pendingReqs || []).reduce(
        (sum, r) => sum + Number(r.points || 0),
        0
      );
      const availableBalance = wallet.balance - pendingTotal;

      if (availableBalance < pointsRequired) {
        res.status(400).json({
          error: `رصيدك المتاح للاستبدال (${availableBalance} نقطة) غير كافٍ. لديك ${pendingTotal} نقطة محجوزة في طلبات قيد الانتظار.`,
        });
        return;
      }

      // Prevent duplicate submission within 30 seconds
      const recentDuplicate = (pendingReqs || []).find((r) => {
        const ageMs = Date.now() - new Date(r.created_at).getTime();
        return ageMs < 30_000 && Number(r.points) === pointsRequired;
      });
      if (recentDuplicate) {
        res.status(409).json({
          error: 'يوجد طلب مطابق قيد الانتظار بالفعل. يرجى الانتظار لحين مراجعته.',
        });
        return;
      }

      const insertPayload: Record<string, unknown> = {
        user_id: user.id,
        points: pointsRequired,
        status: 'pending',
      };

      const rewardsTableReady = await checkTableExists('rewards');
      if (rewardsTableReady) {
        if (rewardId) insertPayload.reward_id = rewardId;
        insertPayload.reward_title = rewardTitle;
        if (accountDetails) insertPayload.account_details = accountDetails.slice(0, 300);
      }

      const { data: created, error: insErr } = await supabaseAdmin
        .from('redemption_requests')
        .insert(insertPayload)
        .select()
        .single();

      if (insErr) {
        res.status(500).json({ error: insErr.message });
        return;
      }

      let emailNotice: EmailResult | null = null;
      if (user.email) {
        emailNotice = await sendTaskRewardsEmail({
          to: user.email,
          subject: 'تم استلام طلب استبدال النقاط — TASK REWARDS',
          title: 'تم تسجيل طلب الاستبدال بنجاح',
          bodyLines: [
            `المكافأة: ${rewardTitle}`,
            `عدد النقاط المطلوبة: ${pointsRequired} نقطة`,
            'حالة الطلب الحالية: قيد الانتظار للمراجعة من فريق الإدارة.',
          ],
        });
      }

      res.json({
        request: created,
        email_sent: emailNotice?.sent ?? false,
        message: 'تم إرسال طلب الاستبدال بنجاح وهو الآن قيد المراجعة.',
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر تسجيل طلب الاستبدال.',
      });
    }
  });

  // --- Promo Codes Redemption ---
  app.get('/api/promo/available', requireAuth, async (_req: AuthenticatedRequest, res: Response) => {
    const schemaReady = await checkTableExists('promo_codes');
    if (!schemaReady) {
      res.json({ has_public_coupons: false, schema_ready: false });
      return;
    }
    const db = supabaseAdmin || createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
    const { count } = await db
      .from('promo_codes')
      .select('*', { head: true, count: 'exact' })
      .eq('is_active', true);

    res.json({ has_public_coupons: (count || 0) > 0, schema_ready: true });
  });

  app.post('/api/promo/redeem', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const code = String(req.body?.code || '').trim().toUpperCase();
      if (!code) {
        res.status(400).json({ error: 'يرجى إدخال الرمز الترويجي.' });
        return;
      }
      if (!supabaseAdmin) {
        res.status(503).json({
          error: 'يتطلب تفعيل الرموز الترويجية إعداد SUPABASE_SERVICE_ROLE_KEY على الخادم.',
        });
        return;
      }
      if (!(await checkTableExists('promo_codes'))) {
        res.status(404).json({ error: 'لا توجد كوبونات متاحة حاليًا.' });
        return;
      }

      const { data: promo, error: pErr } = await supabaseAdmin
        .from('promo_codes')
        .select('*')
        .eq('code', code)
        .maybeSingle();

      if (pErr || !promo || !promo.is_active) {
        res.status(404).json({ error: 'الرمز الترويجي غير صالح أو غير متاح حاليًا.' });
        return;
      }

      if (promo.expires_at && new Date(promo.expires_at).getTime() < Date.now()) {
        res.status(400).json({ error: 'انتهت صلاحية هذا الرمز الترويجي.' });
        return;
      }

      if (Number(promo.uses_count) >= Number(promo.max_uses)) {
        res.status(400).json({ error: 'وصل هذا الرمز الترويجي إلى الحد الأقصى للاستخدام.' });
        return;
      }

      const { data: alreadyUsed } = await supabaseAdmin
        .from('promo_redemptions')
        .select('id')
        .eq('promo_code_id', promo.id)
        .eq('user_id', req.authUser!.id)
        .maybeSingle();

      if (alreadyUsed) {
        res.status(409).json({ error: 'لقد استخدمت هذا الرمز الترويجي من حسابك مسبقًا.' });
        return;
      }

      const { error: redErr } = await supabaseAdmin.from('promo_redemptions').insert({
        promo_code_id: promo.id,
        user_id: req.authUser!.id,
        points_awarded: promo.reward_points,
      });

      if (redErr) {
        res.status(409).json({ error: 'تعذر استخدام الرمز أو تم استخدامه مسبقًا.' });
        return;
      }

      await supabaseAdmin
        .from('promo_codes')
        .update({ uses_count: Number(promo.uses_count) + 1 })
        .eq('id', promo.id);

      await supabaseAdmin.from('point_transactions').insert({
        user_id: req.authUser!.id,
        amount: Number(promo.reward_points),
        reason: `تفعيل الرمز الترويجي: ${promo.code}`,
        reference_key: `promo_${promo.id}_${req.authUser!.id}`,
      });

      res.json({
        awarded: Number(promo.reward_points),
        message: `تم تفعيل الرمز وإضافة ${promo.reward_points} نقطة إلى محفظتك.`,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر تفعيل الرمز الترويجي.',
      });
    }
  });

  // --- Notification Settings & Contact ---
  app.post(
    '/api/settings/notifications',
    requireAuth,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const notifyEmail = Boolean(req.body?.notify_email);
        const notifyRedemptions = Boolean(req.body?.notify_redemptions);
        const db = supabaseAdmin || createUserClient(req.accessToken!);

        const { error } = await db.from('profiles').upsert(
          {
            id: req.authUser!.id,
            email: req.authUser!.email || null,
            notify_email: notifyEmail,
            notify_redemptions: notifyRedemptions,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );

        if (error) {
          res.status(500).json({ error: error.message });
          return;
        }
        res.json({ ok: true });
      } catch (err) {
        res.status(500).json({
          error: err instanceof Error ? err.message : 'تعذر حفظ إعدادات الإشعارات.',
        });
      }
    }
  );

  app.post('/api/contact', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const subject = String(req.body?.subject || '').trim();
      const message = String(req.body?.message || '').trim();
      if (subject.length < 3 || message.length < 5) {
        res.status(400).json({ error: 'يرجى كتابة عنوان واضح ونص الرسالة.' });
        return;
      }

      const db = supabaseAdmin || createUserClient(req.accessToken!);
      if (await checkTableExists('contact_messages')) {
        await db.from('contact_messages').insert({
          user_id: req.authUser!.id,
          email: req.authUser!.email || 'unknown',
          subject: subject.slice(0, 150),
          message: message.slice(0, 2000),
        });
      }

      const adminEmails = getConfiguredAdminEmails();
      let emailDelivered = false;
      if (adminEmails.length > 0) {
        const mailRes = await sendTaskRewardsEmail({
          to: adminEmails[0],
          subject: `رسالة تواصل جديدة: ${subject}`,
          title: 'رسالة تواصل من مستخدم TASK REWARDS',
          bodyLines: [
            `المستخدم: ${req.authUser!.email || req.authUser!.id}`,
            `الموضوع: ${subject}`,
            `الرسالة: ${message}`,
          ],
        });
        emailDelivered = mailRes.sent;
      }

      res.json({
        ok: true,
        email_delivered: emailDelivered,
        message: 'تم تسجيل رسالتك بنجاح وسيتابعها فريق الدعم.',
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر إرسال الرسالة.',
      });
    }
  });

  // ============================================================================
  // SECURE ADMIN PANEL ROUTES (Server-Verified Admin Identity Required)
  // ============================================================================

  app.get('/api/admin/overview', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (!supabaseAdmin) {
        const capabilities = await getSystemCapabilities();
        res.status(503).json({
          error: 'يتطلب فتح بيانات الإدارة الكاملة إضافة SUPABASE_SERVICE_ROLE_KEY في متغيرات الخادم.',
          capabilities,
        });
        return;
      }

      const capabilities = await getSystemCapabilities();
      const [tasksRes, txRes, reqRes, profilesRes, authUsersRes] = await Promise.all([
        supabaseAdmin.from('tasks').select('*').order('id', { ascending: false }),
        supabaseAdmin
          .from('point_transactions')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(200),
        supabaseAdmin
          .from('redemption_requests')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100),
        supabaseAdmin.from('profiles').select('*'),
        supabaseAdmin.auth.admin.listUsers({ perPage: 200 }),
      ]);

      const emailById = new Map<string, string>();
      const usersCreatedMap = new Map<string, string>();
      for (const u of authUsersRes.data?.users || []) {
        if (u.email) emailById.set(u.id, u.email);
        if (u.created_at) usersCreatedMap.set(u.id, u.created_at);
      }

      const profileRoleMap = new Map<string, string>();
      for (const p of profilesRes.data || []) {
        if (p.email && !emailById.has(p.id)) emailById.set(p.id, p.email);
        if (p.role) profileRoleMap.set(p.id, p.role);
      }

      // Compute true balances per user from ALL point_transactions
      const { data: allTxForBalances } = await supabaseAdmin
        .from('point_transactions')
        .select('user_id, amount');

      const balanceMap = new Map<string, { balance: number; earned: number }>();
      for (const tx of allTxForBalances || []) {
        const uid = String(tx.user_id || '');
        if (!uid) continue;
        const curr = balanceMap.get(uid) || { balance: 0, earned: 0 };
        const amt = Number(tx.amount || 0);
        curr.balance += amt;
        if (amt > 0) curr.earned += amt;
        balanceMap.set(uid, curr);
      }

      const userIds = new Set<string>([
        ...emailById.keys(),
        ...balanceMap.keys(),
      ]);

      const users = Array.from(userIds).map((id) => {
        const stats = balanceMap.get(id) || { balance: 0, earned: 0 };
        return {
          id,
          email: emailById.get(id) || id.slice(0, 8),
          role: profileRoleMap.get(id) || 'user',
          balance: stats.balance,
          total_earned: stats.earned,
          created_at: usersCreatedMap.get(id) || null,
        };
      });

      const redemptions = (reqRes.data || []).map((r) => ({
        ...r,
        user_email: emailById.get(String(r.user_id)) || String(r.user_id).slice(0, 8),
      }));

      const recent_transactions = (txRes.data || []).slice(0, 50).map((tx) => ({
        ...tx,
        user_email: emailById.get(String(tx.user_id)) || String(tx.user_id).slice(0, 8),
      }));

      let rewards: unknown[] = [];
      if (capabilities.schema_tables.rewards) {
        const { data } = await supabaseAdmin
          .from('rewards')
          .select('*')
          .order('points_required', { ascending: true });
        rewards = data || [];
      }

      let promo_codes: unknown[] = [];
      if (capabilities.schema_tables.promo_codes) {
        const { data } = await supabaseAdmin
          .from('promo_codes')
          .select('*')
          .order('created_at', { ascending: false });
        promo_codes = data || [];
      }

      let submissions: unknown[] = [];
      if (capabilities.schema_tables.task_submissions) {
        const { data } = await supabaseAdmin
          .from('task_submissions')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100);
        const taskTitleMap = new Map(
          (tasksRes.data || []).map((t) => [Number(t.id), t])
        );
        submissions = (data || []).map((s) => ({
          ...s,
          task_title: taskTitleMap.get(Number(s.task_id))?.title || `#${s.task_id}`,
          reward_points: taskTitleMap.get(Number(s.task_id))?.reward_points || 0,
          user_email: emailById.get(String(s.user_id)) || String(s.user_id).slice(0, 8),
        }));
      }

      const ad_settings = await getAdsConfig();
      const offerwalls = await getOfferwallList(req);

      res.json({
        tasks: tasksRes.data || [],
        submissions,
        redemptions,
        rewards,
        promo_codes,
        ad_settings,
        offerwalls,
        users,
        recent_transactions,
        capabilities,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'تعذر تحميل لوحة الإدارة.',
      });
    }
  });

  app.get('/api/admin/schema-sql', requireAdmin, (_req: AuthenticatedRequest, res: Response) => {
    try {
      const sqlPath = path.resolve(__dirname, 'supabase', 'schema_update.sql');
      const sql = fs.existsSync(sqlPath) ? fs.readFileSync(sqlPath, 'utf8') : '';
      res.json({ sql });
    } catch {
      res.status(500).json({ error: 'تعذر قراءة ملف SQL.' });
    }
  });

  // --- Admin Tasks CRUD ---
  app.post('/api/admin/tasks', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'SUPABASE_SERVICE_ROLE_KEY غير مهيأ.' });
      return;
    }
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    const rewardPoints = Number(req.body?.reward_points);
    const actionUrl = String(req.body?.action_url || '').trim();
    const isActive = req.body?.is_active !== false;

    if (!title || !Number.isInteger(rewardPoints) || rewardPoints <= 0) {
      res.status(400).json({ error: 'أدخل عنوان المهمة وعدد نقاط صحيحًا أكبر من صفر.' });
      return;
    }

    const payload: Record<string, unknown> = {
      title,
      description,
      reward_points: rewardPoints,
      is_active: isActive,
    };
    if (actionUrl) payload.action_url = actionUrl;

    const { data, error } = await supabaseAdmin.from('tasks').insert(payload).select().single();
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ task: data });
  });

  app.patch('/api/admin/tasks/:id', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'SUPABASE_SERVICE_ROLE_KEY غير مهيأ.' });
      return;
    }
    const id = Number(req.params.id);
    const updates: Record<string, unknown> = {};
    if (typeof req.body?.title === 'string') updates.title = req.body.title.trim();
    if (typeof req.body?.description === 'string') updates.description = req.body.description.trim();
    if (req.body?.reward_points !== undefined) {
      const pts = Number(req.body.reward_points);
      if (!Number.isInteger(pts) || pts <= 0) {
        res.status(400).json({ error: 'عدد النقاط غير صالح.' });
        return;
      }
      updates.reward_points = pts;
    }
    if (typeof req.body?.is_active === 'boolean') updates.is_active = req.body.is_active;
    if (typeof req.body?.action_url === 'string') updates.action_url = req.body.action_url.trim();

    const { data, error } = await supabaseAdmin
      .from('tasks')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ task: data });
  });

  app.delete('/api/admin/tasks/:id', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'SUPABASE_SERVICE_ROLE_KEY غير مهيأ.' });
      return;
    }
    const id = Number(req.params.id);
    const { error } = await supabaseAdmin.from('tasks').delete().eq('id', id);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  });

  // --- Admin Review Task Submission ---
  app.post(
    '/api/admin/submissions/:id/review',
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!supabaseAdmin) {
        res.status(503).json({ error: 'SUPABASE_SERVICE_ROLE_KEY غير مهيأ.' });
        return;
      }
      const id = Number(req.params.id);
      const decision = String(req.body?.decision || '');
      const adminNote = String(req.body?.admin_note || '').trim();
      if (decision !== 'approved' && decision !== 'rejected') {
        res.status(400).json({ error: 'قرار المراجعة غير صالح.' });
        return;
      }

      const { data: sub, error: sErr } = await supabaseAdmin
        .from('task_submissions')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (sErr || !sub) {
        res.status(404).json({ error: 'طلب المهمة غير موجود.' });
        return;
      }
      if (sub.status !== 'pending') {
        res.status(409).json({ error: 'تمت مراجعة هذا الطلب مسبقًا.' });
        return;
      }

      const { data: updated } = await supabaseAdmin
        .from('task_submissions')
        .update({
          status: decision,
          admin_note: adminNote || null,
          reviewed_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('status', 'pending')
        .select()
        .maybeSingle();

      if (!updated) {
        res.status(409).json({ error: 'تمت مراجعة الطلب بالتزامن.' });
        return;
      }

      if (decision === 'approved') {
        const { data: task } = await supabaseAdmin
          .from('tasks')
          .select('title, reward_points')
          .eq('id', sub.task_id)
          .maybeSingle();

        const pts = Number(task?.reward_points || 0);
        if (pts > 0) {
          await supabaseAdmin.from('point_transactions').insert({
            user_id: sub.user_id,
            amount: pts,
            reason: `إتمام مهمة: ${task?.title || `#${sub.task_id}`}`,
            reference_key: `task_submission_${id}`,
          });
        }
      }

      res.json({ submission: updated });
    }
  );

  // --- Admin Review Redemption Request (Atomic Deduction + Email) ---
  app.post(
    '/api/admin/redemptions/:id/review',
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!supabaseAdmin) {
        res.status(503).json({ error: 'SUPABASE_SERVICE_ROLE_KEY غير مهيأ.' });
        return;
      }
      const id = Number(req.params.id);
      const decision = String(req.body?.decision || '');
      const adminNote = String(req.body?.admin_note || '').trim();

      if (decision !== 'approved' && decision !== 'rejected') {
        res.status(400).json({ error: 'قرار غير صالح.' });
        return;
      }

      const { data: redReq, error: fErr } = await supabaseAdmin
        .from('redemption_requests')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (fErr || !redReq) {
        res.status(404).json({ error: 'طلب الاستبدال غير موجود.' });
        return;
      }
      if (redReq.status !== 'pending') {
        res.status(409).json({ error: 'تمت معالجة هذا الطلب مسبقًا.' });
        return;
      }

      const points = Number(redReq.points || 0);
      if (decision === 'approved') {
        const wallet = await computeUserWalletStats(supabaseAdmin, String(redReq.user_id));
        if (wallet.balance < points) {
          res.status(400).json({
            error: `رصيد المستخدم الحالي (${wallet.balance}) لا يكفي لخصم ${points} نقطة.`,
          });
          return;
        }

        const refKey = `redemption_approve_${id}`;
        const { data: dupTx } = await supabaseAdmin
          .from('point_transactions')
          .select('id')
          .eq('reference_key', refKey)
          .maybeSingle();

        if (!dupTx) {
          const { error: txErr } = await supabaseAdmin.from('point_transactions').insert({
            user_id: redReq.user_id,
            amount: -points,
            reason: `استبدال نقاط (${redReq.reward_title || 'مكافأة'})`,
            reference_key: refKey,
          });
          if (txErr) {
            res.status(500).json({ error: txErr.message });
            return;
          }
        }
      }

      const updateFields: Record<string, unknown> = { status: decision };
      if (await checkTableExists('rewards')) {
        if (adminNote) updateFields.admin_note = adminNote;
        updateFields.processed_at = new Date().toISOString();
        updateFields.processed_by = req.authUser!.id;
      }

      const { data: updated, error: uErr } = await supabaseAdmin
        .from('redemption_requests')
        .update(updateFields)
        .eq('id', id)
        .eq('status', 'pending')
        .select()
        .single();

      if (uErr) {
        res.status(500).json({ error: uErr.message });
        return;
      }

      // Send notification email if user email is available
      const { data: targetUser } = await supabaseAdmin.auth.admin.getUserById(
        String(redReq.user_id)
      );
      if (targetUser?.user?.email) {
        await sendTaskRewardsEmail({
          to: targetUser.user.email,
          subject:
            decision === 'approved'
              ? 'تمت الموافقة على طلب الاستبدال — TASK REWARDS'
              : 'تحديث بخصوص طلب الاستبدال — TASK REWARDS',
          title: decision === 'approved' ? 'تم قبول طلب الاستبدال' : 'تم رفض طلب الاستبدال',
          bodyLines: [
            `النقاط: ${points} نقطة`,
            `الحالة الجديدة: ${decision === 'approved' ? 'مقبول' : 'مرفوض'}`,
            adminNote ? `ملاحظة الإدارة: ${adminNote}` : 'يمكنك متابعة التفاصيل من قسم الاستبدال والمحفظة.',
          ],
        });
      }

      res.json({ request: updated });
    }
  );

  // --- Admin Rewards CRUD ---
  app.post('/api/admin/rewards', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'SUPABASE_SERVICE_ROLE_KEY غير مهيأ.' });
      return;
    }
    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    const pointsRequired = Number(req.body?.points_required);
    const imageUrl = String(req.body?.image_url || '').trim();
    const category = String(req.body?.category || 'بطاقات رقمية').trim();

    if (!title || !Number.isInteger(pointsRequired) || pointsRequired <= 0) {
      res.status(400).json({ error: 'أدخل اسم المكافأة وعدد نقاط صحيحًا.' });
      return;
    }

    const { data, error } = await supabaseAdmin
      .from('rewards')
      .insert({
        title,
        description,
        points_required: pointsRequired,
        image_url: imageUrl || null,
        category,
        is_active: true,
      })
      .select()
      .single();

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ reward: data });
  });

  app.patch('/api/admin/rewards/:id', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'SUPABASE_SERVICE_ROLE_KEY غير مهيأ.' });
      return;
    }
    const id = Number(req.params.id);
    const updates: Record<string, unknown> = {};
    if (typeof req.body?.is_active === 'boolean') updates.is_active = req.body.is_active;
    if (typeof req.body?.title === 'string') updates.title = req.body.title.trim();
    if (req.body?.points_required !== undefined) {
      updates.points_required = Number(req.body.points_required);
    }

    const { data, error } = await supabaseAdmin
      .from('rewards')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ reward: data });
  });

  app.delete('/api/admin/rewards/:id', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
    if (!supabaseAdmin) {
      res.status(503).json({ error: 'SUPABASE_SERVICE_ROLE_KEY غير مهيأ.' });
      return;
    }
    const id = Number(req.params.id);
    const { error } = await supabaseAdmin.from('rewards').delete().eq('id', id);
    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }
    res.json({ ok: true });
  });

  // --- Admin Promo Codes CRUD ---
  app.post(
    '/api/admin/promo-codes',
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!supabaseAdmin) {
        res.status(503).json({ error: 'SUPABASE_SERVICE_ROLE_KEY غير مهيأ.' });
        return;
      }
      const code = String(req.body?.code || '').trim().toUpperCase();
      const rewardPoints = Number(req.body?.reward_points);
      const maxUses = Number(req.body?.max_uses || 100);
      if (!code || !Number.isInteger(rewardPoints) || rewardPoints <= 0) {
        res.status(400).json({ error: 'أدخل رمزًا ترويجيًا صالحًا وعدد نقاط أكبر من صفر.' });
        return;
      }

      const { data, error } = await supabaseAdmin
        .from('promo_codes')
        .insert({
          code,
          reward_points: rewardPoints,
          max_uses: Math.max(1, maxUses),
          is_active: true,
        })
        .select()
        .single();

      if (error) {
        res.status(500).json({ error: error.message });
        return;
      }
      res.json({ promo_code: data });
    }
  );

  app.patch(
    '/api/admin/promo-codes/:id',
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!supabaseAdmin) {
        res.status(503).json({ error: 'SUPABASE_SERVICE_ROLE_KEY غير مهيأ.' });
        return;
      }
      const id = Number(req.params.id);
      const { data, error } = await supabaseAdmin
        .from('promo_codes')
        .update({ is_active: Boolean(req.body?.is_active) })
        .eq('id', id)
        .select()
        .single();
      if (error) {
        res.status(500).json({ error: error.message });
        return;
      }
      res.json({ promo_code: data });
    }
  );

  // --- Admin Ad Settings ---
  app.patch(
    '/api/admin/ad-settings',
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!supabaseAdmin) {
        res.status(503).json({ error: 'SUPABASE_SERVICE_ROLE_KEY غير مهيأ.' });
        return;
      }
      const rewardPoints = Math.max(1, Math.round(Number(req.body?.reward_points || 2)));
      const hourlyLimit = Math.max(1, Math.round(Number(req.body?.hourly_limit || 2)));
      const minWatchSeconds = Math.max(5, Math.round(Number(req.body?.min_watch_seconds || 15)));

      const { error } = await supabaseAdmin.from('app_settings').upsert(
        {
          key: 'ads_config',
          value: {
            reward_points: rewardPoints,
            hourly_limit: hourlyLimit,
            min_watch_seconds: minWatchSeconds,
          },
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      );

      if (error) {
        res.status(500).json({ error: error.message });
        return;
      }
      res.json({
        ad_settings: {
          reward_points: rewardPoints,
          hourly_limit: hourlyLimit,
          min_watch_seconds: minWatchSeconds,
        },
      });
    }
  );

  // --- Admin Offerwall Status Update ---
  app.patch(
    '/api/admin/offerwalls/:provider',
    requireAdmin,
    async (req: AuthenticatedRequest, res: Response) => {
      if (!supabaseAdmin) {
        res.status(503).json({ error: 'SUPABASE_SERVICE_ROLE_KEY غير مهيأ.' });
        return;
      }
      const provider = String(req.params.provider || '').toLowerCase();
      const status = String(req.body?.status || 'inactive');
      if (!['inactive', 'pending_review', 'approved'].includes(status)) {
        res.status(400).json({ error: 'حالة الشركة غير صالحة.' });
        return;
      }

      const { data, error } = await supabaseAdmin
        .from('offerwall_providers')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('provider_key', provider)
        .select()
        .single();

      if (error) {
        res.status(500).json({ error: error.message });
        return;
      }
      res.json({ provider: data });
    }
  );

  // --- Vite Dev Middleware / Production Static Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TASK REWARDS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start TASK REWARDS server:', err);
  process.exit(1);
});
