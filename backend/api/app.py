import os
from pathlib import Path
from typing import List

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
API_ROOT = Path(__file__).resolve().parent
load_dotenv(API_ROOT / ".env", override=False)
load_dotenv(ROOT / ".env", override=False)
load_dotenv(ROOT.parent / ".env", override=False)
load_dotenv(Path.cwd() / ".env", override=False)


def _extract_openai_key_from_file(path: Path) -> str | None:
    if not path.exists():
        return None

    raw_text = path.read_text(encoding="utf-8").strip()
    if not raw_text:
        return None

    for line in raw_text.splitlines():
        value = line.strip()
        if not value or value.startswith("#"):
            continue
        if value.startswith("OPENAI_API_KEY="):
            candidate = value.split("=", 1)[1].strip().strip('"').strip("'")
            if candidate:
                return candidate
        if value.startswith("sk-"):
            return value
    return None


def _load_openai_key_fallback() -> None:
    if os.getenv("OPENAI_API_KEY"):
        return

    candidate_files = [
        API_ROOT / ".env",
        ROOT / ".env",
        ROOT.parent / ".env",
        API_ROOT / "OPENAI_API_KEY",
        API_ROOT / "OPENAI_API_KEY.txt",
    ]
    for file_path in candidate_files:
        key = _extract_openai_key_from_file(file_path)
        if key:
            os.environ["OPENAI_API_KEY"] = key
            return


_load_openai_key_fallback()

from backend.api.schemas import (
    DashboardMetricsResponse,
    GenerateProjectRequest,
    GenerateProjectResponse,
    ProjectDetailResponse,
    ProjectSummary,
    ScenePromptUpdateRequest,
    SceneRenderRequest,
)
from backend.api.service import (
    generate_project,
    get_dashboard_metrics,
    get_project_audio_path,
    get_project_clip_path,
    get_project_detail,
    get_project_video_path,
    list_projects,
    render_project_scene,
    update_scene_prompt,
)


app = FastAPI(title="Video Engine API", version="0.1.0")

allowed_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in allowed_origins.split(",") if origin.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"ok": True}


@app.get("/api/projects", response_model=List[ProjectSummary])
def get_projects(limit: int = Query(default=50, ge=1, le=200)):
    return list_projects(limit=limit)


@app.get("/api/projects/{project_id}", response_model=ProjectDetailResponse)
def get_project(project_id: str):
    data = get_project_detail(project_id)
    if data is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return data


@app.get("/api/projects/{project_id}/video")
def download_project_video(project_id: str):
    video_path = get_project_video_path(project_id)
    if video_path is None:
        raise HTTPException(status_code=404, detail="Rendered video not found")
    return FileResponse(
        path=video_path,
        media_type="video/mp4",
        filename=f"{project_id}.mp4",
    )


@app.get("/api/projects/{project_id}/audio")
def download_project_audio(project_id: str):
    audio_path = get_project_audio_path(project_id)
    if audio_path is None:
        raise HTTPException(status_code=404, detail="Project audio not found")
    media_type = "audio/wav" if audio_path.suffix.lower() == ".wav" else "audio/mpeg"
    return FileResponse(
        path=audio_path,
        media_type=media_type,
        filename=f"{project_id}{audio_path.suffix}",
    )


@app.get("/api/projects/{project_id}/clips/{scene_id}")
def download_project_scene_clip(project_id: str, scene_id: str):
    clip_path = get_project_clip_path(project_id, scene_id)
    if clip_path is None:
        raise HTTPException(status_code=404, detail="Scene clip not found")
    return FileResponse(
        path=clip_path,
        media_type="video/mp4",
        filename=f"{project_id}_{scene_id}.mp4",
    )


@app.post("/api/projects/generate", response_model=GenerateProjectResponse)
def post_generate_project(request: GenerateProjectRequest):
    try:
        return generate_project(request.model_dump())
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"Generate failed: {exc}") from exc


@app.patch("/api/projects/{project_id}/scenes/{scene_id}/prompt")
def patch_scene_prompt(project_id: str, scene_id: str, request: ScenePromptUpdateRequest):
    try:
        return update_scene_prompt(project_id=project_id, scene_id=scene_id, payload=request.model_dump())
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.post("/api/projects/{project_id}/scenes/{scene_id}/render")
def post_scene_render(project_id: str, scene_id: str, request: SceneRenderRequest):
    try:
        return render_project_scene(project_id=project_id, scene_id=scene_id, payload=request.model_dump())
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/dashboard/metrics", response_model=DashboardMetricsResponse)
def get_metrics():
    return get_dashboard_metrics()
