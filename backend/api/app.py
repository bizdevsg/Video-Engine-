import os
from typing import List

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from backend.api.schemas import (
    DashboardMetricsResponse,
    GenerateProjectRequest,
    GenerateProjectResponse,
    ProjectDetailResponse,
    ProjectSummary,
)
from backend.api.service import generate_project, get_dashboard_metrics, get_project_detail, get_project_video_path, list_projects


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


@app.post("/api/projects/generate", response_model=GenerateProjectResponse)
def post_generate_project(request: GenerateProjectRequest):
    return generate_project(request.model_dump())


@app.get("/api/dashboard/metrics", response_model=DashboardMetricsResponse)
def get_metrics():
    return get_dashboard_metrics()
