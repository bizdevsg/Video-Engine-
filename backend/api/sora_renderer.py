from __future__ import annotations

import asyncio
import json
import os
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import edge_tts
from dotenv import load_dotenv
from moviepy import AudioArrayClip, AudioFileClip, VideoFileClip, concatenate_audioclips, concatenate_videoclips
import numpy as np
from openai import OpenAI
from openai import BadRequestError
from PIL import Image, ImageOps


ROOT = Path(__file__).resolve().parents[2]
BACKEND_ROOT = ROOT / "backend"
SCHEME_PATH = ROOT / "Scheme.json"
load_dotenv(BACKEND_ROOT / ".env")
load_dotenv(ROOT / ".env")


ALLOWED_SECONDS = (4, 8, 12)
ALLOWED_SIZES = {
    "portrait": "720x1280",
    "landscape": "1280x720",
    "square": "720x1280",
}
DEFAULT_EDGE_VOICE = "id-ID-GadisNeural"


@dataclass
class SoraClipResult:
    scene_id: str
    prompt: str
    requested_seconds: int
    model_seconds: int
    size: str
    output_path: str
    video_id: str
    status: str


def _load_json(path: Path) -> Dict[str, Any]:
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def _write_json(path: Path, payload: Any) -> None:
    with path.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2, ensure_ascii=False)


def _edge_rate(pace: str) -> str:
    return {
        "fast": "+10%",
        "medium_fast": "+6%",
        "medium": "+0%",
        "medium_slow": "-6%",
    }.get(pace, "+0%")


async def _synthesize_text(text: str, voice: str, rate: str, output_path: Path) -> None:
    communicator = edge_tts.Communicate(text=text, voice=voice, rate=rate)
    await communicator.save(str(output_path))


def _append_silence(audio_clip: AudioFileClip, pause_ms: int):
    if pause_ms <= 0:
        return audio_clip
    silence = AudioArrayClip(
        np.zeros((max(1, int(audio_clip.fps * (pause_ms / 1000))), audio_clip.nchannels)),
        fps=audio_clip.fps,
    )
    return concatenate_audioclips([audio_clip, silence])


def _write_srt(path: Path, rows: List[Dict[str, Any]]) -> None:
    def to_srt_time(seconds: float) -> str:
        millis = int(round(max(0.0, seconds) * 1000))
        hours = millis // 3600000
        mins = (millis % 3600000) // 60000
        secs = (millis % 60000) // 1000
        ms = millis % 1000
        return f"{hours:02d}:{mins:02d}:{secs:02d},{ms:03d}"

    lines: List[str] = []
    for index, item in enumerate(rows, start=1):
        lines.extend(
            [
                str(index),
                f"{to_srt_time(float(item['start_sec']))} --> {to_srt_time(float(item['end_sec']))}",
                str(item["text"]).strip(),
                "",
            ]
        )
    path.write_text("\n".join(lines), encoding="utf-8")


def _scheme_asset_map() -> Dict[str, Dict[str, Any]]:
    try:
        scheme = _load_json(SCHEME_PATH)
    except FileNotFoundError:
        return {}
    registry: Dict[str, Dict[str, Any]] = {}
    for item in scheme.get("assets", []):
        item_id = str(item.get("id", "")).strip()
        if not item_id:
            continue
        file_path = ROOT / "Asset" / str(item.get("file", ""))
        entry = dict(item)
        entry["file_path"] = str(file_path)
        registry[item_id] = entry
    return registry


def _get_client() -> OpenAI:
    api_key = _require_env("OPENAI_API_KEY")
    return OpenAI(api_key=api_key)


def _require_env(name: str) -> str:
    value = str(os.getenv(name, "")).strip()
    if not value:
        raise RuntimeError(
            f"Missing required environment variable: {name}. "
            "Set it in backend/.env, backend/api/.env, or backend/api/OPENAI_API_KEY."
        )
    return value


def validate_sora_config() -> None:
    _require_env("OPENAI_API_KEY")


def _resolve_orientation(size: tuple[int, int]) -> str:
    width, height = size
    if width > height:
        return "landscape"
    if width < height:
        return "portrait"
    return "square"


def _resolve_seconds(seconds: float) -> int:
    target = max(4, int(round(seconds)))
    return min(ALLOWED_SECONDS, key=lambda item: abs(item - target))


