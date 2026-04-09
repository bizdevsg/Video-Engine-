import argparse
import asyncio
import json
import os
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import edge_tts
import imageio_ffmpeg
import numpy as np
from moviepy import AudioArrayClip, AudioFileClip, VideoClip, concatenate_audioclips, concatenate_videoclips
from PIL import Image, ImageDraw, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parent
SCHEME_PATH = ROOT / "Scheme.json"
DEFAULT_SIZE = (1080, 1920)
DEFAULT_FPS = 24
DEFAULT_VOICE = "id-ID-GadisNeural"


def render_project_video(
    project_dir: Path,
    voice: str = DEFAULT_VOICE,
    fps: int = DEFAULT_FPS,
    size: Tuple[int, int] = DEFAULT_SIZE,
) -> Dict:
    os.environ.setdefault("IMAGEIO_FFMPEG_EXE", imageio_ffmpeg.get_ffmpeg_exe())

    project_dir = project_dir.resolve()
    planning_dir = project_dir / "planning"
    audio_dir = project_dir / "renders" / "audio"
    final_dir = project_dir / "renders" / "final"
    final_dir.mkdir(parents=True, exist_ok=True)

    project_manifest = _load_json(planning_dir / "project_manifest.json")
    scene_plan = _load_json(planning_dir / "scene_plan.json")
    audio_plan = _load_json(audio_dir / "audio_plan.json")
    scheme = _load_json(SCHEME_PATH)
    asset_map = {
        asset["id"]: ROOT / "Asset" / asset["file"]
        for asset in scheme.get("assets", [])
    }

    speech_lookup = {
        item["beat_id"]: item for item in audio_plan.get("speech_timing", [])
    }
    subtitles = audio_plan.get("subtitle_plan", [])
    scene_audio_dir = audio_dir / "segments"
    scene_audio_dir.mkdir(parents=True, exist_ok=True)

    clips: List[VideoClip] = []
    resolved_subtitles = []
    cursor = 0.0

    for subtitle, scene in zip(subtitles, scene_plan):
        beat_timing = speech_lookup.get(subtitle["beat_id"], {})
        audio_path = scene_audio_dir / f"{subtitle['beat_id']}.mp3"
        asyncio.run(
            _synthesize_text(
                text=subtitle["text"],
                voice=voice,
                rate=_edge_rate(beat_timing.get("pace", "medium")),
                output_path=audio_path,
            )
        )
        speech_clip = AudioFileClip(str(audio_path))
        pause_ms = int(beat_timing.get("pause_after_ms", 0))
        audio_clip = _append_silence(speech_clip, pause_ms)
        duration = round(audio_clip.duration, 2)
        start_sec = round(cursor, 2)
        end_sec = round(cursor + duration, 2)
        cursor = end_sec

        resolved_subtitles.append(
            {
                "beat_id": subtitle["beat_id"],
                "scene_id": scene["scene_id"],
                "start_sec": start_sec,
                "end_sec": end_sec,
                "text": subtitle["text"],
            }
        )

        asset_path = _pick_scene_asset(scene, asset_map)
        frame_builder = _build_scene_renderer(
            image_path=asset_path,
            scene=scene,
            subtitle_text=subtitle["text"],
            video_size=size,
        )
        video_clip = VideoClip(frame_builder, duration=duration).with_fps(fps).with_audio(audio_clip)
        clips.append(video_clip)

    final_clip = concatenate_videoclips(clips, method="compose")
    output_path = final_dir / f"{project_manifest['project_id']}.mp4"
    final_clip.write_videofile(
        str(output_path),
        fps=fps,
        codec="libx264",
        audio_codec="aac",
        bitrate="6000k",
        preset="medium",
    )

    final_clip.close()
    for clip in clips:
        clip.close()

    _write_json(audio_dir / "subtitle_plan_resolved.json", resolved_subtitles)
    _write_json(
        final_dir / "render_summary.json",
        {
            "project_id": project_manifest["project_id"],
            "provider": "local_pipeline",
            "video_path": str(output_path),
            "duration_sec": round(cursor, 2),
            "fps": fps,
            "resolution": {"width": size[0], "height": size[1]},
            "voice": voice,
            "audio_path": str(audio_dir / "voiceover_v1.wav") if (audio_dir / "voiceover_v1.wav").exists() else None,
            "subtitle_path": str(audio_dir / "subtitle_plan_resolved.json"),
            "video_download_url": f"/api/projects/{project_manifest['project_id']}/video",
            "audio_download_url": f"/api/projects/{project_manifest['project_id']}/audio" if (audio_dir / "voiceover_v1.wav").exists() else None,
        },
    )
    return {
        "video_path": str(output_path),
        "duration_sec": round(cursor, 2),
        "voice": voice,
    }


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


