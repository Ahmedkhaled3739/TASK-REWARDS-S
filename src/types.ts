export type AppTab =
  | 'home'
  | 'tasks'
  | 'ads'
  | 'offers'
  | 'redeem'
  | 'wallet'
  | 'settings'
  | 'admin';

export interface TaskItem {
  id: number;
  title: string;
  description: string | null;
  reward_points: number;
  is_active: boolean;
  action_url?: string | null;
  verification_type?: string | null;
  category?: string | null;
  created_at: string;
  submission_status?: 'none' | 'pending' | 'approved' | 'rejected';
  submission_note?: string | null;
}

export interface PointTransaction {
  id?: number;
  user_id?: string;
  amount: number;
  reason: string;
  reference_key?: string | null;
  created_at: string;
}

export interface RedemptionRequest {
  id?: number;
  user_id?: string;
  points: number;
  status: 'pending' | 'approved' | 'rejected' | string;
  reward_id?: number | null;
  reward_title?: string | null;
  account_details?: string | null;
  admin_note?: string | null;
  created_at: string;
  processed_at?: string | null;
  user_email?: string;
}

export interface RewardItem {
  id: number;
  title: string;
  description: string | null;
  points_required: number;
  image_url: string | null;
  category: string | null;
  is_active: boolean;
  created_at?: string;
}

export interface AdStatus {
  reward_points: number;
  hourly_limit: number;
  min_watch_seconds: number;
  views_last_hour: number;
  remaining_this_hour: number;
  next_available_at: string | null;
  ad_network_configured: boolean;
  ad_provider_name: string | null;
  schema_ready: boolean;
}

export type OfferwallStatus = 'inactive' | 'pending_review' | 'approved';

export interface OfferwallProvider {
  provider_key: 'ayet' | 'adgem' | 'bitlabs' | 'lootably';
  display_name: string;
  description: string;
  status: OfferwallStatus;
  app_id_configured: boolean;
  api_key_configured: boolean;
  postback_url: string;
  offers_count?: number;
}

export interface PartnerOffer {
  id: string;
  title: string;
  description: string;
  points: number;
  click_url: string;
  category?: string;
  icon_url?: string;
}

export interface PromoCodeItem {
  id: number;
  code: string;
  reward_points: number;
  max_uses: number;
  uses_count: number;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
}

export interface SystemCapabilities {
  service_role_configured: boolean;
  email_configured: boolean;
  ad_network_configured: boolean;
  schema_tables: {
    rewards: boolean;
    task_submissions: boolean;
    ad_views: boolean;
    promo_codes: boolean;
    offerwall_providers: boolean;
    app_settings: boolean;
  };
}

export interface UserSessionSummary {
  id: string;
  email: string;
  created_at?: string;
  is_admin: boolean;
  balance: number;
  total_earned: number;
  total_redeemed: number;
  notify_email: boolean;
  notify_redemptions: boolean;
}

export interface AdminTaskSubmission {
  id: number;
  task_id: number;
  task_title?: string;
  reward_points?: number;
  user_id: string;
  user_email?: string;
  proof_text: string | null;
  status: 'pending' | 'approved' | 'rejected';
  admin_note: string | null;
  created_at: string;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  role: string;
  balance: number;
  total_earned: number;
  created_at: string | null;
}

export interface AdminOverviewData {
  tasks: TaskItem[];
  submissions: AdminTaskSubmission[];
  redemptions: RedemptionRequest[];
  rewards: RewardItem[];
  promo_codes: PromoCodeItem[];
  ad_settings: {
    reward_points: number;
    hourly_limit: number;
    min_watch_seconds: number;
  };
  offerwalls: OfferwallProvider[];
  users: AdminUserSummary[];
  recent_transactions: (PointTransaction & { user_email?: string })[];
  capabilities: SystemCapabilities;
}