def _scene_prompt(scene: Dict[str, Any], manifest: Dict[str, Any]) -> str:
    assets = scene.get("asset_priority") or []
    assets_text = ", ".join(assets) if assets else "no specific assets"
    style_id = manifest.get("style_id") or "ugc_clean_high_trust"
    character_id = manifest.get("main_character_id") or "main creator"
    platform = manifest.get("target_platform") or "vertical social"
    narration = scene.get("narration_text") or scene.get("scene_brief") or manifest.get("brief") or ""
    return (
        f"Create a {platform} UGC video scene for {character_id}. "
        f"Lock identity to the same exact creator across all scenes. "
        f"Keep face shape, hair, age range, skin tone, and wardrobe family consistent. "
        f"No identity drift, no different person, no costume swap. "
        f"Use the provided reference image as the canonical host identity. "
        f"Brand-safe composition only. "
        f"Style: {style_id}. "
        f"Required assets: {assets_text}. "
        f"Narration intent: {narration}. "
        f"Make the first frame clear, natural, high-trust, and edit-friendly."
    )


def _candidate_sizes(size: tuple[int, int]) -> List[str]:
    orientation = _resolve_orientation(size)
    primary = ALLOWED_SIZES[orientation]
    fallbacks = [ALLOWED_SIZES["portrait"], ALLOWED_SIZES["landscape"]]
    ordered = [primary] + [item for item in fallbacks if item != primary]
    return ordered


def _poll_video(client: OpenAI, video_id: str, timeout_sec: int = 900, interval_sec: float = 10.0):
    start = time.monotonic()
    while True:
        video = client.videos.retrieve(video_id)
        status = getattr(video, "status", "unknown")
        if status in {"completed", "failed", "cancelled"}:
            return video
        if time.monotonic() - start > timeout_sec:
            raise TimeoutError(f"Sora video job timed out after {timeout_sec} seconds: {video_id}")
        time.sleep(interval_sec)


def _download_video(client: OpenAI, video_id: str, output_path: Path) -> None:
    content = client.videos.download_content(video_id, variant="video")
    output_path.parent.mkdir(parents=True, exist_ok=True)
    content.write_to_file(str(output_path))


def _resolve_character_reference_path(scene: Dict[str, Any], manifest: Dict[str, Any]) -> Optional[Path]:
    asset_map = _scheme_asset_map()
    candidates: List[str] = []
    manifest_main = str(manifest.get("main_character_id") or "").strip()
    if manifest_main:
        candidates.append(manifest_main)
    for asset_id in scene.get("asset_priority") or []:
        if isinstance(asset_id, str):
            candidates.append(asset_id)

    for asset_id in candidates:
        asset = asset_map.get(asset_id)
        if not asset or asset.get("type") != "character":
            continue
        file_path = Path(str(asset.get("file_path", "")))
        if file_path.exists():
            return file_path
    return None


def _parse_size_spec(size_spec: str) -> Tuple[int, int]:
    raw = size_spec.strip().lower()
    if "x" not in raw:
        raise ValueError(f"Invalid size format: {size_spec}")
    width_str, height_str = raw.split("x", 1)
    return int(width_str), int(height_str)


def _prepare_input_reference_image(reference_path: Path, size_spec: str, output_dir: Path) -> Path:
    target_width, target_height = _parse_size_spec(size_spec)
    output_dir.mkdir(parents=True, exist_ok=True)
    prepared_path = output_dir / f"{reference_path.stem}_{target_width}x{target_height}.png"
    if prepared_path.exists():
        return prepared_path

    with Image.open(reference_path) as source:
        normalized = ImageOps.exif_transpose(source).convert("RGB")
        fitted = ImageOps.fit(
            normalized,
            (target_width, target_height),
            method=Image.Resampling.LANCZOS,
            centering=(0.5, 0.5),
        )
        fitted.save(prepared_path, format="PNG")
    return prepared_path