def _pick_scene_asset(scene: Dict, asset_map: Dict[str, Path]) -> Path:
    for asset_id in scene.get("asset_priority", []):
        asset_path = asset_map.get(asset_id)
        if asset_path and asset_path.exists():
            return asset_path
    fallback = next((path for path in asset_map.values() if path.exists()), None)
    if fallback is None:
        raise FileNotFoundError("No usable asset image found in Asset directory.")
    return fallback


def _build_scene_renderer(
    image_path: Path,
    scene: Dict,
    subtitle_text: str,
    video_size: Tuple[int, int],
):
    width, height = video_size
    source = Image.open(image_path).convert("RGB")
    background = _cover_image(source, width, height).filter(ImageFilter.GaussianBlur(radius=18))
    background = Image.blend(background, Image.new("RGBA", (width, height), "#101820"), 0.35)
    badge_font = _load_font(48, bold=True)
    subtitle_font = _load_font(56, bold=True)
    subtitle_shadow = _load_font(56, bold=True)
    scene_label = scene["purpose"].replace("_", " ").upper()

    def make_frame(t: float):
        progress = 0.0 if scene["duration_target_sec"] <= 0 else min(1.0, t / max(scene["duration_target_sec"], 0.001))
        frame = background.copy()
        foreground = _foreground_frame(source, width, height, scene["purpose"], progress)
        frame.alpha_composite(foreground)

        overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        draw = ImageDraw.Draw(overlay)
        draw.rounded_rectangle((60, 70, 360, 150), radius=28, fill=(255, 106, 61, 225))
        draw.text((90, 88), scene_label, font=badge_font, fill="white")
        draw.rounded_rectangle((40, height - 520, width - 40, height - 100), radius=40, fill=(0, 0, 0, 150))

        subtitle_lines = _wrap_text(subtitle_text, subtitle_font, width - 180)
        subtitle_block = "\n".join(subtitle_lines)
        text_box = draw.multiline_textbbox((90, height - 470), subtitle_block, font=subtitle_font, spacing=10)
        shadow_xy = (90, height - 470)
        draw.multiline_text(
            (shadow_xy[0] + 4, shadow_xy[1] + 4),
            subtitle_block,
            font=subtitle_shadow,
            fill=(0, 0, 0, 220),
            spacing=10,
            align="left",
        )
        draw.multiline_text(
            shadow_xy,
            subtitle_block,
            font=subtitle_font,
            fill="white",
            spacing=10,
            align="left",
        )

        progress_width = int((width - 80) * min(1.0, t / max(scene["duration_target_sec"], 0.001)))
        draw.rounded_rectangle((40, 20, width - 40, 34), radius=7, fill=(255, 255, 255, 40))
        draw.rounded_rectangle((40, 20, 40 + progress_width, 34), radius=7, fill=(255, 106, 61, 255))
        frame.alpha_composite(overlay)
        return np.array(frame.convert("RGB"))

    return make_frame


