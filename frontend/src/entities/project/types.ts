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

export interface GenerateProjectPayload {
  brief: string;
  script?: string;
  project_name?: string;
  platform: string;
  render_video: boolean;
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