def generate_scene_video(
    scene: Dict[str, Any],
    manifest: Dict[str, Any],
    output_dir: Path,
    model: str = "sora-2",
    size: tuple[int, int] = (1080, 1920),
    prompt_override: Optional[str] = None,
) -> SoraClipResult:
    client = _get_client()
    output_dir.mkdir(parents=True, exist_ok=True)

    prompt = prompt_override.strip() if prompt_override and prompt_override.strip() else _scene_prompt(scene, manifest)
    requested_seconds = float(scene.get("duration_target_sec") or 4)
    model_seconds = _resolve_seconds(requested_seconds)
    output_path = output_dir / f"{scene.get('scene_id', 'scene')}.mp4"

    selected_size: str | None = None
    video = None
    last_error: Exception | None = None
    input_reference = _resolve_character_reference_path(scene, manifest)
    reference_cache_dir = output_dir.parent / "refs_sora"
    for candidate_size in _candidate_sizes(size):
        try:
            request_payload: Dict[str, Any] = {
                "model": model,
                "prompt": prompt,
                "seconds": model_seconds,
                "size": candidate_size,
            }
            if input_reference:
                prepared_reference = _prepare_input_reference_image(
                    reference_path=input_reference,
                    size_spec=candidate_size,
                    output_dir=reference_cache_dir,
                )
                request_payload["input_reference"] = prepared_reference
            video = client.videos.create(**request_payload)
            selected_size = candidate_size
            break
        except BadRequestError as exc:
            message = str(exc)
            if "Invalid size" in message:
                last_error = exc
                continue
            raise RuntimeError(f"Sora request rejected: {message}") from exc

    if video is None or selected_size is None:
        message = str(last_error) if last_error else "No valid size available for Sora request."
        raise RuntimeError(f"Sora request failed for all supported sizes: {message}")

    final_video = _poll_video(client, video.id)
    if getattr(final_video, "status", None) != "completed":
        message = getattr(getattr(final_video, "error", None), "message", "Sora video generation failed")
        raise RuntimeError(message)

    _download_video(client, video.id, output_path)
    return SoraClipResult(
        scene_id=str(scene.get("scene_id", "scene")),
        prompt=prompt,
        requested_seconds=requested_seconds,
        model_seconds=model_seconds,
        size=selected_size,
        output_path=str(output_path),
        video_id=video.id,
        status=str(getattr(final_video, "status", "completed")),
    )


def render_single_scene_with_sora(
    project_dir: Path,
    manifest: Dict[str, Any],
    scene: Dict[str, Any],
    size: tuple[int, int] = (1080, 1920),
    model: str = "sora-2",
    prompt_override: Optional[str] = None,
) -> Dict[str, Any]:
    clips_dir = project_dir / "renders" / "clips_sora"
    clips_dir.mkdir(parents=True, exist_ok=True)
    result = generate_scene_video(
        scene=scene,
        manifest=manifest,
        output_dir=clips_dir,
        model=model,
        size=size,
        prompt_override=prompt_override,
    )
    payload = dict(result.__dict__)
    payload["clip_download_url"] = f"/api/projects/{project_dir.name}/clips/{result.scene_id}"
    return payload


