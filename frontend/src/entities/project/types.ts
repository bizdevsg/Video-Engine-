export interface MetricPoint {
  day: string;
  renders: number;
  successRate: number;
}

export interface DashboardMetrics {
  weekly: MetricPoint[];
  total_projects: number;
  rendered_projects: number;
}

export interface ProjectSummary {
  project_id: string;
  project_name: string;
  created_at?: string;
  target_platform?: string;
  last_updated?: string;
  has_video: boolean;
  video_path?: string;
  duration_sec?: number;
}

export interface ProjectManifest {
  project_id: string;
  project_name?: string;
  created_at?: string;
  language?: string;
  aspect_ratio?: string;
  target_platform?: string;
  duration_target_sec?: number;
  brief?: string;
  script_source?: string;
  script_text?: string;
  style_id?: string;
  voice_id?: string;
  main_character_id?: string;
  available_assets?: string[];
  rendering_policy?: Record<string, string>;
}

export interface WorkflowScene {
  scene_id: string;
  order?: number;
  purpose?: string;
  narration_text?: string;
  scene_brief?: string;
  scene_visual_intent?: string;
  duration_target_sec?: number;
  primary_shot_type?: string;
  asset_priority?: string[];
  platform_framing?: string;
  start_sec?: number;
  end_sec?: number;
}

export interface WorkflowShot {
  shot_id: string;
  scene_id?: string;
  intent?: string;
  shot_role?: string;
  shot_type?: string;
  duration_sec?: number;
  narration_text?: string;
  required_assets?: string[];
  optional_assets?: string[];
  environment?: string;
  framing?: string;
  camera_motion?: string;
  style?: string;
  edit_notes?: string;
}

export interface WorkflowJob {
  shot_id: string;
  mode: string;
  output_path?: string;
}

export interface GenerationPlan {
  image_jobs?: WorkflowJob[];
  video_jobs?: WorkflowJob[];
  audio_jobs?: Array<{
    voice_id: string;
    mode: string;
    output_path?: string;
  }>;
}

export interface RenderSummary {
  project_id?: string;
  provider?: string;
  model?: string;
  video_path?: string;
  video_download_url?: string;
  audio_download_url?: string;
  audio_path?: string;
  subtitle_path?: string;
  audio_duration_sec?: number;
  duration_sec?: number;
  fps?: number;
  resolution?: {
    width: number;
    height: number;
  };
  voice?: string;
  clips?: Array<{
    scene_id: string;
    output_path?: string;
    status?: string;
    clip_download_url?: string;
    size?: string;
    model_seconds?: number;
  }>;
}

export interface ProjectDetailResponse {
  manifest: ProjectManifest;
  script_map?: Record<string, unknown> | null;
  scene_plan?: WorkflowScene[] | null;
  shot_plan?: WorkflowShot[] | null;
  timing_map?: {
    scene_timing?: Array<{ scene_id: string; start_sec: number; end_sec: number; duration_sec: number }>;
    shot_timing?: Array<{ shot_id: string; scene_id: string; start_sec: number; end_sec: number; duration_sec: number }>;
    total_duration_sec?: number;
  } | null;
  prompts?: {
    image_prompts?: Array<{ shot_id: string; scene_id: string; prompt?: string; negative_prompt?: string }> | null;
    video_prompts?: Array<{ shot_id: string; scene_id: string; prompt?: string; negative_prompt?: string }> | null;
    edit_instructions?: Array<{ shot_id: string; scene_id: string; notes?: string; subtitle_style?: string }> | null;
  } | null;
  audio_plan?: {
    voice_id?: string;
    subtitle_plan?: Array<{ beat_id: string; scene_id: string; start_sec: number; end_sec: number; text: string }>;
    speech_timing?: Array<{ beat_id: string; pace?: string; emotion?: string; pause_after_ms?: number; emphasis_words?: string[] }>;
  } | null;
  subtitle_plan_resolved?: Array<{ scene_id: string; start_sec: number; end_sec: number; text: string }> | null;
  ai_prompt_understanding?: {
    creative_intent?: string;
    script_text?: string;
    source_model?: string;
    beats?: Array<{ intent?: string; text?: string; duration_sec?: number; scene_brief?: string; visual_intent?: string }>;
  } | null;
  generation_plan?: GenerationPlan | null;
  render_summary?: RenderSummary | null;
}

export interface GenerateProjectPayload {
  brief: string;
  script?: string;
  project_name?: string;
  platform: string;
  render_video: boolean;
  video_provider?: string;
  video_model?: string;
  voice?: string;
  fps?: number;
  width?: number;
  height?: number;
}

export interface GenerateProjectResult {
  project_id: string;
  output_dir: string;
  manifest: {
    project_id: string;
    project_name: string;
    script_text: string;
    target_platform: string;
    created_at: string;
  };
  scene_count: number;
  shot_count: number;
  render?: {
    video_path?: string;
    duration_sec?: number;
    voice?: string;
  };
}
