import json
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional

from Orchestrator import OUTPUT_ROOT, VideoGenerationEngine
from render_video import render_project_video


ROOT = Path(__file__).resolve().parents[2]
PROJECTS_ROOT = OUTPUT_ROOT if OUTPUT_ROOT.is_absolute() else (ROOT / OUTPUT_ROOT).resolve()


def _read_json(path: Path) -> Optional[Dict[str, Any]]:
    if not path.exists():
        return None
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def _project_manifest(project_dir: Path) -> Optional[Dict[str, Any]]:
    return _read_json(project_dir / "planning" / "project_manifest.json")


def list_projects(limit: int = 50) -> List[Dict[str, Any]]:
    if not PROJECTS_ROOT.exists():
        return []

    project_dirs = [item for item in PROJECTS_ROOT.iterdir() if item.is_dir()]
    project_dirs.sort(key=lambda item: item.stat().st_mtime, reverse=True)

    summaries: List[Dict[str, Any]] = []
    for project_dir in project_dirs[:limit]:
        manifest = _project_manifest(project_dir)
        if manifest is None:
            continue

        render_summary = _read_json(project_dir / "renders" / "final" / "render_summary.json")
        summaries.append(
            {
                "project_id": manifest.get("project_id", project_dir.name),
                "project_name": manifest.get("project_name", project_dir.name),
                "created_at": manifest.get("created_at"),
                "target_platform": manifest.get("target_platform"),
                "last_updated": datetime.fromtimestamp(project_dir.stat().st_mtime).isoformat(timespec="seconds"),
                "has_video": render_summary is not None,
                "video_path": render_summary.get("video_path") if render_summary else None,
                "duration_sec": render_summary.get("duration_sec") if render_summary else None,
            }
        )
    return summaries


def get_project_detail(project_id: str) -> Optional[Dict[str, Any]]:
    project_dir = PROJECTS_ROOT / project_id
    manifest = _project_manifest(project_dir)
    if manifest is None:
        return None

    return {
        "manifest": manifest,
        "script_map": _read_json(project_dir / "planning" / "script_map.json"),
        "scene_plan": _read_json(project_dir / "planning" / "scene_plan.json"),
        "shot_plan": _read_json(project_dir / "planning" / "shot_plan.json"),
        "generation_plan": _read_json(project_dir / "generation_plan.json"),
        "render_summary": _read_json(project_dir / "renders" / "final" / "render_summary.json"),
    }


def get_project_video_path(project_id: str) -> Optional[Path]:
    project_dir = PROJECTS_ROOT / project_id
    manifest = _project_manifest(project_dir)
    if manifest is None:
        return None

    video_path = project_dir / "renders" / "final" / f"{project_id}.mp4"
    if video_path.exists():
        return video_path
    return None


def generate_project(payload: Dict[str, Any]) -> Dict[str, Any]:
    engine = VideoGenerationEngine()
    package = engine.run(
        brief=payload["brief"],
        script=payload.get("script"),
        project_name=payload.get("project_name"),
        platform=payload.get("platform"),
    )
    manifest = package["project_manifest"]
    project_dir = PROJECTS_ROOT / manifest["project_id"]

    render_result = None
    if payload.get("render_video"):
        render_result = render_project_video(
            project_dir=project_dir,
            voice=payload.get("voice", "id-ID-GadisNeural"),
            fps=payload.get("fps", 24),
            size=(payload.get("width", 1080), payload.get("height", 1920)),
        )

    return {
        "project_id": manifest["project_id"],
        "output_dir": str(project_dir),
        "manifest": manifest,
        "scene_count": len(package["scene_plan"]),
        "shot_count": len(package["shot_plan"]),
        "render": render_result,
    }


def get_dashboard_metrics() -> Dict[str, Any]:
    projects = list_projects(limit=1000)
    today = datetime.now().date()
    by_day = []
    rendered_count = 0

    for days_ago in range(6, -1, -1):
        target = today - timedelta(days=days_ago)
        todays = [item for item in projects if _parse_date(item.get("created_at")) == target]
        renders = len(todays)
        success = len([item for item in todays if item.get("has_video")])
        if success:
            rendered_count += success
        by_day.append(
            {
                "day": target.strftime("%a"),
                "renders": renders,
                "successRate": round((success / renders) * 100, 1) if renders else 0.0,
            }
        )

    total_rendered = len([item for item in projects if item.get("has_video")])
    return {
        "weekly": by_day,
        "total_projects": len(projects),
        "rendered_projects": total_rendered,
    }


def _parse_date(value: Optional[str]):
    if not value:
        return None
    try:
        return datetime.fromisoformat(value).date()
    except ValueError:
        return None
