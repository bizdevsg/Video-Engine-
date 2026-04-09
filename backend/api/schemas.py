from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class GenerateProjectRequest(BaseModel):
    brief: str = Field(..., min_length=3)
    script: Optional[str] = None
    project_name: Optional[str] = None
    platform: str = "tiktok"
    render_video: bool = False
    video_provider: str = "local"
    video_model: str = "sora-2"
    voice: str = "id-ID-GadisNeural"
    fps: int = 24
    width: int = 1080
    height: int = 1920


class ProjectSummary(BaseModel):
    project_id: str
    project_name: str
    created_at: Optional[str] = None
    target_platform: Optional[str] = None
    last_updated: Optional[str] = None
    has_video: bool = False
    video_path: Optional[str] = None
    duration_sec: Optional[float] = None


class MetricPoint(BaseModel):
    day: str
    renders: int
    successRate: float


class DashboardMetricsResponse(BaseModel):
    weekly: List[MetricPoint]
    total_projects: int
    rendered_projects: int


class ProjectDetailResponse(BaseModel):
    manifest: Dict[str, Any]
    script_map: Optional[Dict[str, Any]] = None
    scene_plan: Optional[List[Dict[str, Any]]] = None
    shot_plan: Optional[List[Dict[str, Any]]] = None
    timing_map: Optional[Dict[str, Any]] = None
    prompts: Optional[Dict[str, Any]] = None
    audio_plan: Optional[Dict[str, Any]] = None
    subtitle_plan_resolved: Optional[List[Dict[str, Any]]] = None
    ai_prompt_understanding: Optional[Dict[str, Any]] = None
    generation_plan: Optional[Dict[str, Any]] = None
    render_summary: Optional[Dict[str, Any]] = None


class GenerateProjectResponse(BaseModel):
    project_id: str
    output_dir: str
    manifest: Dict[str, Any]
    scene_count: int
    shot_count: int
    render: Optional[Dict[str, Any]] = None


class ScenePromptUpdateRequest(BaseModel):
    image_prompt: Optional[str] = None
    video_prompt: Optional[str] = None
    negative_prompt: Optional[str] = None
    edit_notes: Optional[str] = None


class SceneRenderRequest(BaseModel):
    video_model: Optional[str] = None
    width: Optional[int] = None
    height: Optional[int] = None
    video_prompt: Optional[str] = None
