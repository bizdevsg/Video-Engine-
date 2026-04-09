import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchProjectDetail, fetchProjects } from "@/features/projects/api";

export function useProjectsQuery(limit = 8) {
  return useQuery({
    queryKey: ["projects", limit],
    queryFn: () => fetchProjects(limit),
    placeholderData: keepPreviousData,
  });
}

export function useProjectDetailQuery(projectId?: string | null) {
  return useQuery({
    queryKey: ["project-detail", projectId],
    queryFn: () => fetchProjectDetail(projectId!),
    enabled: Boolean(projectId),
    placeholderData: keepPreviousData,
  });
}
