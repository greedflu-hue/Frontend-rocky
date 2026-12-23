export interface User {
  username: string;
  operator: boolean;
  owner: boolean;
  creator: boolean;
}


export interface SavedBrand { id: string; name: string; url: string }
export type Stage = 'kalodata' | 'products' | 'video' | 'tiktok_url' | 'gemini';
export type RecordedStage = Stage | 'tiktok_metadata' | 'tiktok_comments';
export interface RunRequest { brand_ids: string[]; stages: Stage[] }
export interface RunSelection { brands: SavedBrand[]; stages: RecordedStage[]; date_range: [string, string] }

export interface Run {
  id: string;
  status: string;
  phase: string;
  active: boolean;
  stop_requested: boolean;
  message: string;
  created_at: string;
  updated_at: string;
  clips: number;
  videos: number;
  reports: number;
  /** Planned brands with no clips yet; the resume-missing action scrapes them into this run. */
  missing_brands: number;
  /** Which brands those are; only the run list sends it. */
  missing_brand_ids?: string[];
  selection: RunSelection | null;
}

export interface Runs {
  worker_online: boolean;
  saved_brands: SavedBrand[];
  runs: Run[];
  schedule: Schedule | null;
}

/** The weekly round the bot starts by itself. No brand_ids means every saved brand. */
export interface Schedule {
  enabled: boolean;
  time: string;
  weekdays: number[];
  brand_ids: string[] | null;
  stages: Stage[];
  message: string;
  next_run_at: string | null;
}

export interface BrandSummaryRun {
  id: string;
  created_at: string;
  status: string;
  brand_count: number;
}

export interface BrandSummaryBrand {
  id: number;
  name: string;
  clip_count: number;
  report_count: number;
  summary_available: boolean;
}

export interface BrandSummaryPreview {
  run_id: string;
  brand_id: number;
  brand_name: string;
  model: string;
  max_requests: number;
  max_output_tokens: number;
  api_calls_made: number;
  observation_count: number;
  clip_count: number;
  analyzed_clip_count: number;
  team_result_count?: number;
  warnings: string[];
  run_active: boolean;
  fingerprint: string;
}

export interface BrandSummaryStatus {
  job: { id: string; status: string; model: string; fingerprint: string; report: string; message: string } | null;
  saved_report: { id?: string; report: string; model: string; fingerprint: string; source: string } | null;
}

export interface ComparisonSource {
  brand_id: number; brand_name: string; kind: 'saved_report' | 'clip_data';
  origin: string | null; freshness: string | null; clip_count: number; analyzed_clip_count: number;
}

export interface ComparisonQuota { limit: number; used: number; remaining: number; timezone: string }

export interface ComparisonAnalytics {
  selection_date_range: string[] | null;
  clip_count: number;
  analyzed_clip_count: number;
  brands: {
    brand_id: number; brand_name: string; clip_count: number; outside_count: number; unknown_count: number;
    average_views: { value: number | null; count: number };
    sales_per_1000_views: { value: number | null; count: number };
    revenue_per_1000_views: { value: number | null; count: number };
    revenue_per_item: { value: number | null; count: number };
  }[];
}

export interface ComparisonPreview {
  run_id: string; brand_ids: number[]; model: string; sources: ComparisonSource[];
  warnings: string[]; run_active: boolean; input_bytes: number; max_input_bytes: number; fingerprint: string;
  max_requests: number; max_output_tokens: number; quota: ComparisonQuota;
  existing_job_id: string | null;
  period_coverage?: { clip_count: number; brands: { brand_id: number; clip_count: number; outside_count: number; unknown_count: number }[] };
}

export interface SavedSummary {
  id: string; brand_id: number; brand_name: string; model: string;
  source_run_at: string | null; created_at: string; source: 'kalosight' | 'automationflow'; report?: string;
}

export interface ComparisonJob {
  id: string; run_id: string | null; source_run_at?: string | null; brand_ids: number[]; sources: ComparisonSource[];
  status: string; model: string; fingerprint: string; report?: string; message: string;
  model_used?: string;
  usage?: { prompt_token_count?: number; candidates_token_count?: number; thoughts_token_count?: number; total_token_count?: number };
  created_at: string; updated_at: string; ready_to_share: boolean; favorite: boolean;
  selection_date_range: string[] | null;
  analytics?: ComparisonAnalytics | null;
}

