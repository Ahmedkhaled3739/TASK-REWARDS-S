import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckSquare,
  Gift,
  Home,
  Layers,
  PlayCircle,
  Settings,
  Shield,
  Wallet,
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import { AuthScreen } from './components/AuthScreen';
import { HomeView } from './components/HomeView';
import { TasksView } from './components/TasksView';
import { AdsView } from './components/AdsView';
import { OffersView } from './components/OffersView';
import { RedeemView } from './components/RedeemView';
import { WalletView } from './components/WalletView';
import { SettingsView } from './components/SettingsView';
import { AdminView } from './components/AdminView';
import { apiRequest } from './lib/api';
import { supabase } from './lib/supabase';
import type {
  AdStatus,
  AppTab,
  OfferwallProvider,
  PointTransaction,
  RedemptionRequest,
  RewardItem,
  TaskItem,
  UserSessionSummary,
} from './types';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [userSummary, setUserSummary] = useState<UserSessionSummary | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [transactions, setTransactions] = useState<PointTransaction[]>([]);
  const [requests, setRequests] = useState<RedemptionRequest[]>([]);
  const [rewards, setRewards] = useState<RewardItem[]>([]);
  const [adStatus, setAdStatus] = useState<AdStatus | null>(null);
  const [offerwalls, setOfferwalls] = useState<OfferwallProvider[]>([]);
  const [hasPublicCoupons, setHasPublicCoupons] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);

  const loadAllData = useCallback(async (activeSession: Session) => {
    setDataLoading(true);
    try {
      // 1. Direct RLS-verified reads from existing Supabase tables (works immediately with existing DB)
      const [txDirect, reqDirect, tasksDirect] = await Promise.all([
        supabase
          .from('point_transactions')
          .select('id, amount, reason, created_at')
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('redemption_requests')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50),
        supabase
          .from('tasks')
          .select('*')
          .eq('is_active', true)
          .order('id', { ascending: true }),
      ]);

      const txList = (txDirect.data || []) as PointTransaction[];
      setTransactions(txList);
      setRequests((reqDirect.data || []) as RedemptionRequest[]);

      const computedBalance = txList.reduce((sum, x) => sum + Number(x.amount || 0), 0);
      const computedEarned = txList.reduce(
        (sum, x) => (Number(x.amount) > 0 ? sum + Number(x.amount) : sum),
        0
      );
      const computedRedeemed = txList.reduce(
        (sum, x) => (Number(x.amount) < 0 ? sum + Math.abs(Number(x.amount)) : sum),
        0
      );

      // Baseline user summary before enriching from server
      setUserSummary({
        id: activeSession.user.id,
        email: activeSession.user.email || '',
        created_at: activeSession.user.created_at,
        is_admin: false,
        balance: computedBalance,
        total_earned: computedEarned,
        total_redeemed: computedRedeemed,
        notify_email: true,
        notify_redemptions: true,
      });
      setTasks((tasksDirect.data || []) as TaskItem[]);

      // 2. Server-enriched endpoints (admin role, submissions status, ads, offerwalls, rewards, promo)
      const [meRes, tasksRes, adsRes, offersRes, rewardsRes, promoRes] = await Promise.allSettled([
        apiRequest<{ user: UserSessionSummary }>('/api/me'),
        apiRequest<{ tasks: TaskItem[] }>('/api/tasks'),
        apiRequest<AdStatus>('/api/ads/status'),
        apiRequest<{ providers: OfferwallProvider[] }>('/api/offerwalls'),
        apiRequest<{ rewards: RewardItem[] }>('/api/rewards'),
        apiRequest<{ has_public_coupons: boolean }>('/api/promo/available'),
      ]);

      if (meRes.status === 'fulfilled') setUserSummary(meRes.value.user);
      if (tasksRes.status === 'fulfilled') setTasks(tasksRes.value.tasks);
      if (adsRes.status === 'fulfilled') setAdStatus(adsRes.value);
      if (offersRes.status === 'fulfilled') setOfferwalls(offersRes.value.providers);
      if (rewardsRes.status === 'fulfilled') setRewards(rewardsRes.value.rewards);
      if (promoRes.status === 'fulfilled') setHasPublicCoupons(promoRes.value.has_public_coupons);
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setAuthReady(true);
      if (data.session) {
        void loadAllData(data.session);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryMode(true);
      }
      setSession(nextSession);
      setAuthReady(true);
      if (nextSession) {
        void loadAllData(nextSession);
      } else {
        setUserSummary(null);
        setTasks([]);
        setTransactions([]);
        setRequests([]);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadAllData]);

  async function handleAuthenticated(isNewSignup?: boolean) {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      setSession(data.session);
      await loadAllData(data.session);
      if (isNewSignup) {
        void apiRequest('/api/auth/welcome', { method: 'POST' }).catch(() => {});
      }
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    setSession(null);
    setUserSummary(null);
    setActiveTab('home');
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#071426] flex items-center justify-center text-sm text-[#A9B8C9]">
        جارٍ التحقق من الجلسة...
      </div>
    );
  }

  if (!session || recoveryMode) {
    return (
      <AuthScreen
        recoveryMode={recoveryMode}
        onExitRecovery={() => setRecoveryMode(false)}
        onAuthenticated={(isNew) => void handleAuthenticated(isNew)}
      />
    );
  }

  const currentUser: UserSessionSummary = userSummary || {
    id: session.user.id,
    email: session.user.email || '',
    is_admin: false,
    balance: 0,
    total_earned: 0,
    total_redeemed: 0,
    notify_email: true,
    notify_redemptions: true,
  };

  const navItems: Array<{ id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'home', label: 'الرئيسية', icon: Home },
    { id: 'tasks', label: 'المهام', icon: CheckSquare },
    { id: 'ads', label: 'الإعلانات', icon: PlayCircle },
    { id: 'offers', label: 'العروض', icon: Layers },
    { id: 'redeem', label: 'الاستبدال', icon: Gift },
    { id: 'wallet', label: 'المحفظة', icon: Wallet },
    { id: 'settings', label: 'الإعدادات', icon: Settings },
  ];

  if (currentUser.is_admin) {
    navItems.push({ id: 'admin', label: 'الإدارة', icon: Shield });
  }

  const mobileBottomTabs: Array<{
    id: AppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: 'الرئيسية', icon: Home },
    { id: 'tasks', label: 'المهام', icon: CheckSquare },
    { id: 'ads', label: 'الإعلانات', icon: PlayCircle },
    { id: 'redeem', label: 'المكافآت', icon: Gift },
    { id: 'wallet', label: 'المحفظة', icon: Wallet },
  ];

  const refreshCurrent = async () => {
    if (session) await loadAllData(session);
  };

  return (
    <div className="min-h-screen bg-[#071426] text-[#F5F7FA] flex flex-col lg:flex-row">
      {/* Desktop Right Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#0D1D32] border-l border-white/[0.08] p-5 justify-between sticky top-0 h-screen">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-3 text-right w-full"
          >
            <img
              src="/src/assets/images/task_rewards_emblem_1795792119643.jpg"
              alt="شعار TASK REWARDS"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-xl object-cover border border-[#E8B84B]/30 shrink-0"
            />
            <div className="font-display font-extrabold text-lg tracking-wide text-white" dir="ltr">
              TASK <span className="text-[#E8B84B]">REWARDS</span>
            </div>
          </button>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#183451] text-[#E8B84B] font-semibold'
                      : 'text-[#A9B8C9] hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-white/[0.08] space-y-1 text-xs text-[#8094AB]">
          <div className="truncate" dir="ltr">
            {currentUser.email}
          </div>
          <div className="font-mono-nums text-[#E8B84B] font-semibold">
            {currentUser.balance.toLocaleString('en-US')} نقطة
          </div>
        </div>
      </aside>

      {/* Main Viewport Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Top Bar (Mobile <= 52px, Desktop clean bar) */}
        <header className="sticky top-0 z-30 h-[52px] lg:h-16 bg-[#071426]/90 backdrop-blur-md border-b border-white/[0.08] px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 lg:hidden min-w-0">
            <img
              src="/src/assets/images/task_rewards_emblem_1795792119643.jpg"
              alt="TASK REWARDS"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-[#E8B84B]/30 shrink-0"
            />
            <span className="font-display font-extrabold text-sm text-white whitespace-nowrap" dir="ltr">
              TASK <span className="text-[#E8B84B]">REWARDS</span>
            </span>
          </div>

          <div className="hidden lg:block text-sm font-medium text-[#A9B8C9]">
            {navItems.find((i) => i.id === activeTab)?.label}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('wallet')}
              className="min-h-[40px] px-3 rounded-xl bg-[#10233A] border border-white/[0.08] text-xs font-mono-nums font-bold text-[#E8B84B] whitespace-nowrap"
            >
              {currentUser.balance.toLocaleString('en-US')} نقطة
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('offers')}
              aria-label="الشركات والعروض"
              className={`lg:hidden w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                activeTab === 'offers'
                  ? 'bg-[#183451] text-[#E8B84B]'
                  : 'text-[#A9B8C9] hover:text-white'
              }`}
            >
              <Layers className="w-4 h-4" />
            </button>

            {currentUser.is_admin && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                aria-label="لوحة الإدارة"
                className={`lg:hidden w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                  activeTab === 'admin'
                    ? 'bg-[#E8B84B] text-[#241A08]'
                    : 'text-[#E8B84B] hover:bg-white/[0.06]'
                }`}
              >
                <Shield className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-label="الإعدادات"
              className={`lg:hidden w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                activeTab === 'settings'
                  ? 'bg-[#183451] text-[#E8B84B]'
                  : 'text-[#A9B8C9] hover:text-white'
              }`}
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-10">
          {activeTab === 'home' && (
            <HomeView
              user={currentUser}
              tasks={tasks}
              adStatus={adStatus}
              offerwalls={offerwalls}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksView tasks={tasks} loading={dataLoading} onRefresh={refreshCurrent} />
          )}

          {activeTab === 'ads' && (
            <AdsView adStatus={adStatus} onRefreshAll={refreshCurrent} />
          )}

          {activeTab === 'offers' && <OffersView providers={offerwalls} />}

          {activeTab === 'redeem' && (
            <RedeemView
              balance={currentUser.balance}
              rewards={rewards}
              requests={requests}
              loading={dataLoading}
              onRefreshAll={refreshCurrent}
            />
          )}

          {activeTab === 'wallet' && (
            <WalletView
              balance={currentUser.balance}
              totalEarned={currentUser.total_earned}
              totalRedeemed={currentUser.total_redeemed}
              transactions={transactions}
              loading={dataLoading}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              user={currentUser}
              hasPublicCoupons={hasPublicCoupons}
              onRefreshAll={refreshCurrent}
              onSignOut={handleSignOut}
            />
          )}

          {activeTab === 'admin' && currentUser.is_admin && (
            <AdminView onDataChanged={refreshCurrent} />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (56px height) */}
      <nav
        aria-label="التنقل الرئيسي"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0D1D32]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-5 h-14 items-center">
          {mobileBottomTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active ? 'text-[#E8B84B]' : 'text-[#91A4BA] hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium whitespace-nowrap">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
