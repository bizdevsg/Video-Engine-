import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { z } from "zod";
import ReactMarkdown from "react-markdown";
import { Sparkles } from "lucide-react";
import { API_BASE_URL } from "@/app/config";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/shared/ui/dialog";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { Textarea } from "@/shared/ui/textarea";
import { generateProject } from "@/features/projects/api";
import type { GenerateProjectResult } from "@/entities/project/types";

const projectSchema = z.object({
  name: z.string().min(3, "Minimal 3 karakter"),
  objective: z.string().min(10, "Objective terlalu pendek"),
  narrator: z.string().min(2, "Nama host wajib"),
  platform: z.string().min(2, "Platform wajib"),
  renderVideo: z.boolean(),
  voice: z.string().min(2, "Voice wajib diisi"),
});

type ProjectFormData = z.infer<typeof projectSchema>;

const defaultValues: ProjectFormData = {
  name: "",
  objective: "",
  narrator: "",
  platform: "tiktok",
  renderVideo: true,
  voice: "id-ID-GadisNeural",
};

export function NewProjectForm() {
  const [open, setOpen] = useState(false);
  const [markdownPreview, setMarkdownPreview] = useState("");
  const [lastResult, setLastResult] = useState<GenerateProjectResult | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const queryClient = useQueryClient();

  const form = useForm<ProjectFormData>({
    resolver: zodResolver(projectSchema),
    defaultValues,
  });

  const createProjectMutation = useMutation({
    mutationFn: generateProject,
    onSuccess: (result) => {
      const doc = `## ${result.manifest.project_name}
**Project ID:** ${result.project_id}  
**Platform:** ${result.manifest.target_platform}  
**Tanggal:** ${format(new Date(result.manifest.created_at), "dd MMMM yyyy")}

### Script
${result.manifest.script_text}

### Output
- Scene: ${result.scene_count}
- Shot: ${result.shot_count}
- Folder: \`${result.output_dir}\`
${result.render ? `- Video: \`${result.render.video_path ?? "-"}\`\n- Duration: ${result.render.duration_sec ?? 0}s\n- Voice: ${result.render.voice ?? "-"}` : "- Video: belum dirender"}`;
      setMarkdownPreview(doc);
      setLastResult(result);
      setSubmitError(null);
      setOpen(false);
      form.reset(defaultValues);
      void queryClient.invalidateQueries({ queryKey: ["dashboard-metrics"] });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
    onError: (error) => {
      setLastResult(null);
      setSubmitError(error instanceof Error ? error.message : "Gagal generate project");
    },
  });

  const onSubmit = (values: ProjectFormData) => {
    createProjectMutation.mutate({
      brief: `${values.objective}. Host talent: ${values.narrator}.`,
      project_name: values.name,
      platform: values.platform,
      render_video: values.renderVideo,
      voice: values.voice,
    });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button className="w-full justify-center gap-2 lg:w-auto">
            <Sparkles className="size-4" />
            New Project
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Campaign</DialogTitle>
            <DialogDescription>Form ini pakai React Hook Form + Zod.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <div className="space-y-1.5">
              <Label htmlFor="name">Project Name</Label>
              <Input id="name" placeholder="campaign_ai_id" {...form.register("name")} />
              {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="narrator">Host Talent</Label>
              <Input id="narrator" placeholder="Stacy" {...form.register("narrator")} />
              {form.formState.errors.narrator && (
                <p className="text-xs text-destructive">{form.formState.errors.narrator.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="platform">Platform</Label>
              <Input id="platform" placeholder="tiktok" {...form.register("platform")} />
              {form.formState.errors.platform && <p className="text-xs text-destructive">{form.formState.errors.platform.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="objective">Objective</Label>
              <Textarea id="objective" placeholder="Bikin iklan UGC untuk produk..." {...form.register("objective")} />
              {form.formState.errors.objective && (
                <p className="text-xs text-destructive">{form.formState.errors.objective.message}</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="voice">Voice</Label>
              <Input id="voice" placeholder="id-ID-GadisNeural" {...form.register("voice")} />
              {form.formState.errors.voice && <p className="text-xs text-destructive">{form.formState.errors.voice.message}</p>}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 rounded border-input" {...form.register("renderVideo")} />
              Render video setelah generate project
            </label>
            {submitError && <p className="text-xs text-destructive">{submitError}</p>}
            <DialogFooter>
              <Button type="submit" disabled={createProjectMutation.isPending}>
                {createProjectMutation.isPending
                  ? form.watch("renderVideo")
                    ? "Generating + Rendering..."
                    : "Generating..."
                  : form.watch("renderVideo")
                    ? "Generate + Render Video"
                    : "Generate Blueprint"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <div className="rounded-xl border bg-card p-4">
        <h3 className="mb-2 font-heading text-lg">Markdown Blueprint</h3>
        {markdownPreview ? (
          <div className="space-y-3">
            <article className="prose prose-sm max-w-none">
              <ReactMarkdown>{markdownPreview}</ReactMarkdown>
            </article>
            {lastResult?.render && (
              <Button asChild size="sm">
                <a href={`${API_BASE_URL}/api/projects/${lastResult.project_id}/video`} download={`${lastResult.project_id}.mp4`}>
                  Download Video
                </a>
              </Button>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Submit form untuk lihat preview `react-markdown`.</p>
        )}
      </div>
    </div>
  );
}
