import { useEffect, useMemo, useState, type ComponentType } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  ArrowRight,
  Clock3,
  Film,
  Layers3,
  Mic,
  Palette,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Target,
  Video,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Textarea } from "@/shared/ui/textarea";
import { cn } from "@/shared/lib/utils";
import { API_BASE_URL } from "@/app/config";
import { generateProject, renderScene, updateScenePrompt } from "@/features/projects/api";
import { useProjectDetailQuery, useProjectsQuery } from "@/features/projects/queries";
import type { ProjectDetailResponse, ProjectSummary } from "@/entities/project/types";

type StageStatus = "complete" | "active" | "queued";

interface WorkflowStage {
  key: string;
  label: string;
  status: StageStatus;
  progress: number;
  summary: string;
  detail: string;
}

const generateSchema = z.object({
  brief: z.string().min(10, "Brief minimal 10 karakter"),
  project_name: z.string().min(2, "Nama project minimal 2 karakter"),
  platform: z.string().min(2, "Platform wajib diisi"),
  video_provider: z.string().min(2, "Video provider wajib diisi"),
  voice: z.string().min(2, "Voice wajib diisi"),
  render_video: z.boolean(),
});

type GenerateFormValues = z.infer<typeof generateSchema>;

const generateDefaults: GenerateFormValues = {
  brief: "Bikin video iklan UGC untuk produk.",
  project_name: "",
  platform: "tiktok",
  video_provider: "local",
  voice: "id-ID-GadisNeural",
  render_video: true,
};

const stageTone: Record<StageStatus, string> = {
  complete: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700",
  active: "border-sky-500/30 bg-sky-500/10 text-sky-700",
  queued: "border-border bg-background text-muted-foreground",
};

function getProjectLabel(project: ProjectSummary) {
  const platform = project.target_platform ? project.target_platform.toUpperCase() : "UNKNOWN";
  const videoState = project.has_video ? "rendered" : "in progress";
  return `${platform} - ${videoState}`;
}

function getInitialProjectId(projects: ProjectSummary[]) {
  const pending = projects.find((item) => !item.has_video);
  return (pending ?? projects[0])?.project_id ?? null;
}

