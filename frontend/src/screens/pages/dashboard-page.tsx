import { motion } from "framer-motion";
import { Activity, Clock3, FolderOpen, Gauge } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { NewProjectForm } from "@/features/dashboard/new-project-form";
import { useDashboardMetricsQuery, useRecentProjectsQuery } from "@/features/dashboard/queries";

export function DashboardPage() {
  const metricsQuery = useDashboardMetricsQuery();
  const projectsQuery = useRecentProjectsQuery(6);

  const totalProjects = metricsQuery.data?.total_projects ?? 0;
  const renderedProjects = metricsQuery.data?.rendered_projects ?? 0;
  const avgSuccessRate =
    metricsQuery.data?.weekly.length && totalProjects
      ? (
          metricsQuery.data.weekly.reduce((acc, item) => acc + item.successRate, 0) /
          metricsQuery.data.weekly.length
        ).toFixed(1)
      : "0.0";
  const stats = [
    { label: "Project Tercatat", value: String(totalProjects), icon: FolderOpen },
    { label: "Rendered", value: String(renderedProjects), icon: Clock3 },
    { label: "Avg Success", value: `${avgSuccessRate}%`, icon: Gauge },
    { label: "Recent List", value: String(projectsQuery.data?.length ?? 0), icon: Activity },
  ];

  return (
    <section className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="rounded-2xl border bg-card p-6 shadow-sm"
      >
        <h2 className="font-heading text-3xl md:text-4xl">Frontend Starter</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Stack sudah disiapkan untuk workflow video campaign: React Query, form schema, chart analytics, motion, dan PWA service worker.
        </p>
      </motion.div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((item, idx) => (
          <motion.div
            key={item.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: idx * 0.07 }}
          >
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{item.label}</CardDescription>
                <CardTitle>{item.value}</CardTitle>
              </CardHeader>
              <CardContent>
                <item.icon className="size-5 text-primary" />
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <Tabs defaultValue="trend">
        <TabsList>
          <TabsTrigger value="trend">Render Trend</TabsTrigger>
          <TabsTrigger value="form">Project Form</TabsTrigger>
        </TabsList>
        <TabsContent value="trend">
          <Card>
            <CardHeader>
              <CardTitle>Weekly Render Analytics</CardTitle>
              <CardDescription>Recharts + TanStack Query</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              {metricsQuery.isLoading && <p className="text-sm text-muted-foreground">Loading metrics...</p>}
              {metricsQuery.data && (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={metricsQuery.data.weekly}>
                    <defs>
                      <linearGradient id="renderGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0d8db3" stopOpacity={0.8} />
                        <stop offset="95%" stopColor="#0d8db3" stopOpacity={0.08} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="day" />
                    <YAxis />
                    <Tooltip />
                    <Area type="monotone" dataKey="renders" stroke="#0d8db3" fill="url(#renderGradient)" strokeWidth={3} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="form">
          <NewProjectForm />
          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Recent Projects</CardTitle>
              <CardDescription>Data dari backend projects folder.</CardDescription>
            </CardHeader>
            <CardContent>
              {projectsQuery.isLoading && <p className="text-sm text-muted-foreground">Loading projects...</p>}
              {projectsQuery.data?.length ? (
                <div className="space-y-2 text-sm">
                  {projectsQuery.data.map((project) => (
                    <div key={project.project_id} className="rounded-lg border bg-background px-3 py-2">
                      <p className="font-medium">{project.project_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {project.project_id} • {project.target_platform ?? "unknown"} • {project.has_video ? "rendered" : "plan only"}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">Belum ada project ditemukan.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </section>
  );
}
