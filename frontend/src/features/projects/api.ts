import { apiRequest } from "@/shared/api/http-client";
import type { DashboardMetrics, GenerateProjectPayload, GenerateProjectResult, ProjectSummary } from "@/entities/project/types";

export function fetchDashboardMetrics() {
  return apiRequest<DashboardMetrics>("/api/dashboard/metrics");
}

export function fetchProjects(limit = 10) {
  return apiRequest<ProjectSummary[]>(`/api/projects?limit=${limit}`);
}

export function generateProject(payload: GenerateProjectPayload) {
  return apiRequest<GenerateProjectResult>("/api/projects/generate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