function formatDateTime(value?: string) {
  if (!value) return "unknown";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : format(date, "dd MMM yyyy - HH:mm");
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function buildAssetUrl(path?: string | null) {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${API_BASE_URL}${path}`;
}

function formatSeconds(value?: number | null) {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  return `${value.toFixed(2)}s`;
}

type SceneWithShots = NonNullable<NonNullable<ProjectDetailResponse["scene_plan"]>[number]> & {
  shots?: Array<{
    shot_id: string;
    shot_type?: string;
    duration_sec?: number;
    shot_role?: string;
  }>;
};

function groupScenes(detail?: ProjectDetailResponse | null): SceneWithShots[] {
  const scenes = detail?.scene_plan ?? [];
  const shots = detail?.shot_plan ?? [];

  return scenes.map((scene) => {
    const sceneShots = shots.filter((shot) => shot.scene_id === scene.scene_id);
    return {
      ...scene,
      shots: sceneShots,
    } as SceneWithShots;
  });
}

function buildWorkflowStages(detail?: ProjectDetailResponse | null): WorkflowStage[] {
  const manifest = detail?.manifest;
  const scenePlanReady = Boolean(detail?.scene_plan?.length && detail?.shot_plan?.length && detail?.script_map);
  const generationPlan = detail?.generation_plan;
  const renderSummary = detail?.render_summary;
  const imageJobs = generationPlan?.image_jobs?.length ?? 0;
  const videoJobs = generationPlan?.video_jobs?.length ?? 0;
  const audioJobs = generationPlan?.audio_jobs?.length ?? 0;
  const sceneCount = detail?.scene_plan?.length ?? 0;
  const shotCount = detail?.shot_plan?.length ?? 0;

  const stages: WorkflowStage[] = [
    {
      key: "ingest",
      label: "Project ingest",
      status: manifest ? "complete" : "queued",
      progress: manifest ? 100 : 0,
      summary: "brief, brand rules, asset pack",
      detail: manifest?.project_name ? `Loaded ${manifest.project_name}` : "Waiting for brief intake",
    },
    {
      key: "planning",
      label: "Planning layer",
      status: scenePlanReady ? "complete" : generationPlan ? "active" : "queued",
      progress: scenePlanReady ? 100 : generationPlan ? 72 : 18,
      summary: "script map, scene plan, shot plan",
      detail: sceneCount ? `${sceneCount} scenes - ${shotCount} shots` : "Split brief into production units",
    },
    {
      key: "binding",
      label: "Asset binding",
      status: generationPlan ? "complete" : scenePlanReady ? "active" : "queued",
      progress: generationPlan ? 100 : scenePlanReady ? 66 : 8,
      summary: "character, device, logo, style lock",
      detail: manifest?.main_character_id ? `Locked to ${manifest.main_character_id}` : "Map required assets to shots",
    },
    {
      key: "prompt",
      label: "Prompt compile",
      status: imageJobs && videoJobs ? "complete" : generationPlan ? "active" : "queued",
      progress: imageJobs && videoJobs ? 100 : generationPlan ? 78 : 0,
      summary: "image, video, negative, edit prompts",
      detail: imageJobs || videoJobs ? `${imageJobs} image jobs - ${videoJobs} video jobs` : "Compile per-shot prompt packages",
    },
    {
      key: "image",
      label: "Image anchors",
      status: imageJobs ? "complete" : generationPlan ? "active" : "queued",
      progress: imageJobs ? 100 : generationPlan ? 54 : 0,
      summary: "first frame, alternate, backup",
      detail: imageJobs ? `${imageJobs} anchor frames ready` : "Generate the visual anchor set",
    },
    {
      key: "video",
      label: "Video clips",
      status: videoJobs ? "complete" : generationPlan ? "active" : "queued",
      progress: videoJobs ? 100 : generationPlan ? 46 : 0,
      summary: "image-to-video or avatar clip",
      detail: videoJobs ? `${videoJobs} clips queued` : "Animate each shot from anchor",
    },
    {
      key: "audio",
      label: "Audio timing",
      status: audioJobs ? "complete" : generationPlan ? "active" : "queued",
      progress: audioJobs ? 100 : generationPlan ? 84 : 0,
      summary: "voice, subtitle, emphasis map",
      detail: audioJobs ? `${audioJobs} audio job${audioJobs > 1 ? "s" : ""}` : "Build voiceover and subtitle timing",
    },
    {
      key: "assembly",
      label: "Assembly",
      status: renderSummary ? "complete" : generationPlan ? "active" : "queued",
      progress: renderSummary ? 100 : generationPlan ? 57 : 0,
      summary: "timeline, overlays, music ducking",
      detail: renderSummary?.video_path ? "Final video exported" : "Sync clips, VO, and overlays",
    },
    {
      key: "qc",
      label: "QC + retry",
      status: renderSummary ? "complete" : generationPlan ? "active" : "queued",
      progress: renderSummary ? 100 : generationPlan ? 42 : 0,
      summary: "brand check, subtitle sync, retry scope",
      detail: detail?.manifest?.rendering_policy?.qc_mode ?? "Shot-level retry when needed",
    },
  ];

  if (!renderSummary) {
    const firstActiveIndex = stages.findIndex((stage) => stage.status !== "complete");
    if (firstActiveIndex >= 0) {
      stages[firstActiveIndex] = {
        ...stages[firstActiveIndex],
        status: "active",
        progress: clamp(stages[firstActiveIndex].progress, 24, 88),
      };
    }
  }

  return stages;
}

function HorizontalPipelineBar({ stages }: { stages: WorkflowStage[] }) {
  return (
    <div className="space-y-3">
      <div className="flex overflow-hidden rounded-full border bg-muted/25">
        {stages.map((stage) => (
          <div key={stage.key} className="relative h-3 flex-1 border-r last:border-r-0">
            <div
              className={cn(
                "absolute inset-y-0 left-0 rounded-none",
                stage.status === "complete" ? "bg-emerald-500" : stage.status === "active" ? "bg-sky-500" : "bg-muted"
              )}
              style={{ width: `${stage.progress}%` }}
            />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2 md:grid-cols-5 xl:grid-cols-9">
        {stages.map((stage) => (
          <div key={stage.key} className="rounded-lg border bg-background p-2">
            <p className="text-[11px] font-semibold leading-4">{stage.label}</p>
            <p className="mt-1 text-[10px] text-muted-foreground">{stage.progress}%</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Pill({ label, active = false }: { label: string; active?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-medium",
        active ? "border-primary/30 bg-primary/10 text-primary" : "border-border bg-background text-muted-foreground"
      )}
    >
      {label}
    </span>
  );
}

export function WorkflowPage() {
  const projectsQuery = useProjectsQuery(10);
  const queryClient = useQueryClient();
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [generateMessage, setGenerateMessage] = useState<string | null>(null);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const form = useForm<GenerateFormValues>({
    resolver: zodResolver(generateSchema),
    defaultValues: generateDefaults,
  });

  const generateMutation = useMutation({
    mutationFn: generateProject,
    onSuccess: async (result) => {
      setGenerateError(null);
      setGenerateMessage(`Run selesai: ${result.project_id} (${result.scene_count} scenes, ${result.shot_count} shots).`);
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      await queryClient.invalidateQueries({ queryKey: ["dashboard-metrics"] });
      setSelectedProjectId(result.project_id);
      void queryClient.invalidateQueries({ queryKey: ["project-detail", result.project_id] });
      form.reset({ ...generateDefaults, project_name: "" });
    },
    onError: (error) => {
      setGenerateMessage(null);
      const message = error instanceof Error ? error.message : "Gagal generate project";
      setGenerateError(message);
    },
  });

  const onSubmit = (values: GenerateFormValues) => {
    setGenerateMessage(null);
    setGenerateError(null);
    generateMutation.mutate({
      brief: values.brief,
      project_name: values.project_name || undefined,
      platform: values.platform,
      render_video: values.render_video,
      video_provider: values.video_provider,
      video_model: values.video_provider === "sora-2" ? "sora-2" : undefined,
      voice: values.voice,
    });
  };

  useEffect(() => {
    if (!selectedProjectId && projectsQuery.data?.length) {
      setSelectedProjectId(getInitialProjectId(projectsQuery.data));
    }
  }, [projectsQuery.data, selectedProjectId]);

  const selectedProject = useMemo(
    () => projectsQuery.data?.find((project) => project.project_id === selectedProjectId) ?? projectsQuery.data?.[0] ?? null,
    [projectsQuery.data, selectedProjectId]
  );

  const projectDetailQuery = useProjectDetailQuery(selectedProject?.project_id ?? null);
  const detail = projectDetailQuery.data;
  const scenes = useMemo(() => groupScenes(detail), [detail]);
  const stages = useMemo(() => buildWorkflowStages(detail), [detail]);
  const completeStages = stages.filter((stage) => stage.status === "complete").length;
  const overallProgress = Math.round((completeStages / stages.length) * 100);
  const activeStage = stages.find((stage) => stage.status === "active") ?? stages[0];

  const renderReady = Boolean(detail?.render_summary);
  const renderSummary = detail?.render_summary;
  const videoUrl = buildAssetUrl(renderSummary?.video_download_url ?? (selectedProject?.project_id ? `/api/projects/${selectedProject.project_id}/video` : null));
  const audioUrl = buildAssetUrl(renderSummary?.audio_download_url ?? (selectedProject?.project_id ? `/api/projects/${selectedProject.project_id}/audio` : null));
  const clipList = renderSummary?.clips ?? [];
  const projectLabel = selectedProject ? getProjectLabel(selectedProject) : "No project selected";
  const brief = detail?.manifest?.brief ?? "Select a project to inspect the production workflow in a single screen.";
  const availableAssets = detail?.manifest?.available_assets ?? [];
  const renderPolicy = detail?.manifest?.rendering_policy ?? {};
  const currentShotCount = detail?.shot_plan?.length ?? 0;
  const currentSceneCount = detail?.scene_plan?.length ?? 0;
  const estimatedDuration = detail?.manifest?.duration_target_sec ?? detail?.render_summary?.duration_sec ?? 0;

  return (
    <section className="flex h-full min-h-0 flex-col gap-4">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="overflow-hidden rounded-[1.5rem] border bg-card/95 shadow-[0_20px_80px_-40px_rgba(15,23,42,0.45)]"
      >
        <div className="grid gap-0 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="relative overflow-hidden p-6">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,_rgba(13,141,179,0.22),_transparent_35%),radial-gradient(circle_at_70%_0%,_rgba(255,184,77,0.18),_transparent_28%)]" />
            <div className="relative flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                  <Sparkles className="size-3.5" />
                  Workflow Console
                </span>
                <span className="rounded-full border border-border bg-background px-3 py-1 text-xs text-muted-foreground">
                  One screen for brief to final export
                </span>
              </div>
              <div className="space-y-3">
                <h2 className="max-w-3xl font-heading text-3xl leading-tight md:text-5xl">
                  Visual workflow untuk planning, progress, dan retry tanpa bolak-balik layar.
                </h2>
                <p className="max-w-2xl text-sm leading-6 text-muted-foreground md:text-base">
                  Setiap step pipeline ditampilkan sebagai unit kerja yang jelas: project ingest, scene plan, asset binding,
                  prompt compile, image anchors, video clips, audio, assembly, dan QC.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Pill label={`Target ${selectedProject?.target_platform ?? detail?.manifest?.target_platform ?? "tiktok"}`} active />
                <Pill label={detail?.manifest?.aspect_ratio ?? "9:16"} />
                <Pill label={`${currentSceneCount} scenes`} />
                <Pill label={`${currentShotCount} shots`} />
                <Pill label={renderReady ? "rendered" : "in progress"} active={!renderReady} />
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border bg-background/80 p-4">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Brief</p>
                  <p className="mt-2 line-clamp-3 text-sm leading-6">{brief}</p>
                </div>
                <div className="rounded-xl border bg-background/80 p-4">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Assets</p>
                  <p className="mt-2 text-2xl font-semibold">{availableAssets.length}</p>
                  <p className="text-xs text-muted-foreground">Referenced by the binding layer</p>
                </div>
                <div className="rounded-xl border bg-background/80 p-4">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Duration</p>
                  <p className="mt-2 text-2xl font-semibold">{estimatedDuration ? `${estimatedDuration}s` : "-"}</p>
                  <p className="text-xs text-muted-foreground">Target or final export length</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 border-t bg-background/60 p-6 lg:border-l lg:border-t-0">
            <div className="rounded-2xl border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Run prompt</p>
                  <h3 className="mt-1 font-heading text-xl">Run pipeline from one brief</h3>
                </div>
                <Sparkles className="size-5 text-primary" />
              </div>
              <form className="mt-4 space-y-3" onSubmit={form.handleSubmit(onSubmit)}>
                <div className="space-y-1.5">
                  <Label htmlFor="project_name" className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    Project name
                  </Label>
                  <Input id="project_name" placeholder="campaign_ai_01" {...form.register("project_name")} />
                  {form.formState.errors.project_name && (
                    <p className="text-xs text-destructive">{form.formState.errors.project_name.message}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="brief" className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    Brief / prompt
                  </Label>
                  <Textarea id="brief" rows={4} placeholder="Tulis brief campaign di sini..." {...form.register("brief")} />
                  {form.formState.errors.brief && <p className="text-xs text-destructive">{form.formState.errors.brief.message}</p>}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="platform" className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                      Platform
                    </Label>
                    <Input id="platform" placeholder="tiktok" {...form.register("platform")} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="video_provider" className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                      Video provider
                    </Label>
                    <select
                      id="video_provider"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                      {...form.register("video_provider")}
                    >
                      <option value="local">Local pipeline</option>
                      <option value="sora-2">OpenAI Sora-2</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="voice" className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                    Voice
                  </Label>
                  <Input id="voice" placeholder="id-ID-GadisNeural" {...form.register("voice")} />
                </div>
                <label className="flex items-center gap-2 rounded-xl border bg-muted/20 px-3 py-2 text-sm">
                  <input type="checkbox" className="size-4 rounded border-input" {...form.register("render_video")} />
                  Render video setelah generate
                </label>
                {generateMessage && <p className="text-xs text-emerald-600">{generateMessage}</p>}
                {generateError && <p className="text-xs text-destructive">{generateError}</p>}
                <Button type="submit" className="w-full gap-2" disabled={generateMutation.isPending}>
                  {generateMutation.isPending ? "Running..." : "Run Prompt"}
                </Button>
              </form>
            </div>

            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Selected project</p>
                <h3 className="mt-2 font-heading text-2xl">{selectedProject?.project_name ?? "No project selected"}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{projectLabel}</p>
              </div>
              <div className="relative flex size-24 items-center justify-center rounded-full p-2">
                <div
                  className="absolute inset-2 rounded-full bg-card"
                  style={{
                    background: `conic-gradient(hsl(var(--primary)) ${overallProgress}%, hsl(var(--muted)) 0)`,
                  }}
                />
                <div className="relative z-10 flex size-16 flex-col items-center justify-center rounded-full bg-background text-center">
                  <span className="text-lg font-semibold">{overallProgress}%</span>
                  <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">progress</span>
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border bg-card p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Created</p>
                <p className="mt-2 text-sm font-medium">{formatDateTime(selectedProject?.created_at)}</p>
              </div>
              <div className="rounded-xl border bg-card p-4">
                <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Last updated</p>
                <p className="mt-2 text-sm font-medium">{formatDateTime(selectedProject?.last_updated)}</p>
              </div>
            </div>

            <div className="rounded-2xl border bg-card p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Project queue</p>
                  <p className="mt-1 text-sm text-muted-foreground">Pick a project without leaving the screen.</p>
                </div>
                <Button variant="outline" size="sm" className="gap-2">
                  <RefreshCcw className="size-4" />
                  Refresh
                </Button>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {projectsQuery.data?.map((project) => {
                  const active = project.project_id === selectedProject?.project_id;
                  return (
                    <button
                      key={project.project_id}
                      type="button"
                      onClick={() => setSelectedProjectId(project.project_id)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-left text-xs transition hover:-translate-y-0.5",
                        active
                          ? "border-primary bg-primary/10 text-primary shadow-sm"
                          : "border-border bg-background text-muted-foreground hover:border-primary/30 hover:text-foreground"
                      )}
                    >
                      <span className="block font-medium">{project.project_name}</span>
                      <span className="block text-[10px] opacity-80">{getProjectLabel(project)}</span>
                    </button>
                  );
                })}
                {!projectsQuery.data?.length && (
                  <p className="text-sm text-muted-foreground">No project found in backend.</p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Final preview</p>
                  <p className="mt-1 text-sm text-muted-foreground">Preview dan download langsung dari output backend.</p>
                </div>
                {renderSummary?.provider && (
                  <span className="rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary">
                    {renderSummary.provider}
                  </span>
                )}
              </div>

              {renderReady && videoUrl ? (
                <div className="mt-3 space-y-3">
                  <video controls className="w-full rounded-xl border bg-black/90" src={videoUrl} />
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={videoUrl}
                      download={`${selectedProject?.project_id ?? "project"}.mp4`}
                      className="inline-flex items-center rounded-md border border-primary/30 bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
                    >
                      Download video
                    </a>
                    {audioUrl && (
                      <a
                        href={audioUrl}
                        download={`${selectedProject?.project_id ?? "project"}_voice.wav`}
                        className="inline-flex items-center rounded-md border px-3 py-2 text-xs font-semibold text-foreground"
                      >
                        Download audio
                      </a>
                    )}
                  </div>
                  {audioUrl && (
                    <audio controls className="w-full">
                      <source src={audioUrl} />
                    </audio>
                  )}
                  {!!clipList.length && (
                    <div className="space-y-1.5 rounded-xl border bg-muted/20 p-3">
                      <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Scene clips</p>
                      <div className="flex flex-wrap gap-2">
                        {clipList.map((clip) => {
                          const clipUrl = buildAssetUrl(
                            clip.clip_download_url ?? (selectedProject?.project_id ? `/api/projects/${selectedProject.project_id}/clips/${clip.scene_id}` : null)
                          );
                          if (!clipUrl) return null;
                          return (
                            <a
                              key={clip.scene_id}
                              href={clipUrl}
                              download={`${selectedProject?.project_id ?? "project"}_${clip.scene_id}.mp4`}
                              className="rounded-full border bg-background px-3 py-1 text-xs text-muted-foreground hover:border-primary/30 hover:text-foreground"
                            >
                              {clip.scene_id}
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">Belum ada hasil render. Aktifkan `Render video setelah generate` lalu submit.</p>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      <div className="grid min-h-0 gap-4 xl:grid-cols-[290px_minmax(0,1fr)_360px]">
        <Card className="flex min-h-0 flex-col overflow-hidden">
          <CardHeader className="space-y-2 border-b bg-muted/20">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Layers3 className="size-5 text-primary" />
              Pipeline Map
            </CardTitle>
            <CardDescription>Derived from the current project manifest and planning artifacts.</CardDescription>
          </CardHeader>
          <CardContent className="min-h-0 flex-1 overflow-auto pt-4">
            <HorizontalPipelineBar stages={stages} />
          </CardContent>
        </Card>

        <div className="grid min-h-0 gap-4">
          <Card className="flex min-h-0 flex-col overflow-hidden">
            <CardHeader className="border-b bg-muted/20">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Film className="size-5 text-primary" />
                Scene Board
              </CardTitle>
              <CardDescription>Scene and shot structure for the selected project.</CardDescription>
            </CardHeader>
            <CardContent className="min-h-0 flex-1 overflow-auto pt-4">
              <div className="space-y-4">
                {scenes.map((scene) => (
                  <SceneCard
                    key={scene.scene_id}
                    scene={scene}
                    projectId={selectedProject?.project_id ?? null}
                    videoModel={detail?.render_summary?.model ?? "sora-2"}
                    imagePrompts={detail?.prompts?.image_prompts ?? []}
                    videoPrompts={detail?.prompts?.video_prompts ?? []}
                    editInstructions={detail?.prompts?.edit_instructions ?? []}
                    subtitleRows={detail?.subtitle_plan_resolved ?? detail?.audio_plan?.subtitle_plan ?? []}
                    clips={detail?.render_summary?.clips ?? []}
                  />
                ))}
                {!scenes.length && (
                  <div className="flex h-64 items-center justify-center rounded-2xl border border-dashed bg-muted/20 text-sm text-muted-foreground">
                    Waiting for scene_plan.json
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader className="border-b bg-muted/20">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Target className="size-5 text-primary" />
                Asset Contract
              </CardTitle>
              <CardDescription>Everything the model should keep stable across the pipeline.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 pt-4 md:grid-cols-2">
              <KeyMetric label="Style lock" value={detail?.manifest?.style_id ?? "-"} icon={Palette} />
              <KeyMetric label="Voice" value={detail?.manifest?.voice_id ?? "-" } icon={Mic} />
              <KeyMetric label="Retry policy" value={renderPolicy.qc_mode ?? "shot_level_retry"} icon={ShieldCheck} />
              <KeyMetric label="Render mode" value={renderPolicy.video_mode ?? "scene_clip_per_shot"} icon={Video} />
            </CardContent>
          </Card>
        </div>

        <Card className="flex min-h-0 flex-col overflow-hidden">
          <CardHeader className="border-b bg-muted/20">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Clock3 className="size-5 text-primary" />
              Live Task Monitor
            </CardTitle>
            <CardDescription>Progress view per pipeline task, with the current active phase highlighted.</CardDescription>
          </CardHeader>
          <CardContent className="min-h-0 flex-1 overflow-auto pt-4">
            <div className="space-y-4">
              <div className="rounded-2xl border bg-card p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Active phase</p>
                    <p className="mt-1 text-lg font-semibold">{activeStage?.label ?? "Queue idle"}</p>
                  </div>
                  <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-medium", stageTone[activeStage?.status ?? "queued"])}>
                    {activeStage?.status ?? "queued"}
                  </span>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{activeStage?.detail ?? "Waiting for the first step to begin."}</p>
                <div className="mt-4 h-2 rounded-full bg-muted">
                  <div className="h-2 rounded-full bg-primary transition-all" style={{ width: `${activeStage?.progress ?? 0}%` }} />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Estimated state based on the available backend artifacts.</p>
              </div>

              {stages.slice(2, 8).map((stage) => (
                <div key={stage.key} className="rounded-2xl border bg-background/70 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{stage.label}</p>
                      <p className="text-xs text-muted-foreground">{stage.summary}</p>
                    </div>
                    <span className={cn("rounded-full border px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.16em]", stageTone[stage.status])}>
                      {stage.status}
                    </span>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-muted">
                    <div className="h-2 rounded-full bg-primary/85 transition-all" style={{ width: `${stage.progress}%` }} />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>{stage.detail}</span>
                    <span>{stage.progress}%</span>
                  </div>
                </div>
              ))}

              <div className="rounded-2xl border border-dashed bg-muted/20 p-4">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <ArrowRight className="size-4 text-primary" />
                  Retry scope
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {renderPolicy.qc_mode ?? "shot_level_retry"} keeps failures isolated so one bad scene does not force a full rerun.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

function SceneCard({
  scene,
  projectId,
  videoModel,
  imagePrompts,
  videoPrompts,
  editInstructions,
  subtitleRows,
  clips,
}: {
  scene: SceneWithShots;
  projectId: string | null;
  videoModel: string;
  imagePrompts: Array<{ shot_id: string; scene_id: string; prompt?: string; negative_prompt?: string }>;
  videoPrompts: Array<{ shot_id: string; scene_id: string; prompt?: string; negative_prompt?: string }>;
  editInstructions: Array<{ shot_id: string; scene_id: string; notes?: string; subtitle_style?: string }>;
  subtitleRows: Array<{ scene_id: string; start_sec: number; end_sec: number; text: string }>;
  clips: Array<{ scene_id: string; clip_download_url?: string; output_path?: string }>;
}) {
  const queryClient = useQueryClient();
  const shots = scene.shots ?? [];
  const totalDuration = scene.duration_target_sec ?? shots.reduce((acc, shot) => acc + (shot.duration_sec ?? 0), 0);
  const sceneImagePrompt = imagePrompts.find((item) => item.scene_id === scene.scene_id);
  const sceneVideoPrompt = videoPrompts.find((item) => item.scene_id === scene.scene_id);
  const sceneEditPrompt = editInstructions.find((item) => item.scene_id === scene.scene_id);
  const subtitleRow = subtitleRows.find((item) => item.scene_id === scene.scene_id);
  const sceneClip = clips.find((item) => item.scene_id === scene.scene_id);
  const sceneClipUrl = buildAssetUrl(sceneClip?.clip_download_url ?? (projectId ? `/api/projects/${projectId}/clips/${scene.scene_id}` : null));
  const [imagePromptValue, setImagePromptValue] = useState(sceneImagePrompt?.prompt ?? "");
  const [videoPromptValue, setVideoPromptValue] = useState(sceneVideoPrompt?.prompt ?? "");
  const [negativePromptValue, setNegativePromptValue] = useState(sceneVideoPrompt?.negative_prompt ?? sceneImagePrompt?.negative_prompt ?? "");
  const [editNotesValue, setEditNotesValue] = useState(sceneEditPrompt?.notes ?? "");
  const [sceneMessage, setSceneMessage] = useState<string | null>(null);
  const [sceneError, setSceneError] = useState<string | null>(null);

  useEffect(() => {
    setImagePromptValue(sceneImagePrompt?.prompt ?? "");
    setVideoPromptValue(sceneVideoPrompt?.prompt ?? "");
    setNegativePromptValue(sceneVideoPrompt?.negative_prompt ?? sceneImagePrompt?.negative_prompt ?? "");
    setEditNotesValue(sceneEditPrompt?.notes ?? "");
  }, [scene.scene_id, sceneImagePrompt?.prompt, sceneVideoPrompt?.prompt, sceneVideoPrompt?.negative_prompt, sceneImagePrompt?.negative_prompt, sceneEditPrompt?.notes]);

  const savePromptMutation = useMutation({
    mutationFn: async () => {
      if (!projectId) throw new Error("No project selected");
      return updateScenePrompt(projectId, scene.scene_id, {
        image_prompt: imagePromptValue,
        video_prompt: videoPromptValue,
        negative_prompt: negativePromptValue,
        edit_notes: editNotesValue,
      });
    },
    onSuccess: async () => {
      setSceneError(null);
      setSceneMessage("Prompt scene tersimpan.");
      if (projectId) {
        await queryClient.invalidateQueries({ queryKey: ["project-detail", projectId] });
      }
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : "Gagal simpan prompt scene";
      setSceneMessage(null);
      setSceneError(message);
    },
  });

  const renderSceneMutation = useMutation({
    mutationFn: async () => {
      if (!projectId) throw new Error("No project selected");
      return renderScene(projectId, scene.scene_id, {
        video_model: videoModel || "sora-2",
        video_prompt: videoPromptValue,
      });
    },
    onSuccess: async () => {
      setSceneError(null);
      setSceneMessage("Render scene selesai. Preview clip sudah diupdate.");
      if (projectId) {
        await queryClient.invalidateQueries({ queryKey: ["project-detail", projectId] });
        await queryClient.invalidateQueries({ queryKey: ["projects"] });
      }
    },
    onError: (error) => {
      const message = error instanceof Error ? error.message : "Gagal render scene";
      setSceneMessage(null);
      setSceneError(message);
    },
  });

  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              {scene.scene_id}
            </span>
            <span className="rounded-full border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              {scene.purpose ?? "scene"}
            </span>
          </div>
          <h4 className="mt-2 text-lg font-semibold">{scene.narration_text}</h4>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{scene.scene_brief}</p>
          {scene.scene_visual_intent && <p className="mt-1 text-xs text-muted-foreground">Visual intent: {scene.scene_visual_intent}</p>}
        </div>
        <div className="rounded-xl border bg-muted/30 px-3 py-2 text-right">
          <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Duration</p>
          <p className="text-sm font-semibold">{totalDuration ? `${totalDuration.toFixed(1)}s` : "-"}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {formatSeconds(scene.start_sec)} - {formatSeconds(scene.end_sec)}
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto]">
        <div className="rounded-xl border bg-background p-3">
          <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Shot stack</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {shots.map((shot) => (
              <span key={shot.shot_id} className="inline-flex items-center gap-1 rounded-full border bg-muted/40 px-2.5 py-1 text-[11px] text-muted-foreground">
                <span className="font-semibold text-foreground">{shot.shot_id}</span>
                <span className="opacity-80">{shot.shot_type ?? shot.shot_role ?? "shot"}</span>
              </span>
            ))}
            {!shots.length && <span className="text-sm text-muted-foreground">No shot plan attached yet.</span>}
          </div>
        </div>
        <div className="rounded-xl border bg-background p-3 md:min-w-44">
          <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Asset priority</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(scene.asset_priority ?? []).map((asset) => (
              <span key={asset} className="rounded-full border border-dashed px-2.5 py-1 text-[11px] text-muted-foreground">
                {asset}
              </span>
            ))}
            {!scene.asset_priority?.length && <span className="text-sm text-muted-foreground">No required assets.</span>}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <div className="rounded-xl border bg-background p-3">
          <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Audio timing</p>
          <p className="mt-2 text-sm font-medium">
            {subtitleRow ? `${formatSeconds(subtitleRow.start_sec)} - ${formatSeconds(subtitleRow.end_sec)}` : "No subtitle timing"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">{subtitleRow?.text ?? "No subtitle text for this scene yet."}</p>
        </div>
        <div className="rounded-xl border bg-background p-3">
          <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">Scene preview clip</p>
          {sceneClipUrl ? (
            <div className="mt-2 space-y-2">
              <video controls className="w-full rounded-lg border bg-black/90" src={sceneClipUrl} />
              <a
                href={sceneClipUrl}
                download={`${projectId ?? "project"}_${scene.scene_id}.mp4`}
                className="inline-flex rounded-md border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:border-primary/30 hover:text-foreground"
              >
                Download {scene.scene_id}
              </a>
            </div>
          ) : (
            <p className="mt-2 text-xs text-muted-foreground">Clip belum tersedia untuk scene ini.</p>
          )}
        </div>
      </div>

      <details className="mt-4 rounded-xl border bg-background p-3" open>
        <summary className="cursor-pointer text-sm font-medium">Scene prompt breakdown (editable)</summary>
        <div className="mt-3 grid gap-3">
          <PromptEditor label="Image Prompt" value={imagePromptValue} onChange={setImagePromptValue} />
          <PromptEditor label="Video Prompt" value={videoPromptValue} onChange={setVideoPromptValue} />
          <PromptEditor label="Edit Instructions" value={editNotesValue} onChange={setEditNotesValue} />
          <PromptEditor label="Negative Prompt" value={negativePromptValue} onChange={setNegativePromptValue} />
          {sceneMessage && <p className="text-xs text-emerald-600">{sceneMessage}</p>}
          {sceneError && <p className="text-xs text-destructive">{sceneError}</p>}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => savePromptMutation.mutate()}
              disabled={!projectId || savePromptMutation.isPending}
            >
              {savePromptMutation.isPending ? "Saving..." : "Save Prompt"}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => renderSceneMutation.mutate()}
              disabled={!projectId || renderSceneMutation.isPending}
            >
              {renderSceneMutation.isPending ? "Rendering scene..." : "Render Scene"}
            </Button>
          </div>
        </div>
      </details>
    </div>
  );
}

function PromptEditor({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="rounded-lg border bg-muted/20 p-2.5">
      <p className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <Textarea value={value} onChange={(event) => onChange(event.target.value)} rows={4} className="mt-1 text-xs leading-5" />
    </div>
  );
}

function KeyMetric({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
        <Icon className="size-4 text-primary" />
      </div>
      <p className="mt-3 text-sm font-medium break-all">{value}</p>
    </div>
  );
}
