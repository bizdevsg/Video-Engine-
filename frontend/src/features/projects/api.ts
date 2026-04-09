import { apiRequest } from "@/shared/api/http-client";
import type {
  DashboardMetrics,
  GenerateProjectPayload,
  GenerateProjectResult,
  ProjectDetailResponse,
  ProjectSummary,
} from "@/entities/project/types";

export function fetchDashboardMetrics() {
  return apiRequest<DashboardMetrics>("/api/dashboard/metrics");
}

export function fetchProjects(limit = 10) {
  return apiRequest<ProjectSummary[]>(`/api/projects?limit=${limit}`);
}

export function fetchProjectDetail(projectId: string) {
  return apiRequest<ProjectDetailResponse>(`/api/projects/${projectId}`);
}

export function generateProject(payload: GenerateProjectPayload) {
  return apiRequest<GenerateProjectResult>("/api/projects/generate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateScenePrompt(
  projectId: string,
  sceneId: string,
  payload: {
    image_prompt?: string;
    video_prompt?: string;
    negative_prompt?: string;
    edit_notes?: string;
  }
) {
  return apiRequest<{ project_id: string; scene_id: string; updated_rows: number }>(
    `/api/projects/${projectId}/scenes/${sceneId}/prompt`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export function renderScene(
  projectId: string,
  sceneId: string,
  payload?: { video_model?: string; width?: number; height?: number; video_prompt?: string }
) {
  return apiRequest<{ project_id: string; scene_id: string; clip: { clip_download_url?: string } }>(
    `/api/projects/${projectId}/scenes/${sceneId}/render`,
    {
      method: "POST",
      body: JSON.stringify(payload ?? {}),
    }
  );
}