def render_project_with_sora(
    project_dir: Path,
    manifest: Dict[str, Any],
    scene_plan: List[Dict[str, Any]],
    size: tuple[int, int] = (1080, 1920),
    model: str = "sora-2",
    voice: Optional[str] = None,
) -> Dict[str, Any]:
    clips_dir = project_dir / "renders" / "clips_sora"
    clips_dir.mkdir(parents=True, exist_ok=True)
    audio_dir = project_dir / "renders" / "audio"
    audio_dir.mkdir(parents=True, exist_ok=True)
    audio_segments_dir = audio_dir / "segments_sora"
    audio_segments_dir.mkdir(parents=True, exist_ok=True)
    final_dir = project_dir / "renders" / "final"
    final_dir.mkdir(parents=True, exist_ok=True)
    audio_plan_path = audio_dir / "audio_plan.json"
    audio_plan = _load_json(audio_plan_path) if audio_plan_path.exists() else {}
    subtitle_plan = audio_plan.get("subtitle_plan", []) if isinstance(audio_plan, dict) else []
    speech_timing = {
        item.get("beat_id"): item for item in (audio_plan.get("speech_timing", []) if isinstance(audio_plan, dict) else [])
    }
    voice = str(voice or manifest.get("voice_id") or DEFAULT_EDGE_VOICE)

    scene_results: List[SoraClipResult] = []
    assembled_clips = []
    source_clips = []
    scene_audio_segments: List[AudioFileClip] = []
    subtitle_rows: List[Dict[str, Any]] = []
    audio_cursor = 0.0

    for scene in sorted(scene_plan, key=lambda item: item.get("order", 0)):
        result = generate_scene_video(scene=scene, manifest=manifest, output_dir=clips_dir, model=model, size=size)
        scene_results.append(result)
        clip = VideoFileClip(result.output_path)
        source_clips.append(clip)

        subtitle = next((item for item in subtitle_plan if item.get("scene_id") == scene.get("scene_id")), None)
        beat_id = subtitle.get("beat_id") if subtitle else None
        beat_timing = speech_timing.get(beat_id, {}) if beat_id else {}
        subtitle_text = (
            str(subtitle.get("text")) if subtitle and subtitle.get("text") else str(scene.get("narration_text") or scene.get("scene_brief") or "")
        ).strip()

        audio_clip = None
        if subtitle_text:
            audio_file = audio_segments_dir / f"{scene.get('scene_id', 'scene')}.mp3"
            try:
                asyncio.run(
                    _synthesize_text(
                        text=subtitle_text,
                        voice=voice,
                        rate=_edge_rate(str(beat_timing.get("pace", "medium"))),
                        output_path=audio_file,
                    )
                )
            except Exception:  # noqa: BLE001
                asyncio.run(
                    _synthesize_text(
                        text=subtitle_text,
                        voice=DEFAULT_EDGE_VOICE,
                        rate=_edge_rate(str(beat_timing.get("pace", "medium"))),
                        output_path=audio_file,
                    )
                )
                voice = DEFAULT_EDGE_VOICE
            speech_clip = AudioFileClip(str(audio_file))
            audio_clip = _append_silence(speech_clip, int(beat_timing.get("pause_after_ms", 120)))
            scene_audio_segments.append(audio_clip)

        target_duration = float(scene.get("duration_target_sec") or clip.duration or 4.0)
        segment_duration = min(target_duration, float(clip.duration or target_duration))
        scene_clip = clip.subclipped(0, segment_duration)

        if audio_clip is not None:
            bounded_audio_duration = min(float(audio_clip.duration or segment_duration), segment_duration)
            scene_clip = scene_clip.with_audio(audio_clip.subclipped(0, bounded_audio_duration))
            scene_duration = bounded_audio_duration
        else:
            scene_duration = segment_duration
        assembled_clips.append(scene_clip.subclipped(0, scene_duration))

        subtitle_rows.append(
            {
                "scene_id": scene.get("scene_id"),
                "start_sec": round(audio_cursor, 2),
                "end_sec": round(audio_cursor + scene_duration, 2),
                "text": subtitle_text,
            }
        )
        audio_cursor = round(audio_cursor + scene_duration, 2)

    final_path = final_dir / f"{project_dir.name}.mp4"
    final_video = concatenate_videoclips(assembled_clips, method="compose")
    final_video.write_videofile(
        str(final_path),
        fps=24,
        codec="libx264",
        audio_codec="aac",
        preset="medium",
        threads=4,
    )
    final_duration = round(final_video.duration or 0, 2)

    voiceover_path = audio_dir / "voiceover.wav"
    merged_audio_duration = 0.0
    if scene_audio_segments:
        voiceover_track = concatenate_audioclips(scene_audio_segments)
        voiceover_track.write_audiofile(str(voiceover_path))
        merged_audio_duration = round(float(voiceover_track.duration or 0), 2)
        voiceover_track.close()

    subtitle_path = audio_dir / "subtitle.srt"
    _write_srt(subtitle_path, subtitle_rows)
    _write_json(audio_dir / "subtitle_plan_resolved.json", subtitle_rows)

    for clip in assembled_clips:
        clip.close()
    for clip in source_clips:
        clip.close()
    for clip in scene_audio_segments:
        clip.close()
    final_video.close()

    clip_payloads = []
    for result in scene_results:
        payload = dict(result.__dict__)
        payload["clip_download_url"] = f"/api/projects/{project_dir.name}/clips/{result.scene_id}"
        clip_payloads.append(payload)

    summary = {
        "provider": "openai_sora",
        "model": model,
        "project_id": project_dir.name,
        "video_path": str(final_path),
        "duration_sec": final_duration,
        "scene_count": len(scene_plan),
        "voice": voice,
        "audio_path": str(voiceover_path) if voiceover_path.exists() else None,
        "audio_duration_sec": merged_audio_duration,
        "subtitle_path": str(subtitle_path) if subtitle_path.exists() else None,
        "clips": clip_payloads,
        "resolution": {"width": size[0], "height": size[1]},
        "video_download_url": f"/api/projects/{project_dir.name}/video",
        "audio_download_url": f"/api/projects/{project_dir.name}/audio" if voiceover_path.exists() else None,
    }
    with (final_dir / "render_summary.json").open("w", encoding="utf-8") as handle:
        json.dump(summary, handle, indent=2, ensure_ascii=False)

    return summary
