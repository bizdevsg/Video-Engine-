import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchDashboardMetrics, fetchProjects } from "@/features/projects/api";

export function useDashboardMetricsQuery() {
  return useQuery({
    queryKey: ["dashboard-metrics"],
    queryFn: fetchDashboardMetrics,
    placeholderData: keepPreviousData,
  });
}

export function useRecentProjectsQuery(limit = 10) {
  return useQuery({
    queryKey: ["projects", limit],
    queryFn: () => fetchProjects(limit),
    placeholderData: keepPreviousData,
  });
}