export interface ProductMetric { label: string; value: string; per_day: string }

/** The product a clip sells, with its price and sales over the run's date range. */
export interface Product {
  id: string;
  name: string;
  category: string;
  image_url: string;
  url: string;
  price: string;
  commission: string;
  rating: string;
  shipping: string;
  metrics: Record<string, ProductMetric>;
  date_label: string;
  selling_points: string[];
  attributes: Record<string, string>;
  /** Set when the figures come from an earlier round than the clip's. */
  run_date?: string;
}

export interface Observation {
  id: number;
  clip_id: number;
  run_id: string;
  duration_seconds: number | null;
  is_ad: boolean;
  taken_at: string;
  brand: string;
  title: string;
  creator: string;
  brand_rank: number;
  clip_rank: number;
  views: string;
  sales: string;
  revenue: string;
  published: string;
  tiktok_url: string;
  fields: { label: string; value: string; image_urls: string[] }[];
  video_state: string;
  report_state: string;
  product: Product | null;
  requested_stages?: RecordedStage[] | null;
  can_retry_tiktok_link?: boolean;
  tiktok_link_retry_active?: boolean;
  tiktok?: {
    url: string | null; link_status: string;
    metadata_status?: string; comments_status?: string;
    metadata?: Record<string, string | number | null> | null;
    comments?: { text: string; likes: number | null; replies?: { text: string; likes: number | null }[] }[];
    sample_count?: number;
    reply_count?: number;
    link_reason?: string;
    comments_reason?: string;
  } | null;
}

export interface ClipPage {
  count: number;
  page: number;
  page_size: number;
  brands: string[];
  results: Observation[];
}

/** A guess by Gemini, not a measurement. */
export interface LazyViewerGuess { seconds: number; reason: string; buy: number; buy_reason: string }

export interface Report {
  id: number;
  source: 'gemini' | 'team';
  observation_id: number | null;
  text: string;
  lazy_viewer: LazyViewerGuess | null;
  model: string;
  author: string | null;
  created_at: string;
}

export interface Clip {
  id: number;
  title: string;
  duration_seconds: number | null;
  is_ad: boolean;
  creator: string;
  has_video: boolean;
  observations: Observation[];
  reports: Report[];
}

const unreachable = 'ติดต่อเซิร์ฟเวอร์ไม่ได้หรือเซิร์ฟเวอร์ขัดข้อง รอสักครู่แล้วลองใหม่';

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (typeof options.body === 'string') headers.set('Content-Type', 'application/json');
  if (options.method && options.method !== 'GET') {
    const csrf = document.cookie.split('; ').find((value) => value.startsWith('csrftoken='))?.split('=')[1];
    if (csrf) headers.set('X-CSRFToken', csrf);
  }
  const response = await fetch('/api/' + path, { ...options, headers, credentials: 'same-origin' }).catch((failure) => {
    throw failure instanceof TypeError ? new Error(unreachable) : failure;
  });
  if (response.status === 204) return undefined as T;
  const result = await response.json().catch((failure) => {
    // An answer cut off halfway must not pass for an empty one: pages keep what they get.
    if (response.ok) throw failure?.name === 'AbortError' ? failure : new Error(unreachable);
    return {};
  });
  if (!response.ok) {
    if (response.status === 404 && typeof result.detail !== 'string') {
      throw new Error('ไม่พบข้อมูลหรือ API ที่ร้องขอ ตรวจสอบว่า API อัปเดตแล้ว');
    }
    // Django's own 404 text is English and names the model ("No Clip matches the given query.").
    if (response.status === 404 && !/[ก-๙]/.test(result.detail)) throw Object.assign(new Error('ไม่พบข้อมูลนี้ อาจถูกลบไปแล้ว'), { gone: true });
    if (response.status >= 500 && typeof result.detail !== 'string') throw new Error(unreachable);
    throw new Error(typeof result.detail === 'string' && !/credentials|csrf/i.test(result.detail)
      ? result.detail : 'ดำเนินการไม่สำเร็จ ลองเข้าสู่ระบบใหม่หรือตรวจการเชื่อมต่อ');
  }
  return result as T;
}

export function post<T>(path: string, data: object = {}): Promise<T> {
  return api<T>(path, { method: 'POST', body: JSON.stringify(data) });
}