def _foreground_frame(source: Image.Image, width: int, height: int, intent: str, progress: float) -> Image.Image:
    base_target_height = int(height * 0.72)
    zoom = {
        "hook": 1.10 + (0.05 * progress),
        "pain_point": 1.06 + (0.03 * progress),
        "solution": 1.02 + (0.06 * progress),
        "proof": 1.03 + (0.02 * progress),
        "cta": 1.04 + (0.05 * progress),
    }.get(intent, 1.05)
    target_height = int(base_target_height * zoom)
    ratio = target_height / source.height
    target_width = int(source.width * ratio)
    foreground = source.resize((target_width, target_height), Image.Resampling.LANCZOS).convert("RGBA")

    canvas = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    x_shift = {
        "hook": -40 + int(progress * 45),
        "pain_point": 20 - int(progress * 35),
        "solution": -25 + int(progress * 55),
        "proof": 10,
        "cta": -15 + int(progress * 25),
    }.get(intent, 0)
    y = height - target_height - 260
    x = (width - target_width) // 2 + x_shift

    shadow = Image.new("RGBA", foreground.size, (0, 0, 0, 0))
    shadow_draw = ImageDraw.Draw(shadow)
    shadow_draw.rounded_rectangle((24, 24, foreground.width - 24, foreground.height - 24), radius=60, fill=(0, 0, 0, 110))
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=18))
    canvas.alpha_composite(shadow, dest=(x + 18, y + 26))
    canvas.alpha_composite(foreground, dest=(x, y))
    return canvas


def _cover_image(source: Image.Image, width: int, height: int) -> Image.Image:
    ratio = max(width / source.width, height / source.height)
    resized = source.resize(
        (int(source.width * ratio), int(source.height * ratio)),
        Image.Resampling.LANCZOS,
    )
    left = (resized.width - width) // 2
    top = (resized.height - height) // 2
    return resized.crop((left, top, left + width, top + height)).convert("RGB").convert("RGBA")


def _wrap_text(text: str, font: ImageFont.ImageFont, max_width: int) -> List[str]:
    probe = Image.new("RGB", (10, 10))
    draw = ImageDraw.Draw(probe)
    words = text.split()
    lines: List[str] = []
    current = []

    for word in words:
        attempt = " ".join(current + [word])
        if draw.textlength(attempt, font=font) <= max_width:
            current.append(word)
            continue
        if current:
            lines.append(" ".join(current))
        current = [word]

    if current:
        lines.append(" ".join(current))
    return lines[:4]


def _load_font(size: int, bold: bool = False) -> ImageFont.ImageFont:
    candidates = [
        Path("C:/Windows/Fonts/arialbd.ttf") if bold else Path("C:/Windows/Fonts/arial.ttf"),
        Path("C:/Windows/Fonts/segoeuib.ttf") if bold else Path("C:/Windows/Fonts/segoeui.ttf"),
    ]
    for path in candidates:
        if path.exists():
            return ImageFont.truetype(str(path), size)
    return ImageFont.load_default()


def _edge_rate(pace: str) -> str:
    return {
        "fast": "+10%",
        "medium_fast": "+6%",
        "medium": "+0%",
        "medium_slow": "-6%",
    }.get(pace, "+0%")


def _load_json(path: Path):
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def _write_json(path: Path, payload) -> None:
    with path.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2, ensure_ascii=False)


def build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Render a planned project into an MP4 video.")
    parser.add_argument("--project-dir", required=True, help="Path to generated project directory inside projects/")
    parser.add_argument("--voice", default=DEFAULT_VOICE, help="Edge TTS voice name")
    parser.add_argument("--fps", default=DEFAULT_FPS, type=int, help="Output frames per second")
    parser.add_argument("--width", default=DEFAULT_SIZE[0], type=int, help="Output width")
    parser.add_argument("--height", default=DEFAULT_SIZE[1], type=int, help="Output height")
    return parser


def main() -> None:
    args = build_arg_parser().parse_args()
    result = render_project_video(
        project_dir=Path(args.project_dir),
        voice=args.voice,
        fps=args.fps,
        size=(args.width, args.height),
    )
    print(json.dumps(result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
