from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class GenerateProjectRequest(BaseModel):
    brief: str = Field(..., min_length=3)
    script: Optional[str] = None
    project_name: Optional[str] = None
    platform: str = "tiktok"
    render_video: bool = False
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
    generation_plan: Optional[Dict[str, Any]] = None
    render_summary: Optional[Dict[str, Any]] = None


class GenerateProjectResponse(BaseModel):
    project_id: str
    output_dir: str
    manifest: Dict[str, Any]
    scene_count: int
    shot_count: int
    render: Optional[Dict[str, Any]] = None
