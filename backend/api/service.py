import json
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional

ROOT = Path(__file__).resolve().parents[2]
PROJECTS_ROOT = (ROOT / "projects").resolve()


def _read_json(path: Path) -> Optional[Dict[str, Any]]:
    if not path.exists():
        return None
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def _read_json_array(path: Path) -> List[Dict[str, Any]]:
    if not path.exists():
        return []
    with path.open("r", encoding="utf-8") as handle:
        payload = json.load(handle)
    return payload if isinstance(payload, list) else []


def _write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2, ensure_ascii=False)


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

    render_summary = _read_json(project_dir / "renders" / "final" / "render_summary.json")
    if render_summary:
        render_summary.setdefault("video_download_url", f"/api/projects/{project_id}/video")
        audio_path = render_summary.get("audio_path")
        if audio_path:
            render_summary.setdefault("audio_download_url", f"/api/projects/{project_id}/audio")

    return {
        "manifest": manifest,
        "script_map": _read_json(project_dir / "planning" / "script_map.json"),
        "scene_plan": _read_json(project_dir / "planning" / "scene_plan.json"),
        "shot_plan": _read_json(project_dir / "planning" / "shot_plan.json"),
        "timing_map": _read_json(project_dir / "planning" / "timing_map.json"),
        "prompts": {
            "image_prompts": _read_json(project_dir / "prompts" / "image_prompts.json"),
            "video_prompts": _read_json(project_dir / "prompts" / "video_prompts.json"),
            "edit_instructions": _read_json(project_dir / "prompts" / "edit_instructions.json"),
        },
        "audio_plan": _read_json(project_dir / "renders" / "audio" / "audio_plan.json"),
        "subtitle_plan_resolved": _read_json(project_dir / "renders" / "audio" / "subtitle_plan_resolved.json"),
        "ai_prompt_understanding": _read_json(project_dir / "ai_prompt_understanding.json"),
        "generation_plan": _read_json(project_dir / "generation_plan.json"),
        "render_summary": render_summary,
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


def get_project_audio_path(project_id: str) -> Optional[Path]:
    project_dir = PROJECTS_ROOT / project_id
    manifest = _project_manifest(project_dir)
    if manifest is None:
        return None

    candidates = [
        project_dir / "renders" / "audio" / "voiceover.wav",
        project_dir / "renders" / "audio" / "voiceover_v1.wav",
        project_dir / "renders" / "audio" / "voiceover.mp3",
    ]
    for path in candidates:
        if path.exists():
            return path
    return None


def get_project_clip_path(project_id: str, scene_id: str) -> Optional[Path]:
    project_dir = PROJECTS_ROOT / project_id
    manifest = _project_manifest(project_dir)
    if manifest is None:
        return None
    clip_path = project_dir / "renders" / "clips_sora" / f"{scene_id}.mp4"
    if clip_path.exists():
        return clip_path
    return None


def update_scene_prompt(project_id: str, scene_id: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    project_dir = PROJECTS_ROOT / project_id
    manifest = _project_manifest(project_dir)
    if manifest is None:
        raise RuntimeError("Project not found")

    image_path = project_dir / "prompts" / "image_prompts.json"
    video_path = project_dir / "prompts" / "video_prompts.json"
    edit_path = project_dir / "prompts" / "edit_instructions.json"

    image_rows = _read_json_array(image_path)
    video_rows = _read_json_array(video_path)
    edit_rows = _read_json_array(edit_path)

    image_prompt = payload.get("image_prompt")
    video_prompt = payload.get("video_prompt")
    negative_prompt = payload.get("negative_prompt")
    edit_notes = payload.get("edit_notes")

    updated = 0
    for row in image_rows:
        if row.get("scene_id") == scene_id:
            if isinstance(image_prompt, str):
                row["prompt"] = image_prompt
            if isinstance(negative_prompt, str):
                row["negative_prompt"] = negative_prompt
            updated += 1
    for row in video_rows:
        if row.get("scene_id") == scene_id:
            if isinstance(video_prompt, str):
                row["prompt"] = video_prompt
            if isinstance(negative_prompt, str):
                row["negative_prompt"] = negative_prompt
            updated += 1
    for row in edit_rows:
        if row.get("scene_id") == scene_id:
            if isinstance(edit_notes, str):
                row["notes"] = edit_notes
            updated += 1

    _write_json(image_path, image_rows)
    _write_json(video_path, video_rows)
    _write_json(edit_path, edit_rows)
    return {"project_id": project_id, "scene_id": scene_id, "updated_rows": updated}


def render_project_scene(project_id: str, scene_id: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    from backend.api.sora_renderer import render_single_scene_with_sora, validate_sora_config

    project_dir = PROJECTS_ROOT / project_id
    manifest = _project_manifest(project_dir)
    if manifest is None:
        raise RuntimeError("Project not found")

    scene_plan = _read_json_array(project_dir / "planning" / "scene_plan.json")
    scene = next((item for item in scene_plan if item.get("scene_id") == scene_id), None)
    if scene is None:
        raise RuntimeError(f"Scene not found: {scene_id}")

    render_summary = _read_json(project_dir / "renders" / "final" / "render_summary.json") or {}
    provider = str(render_summary.get("provider") or "openai_sora").lower()
    if provider not in {"openai_sora", "sora-2", "openai"}:
        raise RuntimeError("Independent scene render currently supports Sora provider only.")

    validate_sora_config()
    resolution = render_summary.get("resolution") if isinstance(render_summary, dict) else {}
    width = int(payload.get("width") or resolution.get("width") or 1080)
    height = int(payload.get("height") or resolution.get("height") or 1920)
    model = str(payload.get("video_model") or render_summary.get("model") or "sora-2")

    video_prompts = _read_json_array(project_dir / "prompts" / "video_prompts.json")
    default_override = next((row.get("prompt") for row in video_prompts if row.get("scene_id") == scene_id and row.get("prompt")), None)
    prompt_override = payload.get("video_prompt") or default_override

    clip_payload = render_single_scene_with_sora(
        project_dir=project_dir,
        manifest=manifest,
        scene=scene,
        size=(width, height),
        model=model,
        prompt_override=prompt_override,
    )

    clips = render_summary.get("clips") if isinstance(render_summary.get("clips"), list) else []
    filtered = [item for item in clips if item.get("scene_id") != scene_id]
    filtered.append(clip_payload)
    filtered.sort(key=lambda item: item.get("scene_id", ""))
    render_summary["clips"] = filtered
    render_summary["provider"] = "openai_sora"
    render_summary["model"] = model
    render_summary["resolution"] = {"width": width, "height": height}
    render_summary["video_download_url"] = f"/api/projects/{project_id}/video"
    _write_json(project_dir / "renders" / "final" / "render_summary.json", render_summary)

    return {
        "project_id": project_id,
        "scene_id": scene_id,
        "clip": clip_payload,
    }


def generate_project(payload: Dict[str, Any]) -> Dict[str, Any]:
    from Orchestrator import OUTPUT_ROOT, VideoGenerationEngine
    from render_video import render_project_video
    from backend.api.sora_renderer import render_project_with_sora, validate_sora_config

    projects_root = OUTPUT_ROOT if OUTPUT_ROOT.is_absolute() else (ROOT / OUTPUT_ROOT).resolve()
    engine = VideoGenerationEngine()
    package = engine.run(
        brief=payload["brief"],
        script=payload.get("script"),
        project_name=payload.get("project_name"),
        platform=payload.get("platform"),
    )
    manifest = package["project_manifest"]
    project_dir = projects_root / manifest["project_id"]

    render_result = None
    if payload.get("render_video"):
        video_provider = str(payload.get("video_provider", "local")).lower().strip()
        if video_provider in {"sora-2", "openai_sora", "openai"}:
            validate_sora_config()
            render_result = render_project_with_sora(
                project_dir=project_dir,
                manifest=manifest,
                scene_plan=package["scene_plan"],
                size=(payload.get("width", 1080), payload.get("height", 1920)),
                model=payload.get("video_model", "sora-2"),
                voice=payload.get("voice"),
            )
        else:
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
