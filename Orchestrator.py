import argparse
import json
import os
import re
from dataclasses import asdict, dataclass
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import uuid4

from dotenv import load_dotenv
from openai import OpenAI

ROOT = Path(__file__).resolve().parent
SCHEME_PATH = ROOT / "Scheme.json"
ASSET_DIR = ROOT / "Asset"
OUTPUT_ROOT = ROOT / "projects"
load_dotenv(ROOT / "backend" / ".env")
load_dotenv(ROOT / "backend" / "api" / ".env")
load_dotenv(ROOT / ".env")


INTENT_ORDER = ["hook", "pain_point", "solution", "proof", "cta"]
INTENT_KEYWORDS = {
    "hook": ["stop", "bayangin", "pernah", "capek", "masih", "kalau", "gimana"],
    "pain_point": ["ribet", "lama", "mahal", "repot", "shooting", "editing", "nulis"],
    "solution": ["pakai", "solusi", "otomatis", "generate", "engine", "sistem"],
    "proof": ["hasil", "bisa", "dalam", "konsisten", "scene", "script", "voice"],
    "cta": ["coba", "pakai", "mulai", "cek", "hubungi", "sekarang"],
}


@dataclass
class Beat:
    beat_id: str
    order: int
    text: str
    intent: str
    emphasis_words: List[str]
    pause_after_ms: int
    estimated_duration_sec: float


class VideoGenerationEngine:
    def __init__(self, scheme_path: Path = SCHEME_PATH, asset_dir: Path = ASSET_DIR):
        self.scheme = self._load_json(scheme_path)
        self.asset_dir = asset_dir
        self.settings = self.scheme.get("settings", {})
        self.platform_defaults = self.scheme.get("platform_defaults", {})
        self.style_presets = self.scheme.get("style_presets", {})
        self.voice_presets = self.scheme.get("voice_presets", {})
        self.asset_registry = self._build_asset_registry()

    def run(
        self,
        brief: str,
        script: Optional[str] = None,
        project_name: Optional[str] = None,
        platform: Optional[str] = None,
    ) -> Dict:
        platform_name = platform or self.settings.get("default_platform", "tiktok")
        platform_rules = self.platform_defaults.get(platform_name, {})
        ai_plan = None
        if script:
            active_script = script.strip()
        else:
            ai_plan = self._generate_script_plan_with_ai(brief=brief, platform_name=platform_name, platform_rules=platform_rules)
            active_script = ai_plan["script_text"] if ai_plan else self._generate_script_from_brief(brief)
        project_id = self._make_project_id(project_name)

        project_manifest = self._build_project_manifest(
            project_id=project_id,
            project_name=project_name or self.settings.get("default_project_name", "UGC Automation Engine"),
            brief=brief,
            script=active_script,
            platform_name=platform_name,
            platform_rules=platform_rules,
            generated_script=script is None,
        )
        script_map = self._parse_script(active_script, ai_plan=ai_plan)
        scene_plan = self._build_scene_plan(script_map, platform_rules, ai_plan=ai_plan)
        shot_plan = self._build_shot_plan(scene_plan, platform_rules)
        prompts = self._compile_prompts(scene_plan, shot_plan, platform_rules)
        audio_plan = self._build_audio_plan(project_manifest, script_map, scene_plan)
        generation_plan = self._build_generation_plan(shot_plan)
        timing_map = self._build_timing_map(scene_plan=scene_plan, shot_plan=shot_plan)

        package = {
            "project_manifest": project_manifest,
            "script_map": script_map,
            "scene_plan": scene_plan,
            "shot_plan": shot_plan,
            "prompts": prompts,
            "audio_plan": audio_plan,
            "generation_plan": generation_plan,
            "timing_map": timing_map,
            "ai_plan": ai_plan,
        }
        self._write_outputs(project_id, package)
        return package

    def _generate_script_plan_with_ai(self, brief: str, platform_name: str, platform_rules: Dict) -> Optional[Dict[str, Any]]:
        api_key = str(os.getenv("OPENAI_API_KEY", "")).strip()
        if not api_key:
            return None

        preferred_model = str(os.getenv("PROMPT_ENGINE_MODEL", "gpt-4.1-mini")).strip()
        model_candidates = [preferred_model, "gpt-4.1-mini", "gpt-4o-mini", "gpt-4.1"]
        model_candidates = [item for item in dict.fromkeys(model_candidates) if item]
        target_duration = int(platform_rules.get("target_duration_sec", 30))
        style_id = self.settings.get("default_style_id", "ugc_clean_high_trust")
        character_id = self.settings.get("default_character_id", "main_host")

        system_prompt = (
            "You are a senior short-video creative strategist. "
            "Turn user brief into a production-ready Indonesian script plan that is faithful to the brief."
        )
        user_prompt = (
            "Return ONLY valid JSON with this shape:\n"
            "{\n"
            '  "creative_intent": "string",\n'
            '  "script_text": "string",\n'
            '  "beats": [\n'
            "    {\n"
            '      "intent": "hook|pain_point|solution|proof|cta",\n'
            '      "text": "string",\n'
            '      "duration_sec": number,\n'
            '      "scene_brief": "string",\n'
            '      "visual_intent": "string"\n'
            "    }\n"
            "  ]\n"
            "}\n\n"
            f"Constraints:\n"
            f"- Language: Indonesian\n"
            f"- Platform: {platform_name}\n"
            f"- Total duration target: ~{target_duration} seconds\n"
            f"- Style lock: {style_id}\n"
            f"- Character lock: {character_id}\n"
            f"- Scene count between 4 and 7 beats\n"
            f"- Keep claims realistic and avoid hallucinated product features.\n"
            f"- Script must closely match user intent.\n\n"
            f"User brief:\n{brief}\n"
        )
        client = OpenAI(api_key=api_key)
        for model in model_candidates:
            try:
                response = client.responses.create(
                    model=model,
                    temperature=0.2,
                    input=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                )
                raw = (response.output_text or "").strip()
                if not raw:
                    continue
                payload = self._extract_json_object(raw)
                if not payload:
                    continue

                beats = payload.get("beats") or []
                if not isinstance(beats, list) or len(beats) < 3:
                    continue

                valid_beats: List[Dict[str, Any]] = []
                for item in beats:
                    if not isinstance(item, dict):
                        continue
                    text = self._normalize_spaces(str(item.get("text", "")))
                    if not text:
                        continue
                    duration = float(item.get("duration_sec") or 0)
                    duration = duration if duration > 0 else self._estimate_duration(text)
                    valid_beats.append(
                        {
                            "intent": str(item.get("intent") or "solution"),
                            "text": text,
                            "duration_sec": round(max(1.8, duration), 1),
                            "scene_brief": self._normalize_spaces(str(item.get("scene_brief", ""))),
                            "visual_intent": self._normalize_spaces(str(item.get("visual_intent", ""))),
                        }
                    )
                if len(valid_beats) < 3:
                    continue

                script_text = payload.get("script_text")
                if not isinstance(script_text, str) or not script_text.strip():
                    script_text = "\n".join(item["text"] for item in valid_beats)

                return {
                    "creative_intent": self._normalize_spaces(str(payload.get("creative_intent", ""))),
                    "script_text": script_text.strip(),
                    "beats": valid_beats,
                    "source_model": model,
                }
            except Exception:
                continue
        return None

    def _extract_json_object(self, raw: str) -> Optional[Dict[str, Any]]:
        raw = raw.strip()
        if raw.startswith("```"):
            raw = raw.strip("`")
            if "\n" in raw:
                raw = raw.split("\n", 1)[1]
        try:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, dict) else None
        except json.JSONDecodeError:
            pass

        start = raw.find("{")
        end = raw.rfind("}")
        if start >= 0 and end > start:
            chunk = raw[start : end + 1]
            try:
                parsed = json.loads(chunk)
                return parsed if isinstance(parsed, dict) else None
            except json.JSONDecodeError:
                return None
        return None

    def _load_json(self, path: Path) -> Dict:
        with path.open("r", encoding="utf-8") as handle:
            return json.load(handle)

    def _make_project_id(self, project_name: Optional[str]) -> str:
        slug_source = project_name or "ugc_auto_project"
        slug = re.sub(r"[^a-z0-9]+", "_", slug_source.lower()).strip("_")
        return f"{slug}_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{uuid4().hex[:6]}"

    def _build_asset_registry(self) -> Dict[str, Dict]:
        registry: Dict[str, Dict] = {}

        for asset in self.scheme.get("assets", []):
            file_path = self.asset_dir / asset["file"]
            registry[asset["id"]] = {
                "asset_id": asset["id"],
                "label": asset.get("label", asset["id"]),
                "type": asset["type"],
                "file": str(file_path),
                "exists": file_path.exists(),
                "description": asset.get("description", ""),
                "tags": asset.get("tags", []),
                "must_preserve": asset.get("must_preserve", []),
                "can_vary": asset.get("can_vary", []),
                "forbidden": asset.get("forbidden", []),
                "reference_priority": asset.get("reference_priority", 5),
            }
        return registry

    def _generate_script_from_brief(self, brief: str) -> str:
        prompt = self._normalize_spaces(brief)
        value_prop = self._extract_value_prop(prompt)
        return "\n".join(
            [
                f"Kalau {value_prop}, kenapa masih produksi konten dengan workflow manual yang makan waktu?",
                "Tim marketing sering kehabisan waktu karena harus nulis script, syuting host, revisi visual, lalu sinkronin voice over satu per satu.",
                "Sekarang semuanya bisa dirangkai dari satu prompt: sistem menyusun script, memecah jadi scene, bikin brief visual, dan menyiapkan prompt image serta video yang konsisten.",
                "Asset karakter, style, dan brand rules dijaga tetap konsisten supaya setiap scene tetap terasa seperti satu creator yang sama.",
                "Tinggal masukkan brief campaign, lalu engine ini siapkan materi produksi yang siap diteruskan ke generator image, video, dan voice over.",
            ]
        )

    def _extract_value_prop(self, brief: str) -> str:
        cleaned = brief.strip().rstrip(".?!")
        if len(cleaned) <= 90:
            return cleaned.lower()
        words = cleaned.split()
        return " ".join(words[:14]).lower()

    def _build_project_manifest(
        self,
        project_id: str,
        project_name: str,
        brief: str,
        script: str,
        platform_name: str,
        platform_rules: Dict,
        generated_script: bool,
    ) -> Dict:
        return {
            "project_id": project_id,
            "project_name": project_name,
            "created_at": datetime.now().isoformat(timespec="seconds"),
            "language": self.settings.get("default_language", "id-ID"),
            "aspect_ratio": platform_rules.get("aspect_ratio", "9:16"),
            "target_platform": platform_name,
            "duration_target_sec": platform_rules.get("target_duration_sec", 30),
            "brief": brief,
            "script_source": "generated_from_brief" if generated_script else "provided_script",
            "script_text": script,
            "style_id": self.settings.get("default_style_id"),
            "voice_id": self.settings.get("default_voice_id"),
            "main_character_id": self.settings.get("default_character_id"),
            "available_assets": sorted(self.asset_registry.keys()),
            "rendering_policy": {
                "image_mode": "image_to_video_anchor_first",
                "video_mode": "scene_clip_per_shot",
                "audio_mode": "tts_or_voice_clone_ready",
                "qc_mode": "shot_level_retry",
            },
        }

    def _parse_script(self, script: str, ai_plan: Optional[Dict[str, Any]] = None) -> Dict:
        if ai_plan and isinstance(ai_plan.get("beats"), list):
            beats: List[Beat] = []
            cursor = 0.0
            source_beats = ai_plan.get("beats", [])
            for index, item in enumerate(source_beats, start=1):
                text = self._normalize_spaces(str(item.get("text", "")))
                if not text:
                    continue
                intent = str(item.get("intent") or self._infer_intent(text, index, len(source_beats)))
                duration = round(max(1.8, float(item.get("duration_sec") or self._estimate_duration(text))), 1)
                beat = Beat(
                    beat_id=f"beat_{index:02d}",
                    order=index,
                    text=text,
                    intent=intent,
                    emphasis_words=self._extract_emphasis_words(text),
                    pause_after_ms=300 if intent != "cta" else 450,
                    estimated_duration_sec=duration,
                )
                beats.append(beat)
                cursor += duration

            if beats:
                timeline_cursor = 0.0
                beat_rows = []
                for beat in beats:
                    start = round(timeline_cursor, 2)
                    end = round(timeline_cursor + beat.estimated_duration_sec, 2)
                    row = asdict(beat)
                    row["start_sec"] = start
                    row["end_sec"] = end
                    beat_rows.append(row)
                    timeline_cursor = end
                return {
                    "script_text": script,
                    "creative_intent": ai_plan.get("creative_intent"),
                    "source_model": ai_plan.get("source_model"),
                    "beats": beat_rows,
                    "total_estimated_duration_sec": round(timeline_cursor, 2),
                }

        segments = self._split_script(script)
        beats: List[Beat] = []

        for index, segment in enumerate(segments, start=1):
            intent = self._infer_intent(segment, index, len(segments))
            beats.append(
                Beat(
                    beat_id=f"beat_{index:02d}",
                    order=index,
                    text=segment,
                    intent=intent,
                    emphasis_words=self._extract_emphasis_words(segment),
                    pause_after_ms=300 if intent != "cta" else 450,
                    estimated_duration_sec=self._estimate_duration(segment),
                )
            )

        beat_rows = [asdict(beat) for beat in beats]
        timeline_cursor = 0.0
        for row in beat_rows:
            start = round(timeline_cursor, 2)
            end = round(timeline_cursor + row["estimated_duration_sec"], 2)
            row["start_sec"] = start
            row["end_sec"] = end
            timeline_cursor = end

        return {
            "script_text": script,
            "beats": beat_rows,
            "total_estimated_duration_sec": round(timeline_cursor, 2),
        }

    def _split_script(self, script: str) -> List[str]:
        raw_parts = re.split(r"(?<=[.!?])\s+|\n+", script.strip())
        return [self._normalize_spaces(part) for part in raw_parts if self._normalize_spaces(part)]

    def _infer_intent(self, text: str, index: int, total: int) -> str:
        lowered = text.lower()
        if total == 5:
            return INTENT_ORDER[index - 1]
        if index == 1:
            return "hook"
        if index == total:
            return "cta"

        scores = {intent: 0 for intent in INTENT_ORDER}
        for intent, keywords in INTENT_KEYWORDS.items():
            scores[intent] = sum(1 for keyword in keywords if keyword in lowered)

        best_intent = max(scores, key=scores.get)
        return best_intent if scores[best_intent] > 0 else INTENT_ORDER[min(index - 1, len(INTENT_ORDER) - 1)]

    def _extract_emphasis_words(self, text: str) -> List[str]:
        words = re.findall(r"[A-Za-z0-9\-]+", text)
        ranked = sorted(words, key=lambda word: (-len(word), word.lower()))
        return [word for word in ranked[:3]]

    def _estimate_duration(self, text: str) -> float:
        return round(max(2.0, len(text.split()) / 2.5), 1)

    def _build_scene_plan(self, script_map: Dict, platform_rules: Dict, ai_plan: Optional[Dict[str, Any]] = None) -> List[Dict]:
        scenes: List[Dict] = []
        fitted_durations = self._fit_durations(
            [beat["estimated_duration_sec"] for beat in script_map["beats"]],
            platform_rules.get("target_duration_sec", 30),
        )
        ai_beats = ai_plan.get("beats", []) if ai_plan else []
        for index, beat in enumerate(script_map["beats"], start=1):
            ai_beat = ai_beats[index - 1] if index - 1 < len(ai_beats) and isinstance(ai_beats[index - 1], dict) else {}
            scene_brief = self._normalize_spaces(str(ai_beat.get("scene_brief", ""))) or self._scene_brief_for_intent(beat["intent"], beat["text"])
            scenes.append(
                {
                    "scene_id": f"scene_{index:02d}",
                    "order": index,
                    "purpose": beat["intent"],
                    "narration_text": beat["text"],
                    "scene_brief": scene_brief,
                    "scene_visual_intent": self._normalize_spaces(str(ai_beat.get("visual_intent", ""))),
                    "duration_target_sec": fitted_durations[index - 1],
                    "primary_shot_type": self._primary_shot_type_for_intent(beat["intent"]),
                    "asset_priority": self._resolve_scene_assets(beat["intent"]),
                    "platform_framing": platform_rules.get("framing", "vertical 9:16"),
                    "start_sec": beat.get("start_sec"),
                    "end_sec": beat.get("end_sec"),
                }
            )
        return scenes

    def _build_shot_plan(self, scene_plan: List[Dict], platform_rules: Dict) -> List[Dict]:
        shots: List[Dict] = []
        for scene in scene_plan:
            shots.extend(self._shots_for_scene(scene, platform_rules))
        return shots

    def _shots_for_scene(self, scene: Dict, platform_rules: Dict) -> List[Dict]:
        base_duration = scene["duration_target_sec"]
        talking_duration = round(max(1.8, base_duration * 0.7), 1)
        support_duration = round(max(1.4, base_duration - talking_duration), 1)

        character_asset = self.settings.get("default_character_id")
        device_asset = self.settings.get("default_device_id")
        logo_asset = self.settings.get("default_logo_id")
        style_id = self.settings.get("default_style_id")

        primary_shot = {
            "shot_id": f"{scene['scene_id']}_shot_01",
            "scene_id": scene["scene_id"],
            "intent": scene["purpose"],
            "shot_role": "primary_delivery",
            "shot_type": scene["primary_shot_type"],
            "duration_sec": talking_duration,
            "narration_text": scene["narration_text"],
            "required_assets": [character_asset],
            "optional_assets": [device_asset] if scene["purpose"] in {"solution", "proof", "cta"} else [],
            "environment": self._environment_for_intent(scene["purpose"]),
            "framing": self._framing_for_shot(scene["primary_shot_type"], platform_rules),
            "camera_motion": self._camera_motion_for_intent(scene["purpose"]),
            "style": style_id,
            "edit_notes": self._edit_notes_for_intent(scene["purpose"]),
        }

        secondary_shot = {
            "shot_id": f"{scene['scene_id']}_shot_02",
            "scene_id": scene["scene_id"],
            "intent": scene["purpose"],
            "shot_role": "supporting_visual",
            "shot_type": self._support_shot_type_for_intent(scene["purpose"]),
            "duration_sec": support_duration,
            "narration_text": scene["narration_text"],
            "required_assets": [character_asset] if scene["purpose"] in {"hook", "pain_point"} else [device_asset],
            "optional_assets": [logo_asset],
            "environment": self._support_environment_for_intent(scene["purpose"]),
            "framing": self._support_framing_for_intent(scene["purpose"]),
            "camera_motion": self._support_motion_for_intent(scene["purpose"]),
            "style": style_id,
            "edit_notes": "Use as cutaway or support clip with a strong first frame.",
        }
        return [primary_shot, secondary_shot]

    def _compile_prompts(self, scene_plan: List[Dict], shot_plan: List[Dict], platform_rules: Dict) -> Dict:
        image_prompts = []
        video_prompts = []
        edit_instructions = []
        scene_lookup = {scene["scene_id"]: scene for scene in scene_plan}

        for shot in shot_plan:
            scene = scene_lookup[shot["scene_id"]]
            asset_context = self._resolve_asset_context(shot["required_assets"] + shot["optional_assets"])
            negative_prompt = self._build_negative_prompt(asset_context)
            image_prompts.append(
                {
                    "shot_id": shot["shot_id"],
                    "scene_id": shot["scene_id"],
                    "prompt": self._build_image_prompt(shot, scene, asset_context, platform_rules),
                    "negative_prompt": negative_prompt,
                }
            )
            video_prompts.append(
                {
                    "shot_id": shot["shot_id"],
                    "scene_id": shot["scene_id"],
                    "prompt": self._build_video_prompt(shot, asset_context),
                    "negative_prompt": negative_prompt,
                }
            )
            edit_instructions.append(
                {
                    "shot_id": shot["shot_id"],
                    "scene_id": shot["scene_id"],
                    "subtitle_style": "high-contrast social captions with keyword emphasis",
                    "logo_behavior": "show when logo asset is present",
                    "transition_hint": "straight cut with speech continuity",
                    "notes": shot["edit_notes"],
                }
            )

        return {
            "image_prompts": image_prompts,
            "video_prompts": video_prompts,
            "edit_instructions": edit_instructions,
        }

    def _build_audio_plan(self, project_manifest: Dict, script_map: Dict, scene_plan: List[Dict]) -> Dict:
        subtitle_plan = []
        cursor = 0.0
        scene_duration_map = {
            scene["scene_id"]: scene["duration_target_sec"] for scene in scene_plan
        }
        for index, beat in enumerate(script_map["beats"], start=1):
            scene_id = f"scene_{index:02d}"
            beat_duration = scene_duration_map.get(scene_id, beat["estimated_duration_sec"])
            start = beat.get("start_sec", round(cursor, 2))
            end = beat.get("end_sec", round(start + beat_duration, 2))
            subtitle_plan.append(
                {
                    "beat_id": beat["beat_id"],
                    "scene_id": scene_id,
                    "start_sec": start,
                    "end_sec": end,
                    "text": beat["text"],
                }
            )
            cursor = end

        return {
            "voice_id": project_manifest["voice_id"],
            "voice_profile": self.voice_presets.get(project_manifest["voice_id"], {}),
            "speech_timing": [
                {
                    "beat_id": beat["beat_id"],
                    "emotion": self._emotion_for_intent(beat["intent"]),
                    "pace": self._pace_for_intent(beat["intent"]),
                    "pause_after_ms": beat["pause_after_ms"],
                    "emphasis_words": beat["emphasis_words"],
                }
                for beat in script_map["beats"]
            ],
            "subtitle_plan": subtitle_plan,
            "estimated_total_duration_sec": round(cursor, 2),
        }

    def _build_timing_map(self, scene_plan: List[Dict], shot_plan: List[Dict]) -> Dict:
        scenes_timeline = []
        cursor = 0.0
        for scene in scene_plan:
            start = float(scene.get("start_sec") if scene.get("start_sec") is not None else cursor)
            duration = float(scene.get("duration_target_sec") or 0.0)
            end = float(scene.get("end_sec") if scene.get("end_sec") is not None else start + duration)
            scenes_timeline.append(
                {
                    "scene_id": scene["scene_id"],
                    "start_sec": round(start, 2),
                    "end_sec": round(end, 2),
                    "duration_sec": round(max(0.0, end - start), 2),
                }
            )
            cursor = end

        shot_rows = []
        for scene in scene_plan:
            scene_id = scene["scene_id"]
            scene_start = next((item["start_sec"] for item in scenes_timeline if item["scene_id"] == scene_id), 0.0)
            scene_shots = [shot for shot in shot_plan if shot.get("scene_id") == scene_id]
            shot_cursor = scene_start
            for shot in scene_shots:
                duration = float(shot.get("duration_sec") or 0.0)
                shot_rows.append(
                    {
                        "shot_id": shot["shot_id"],
                        "scene_id": scene_id,
                        "start_sec": round(shot_cursor, 2),
                        "end_sec": round(shot_cursor + duration, 2),
                        "duration_sec": round(duration, 2),
                    }
                )
                shot_cursor += duration
        return {
            "scene_timing": scenes_timeline,
            "shot_timing": shot_rows,
            "total_duration_sec": round(scenes_timeline[-1]["end_sec"], 2) if scenes_timeline else 0.0,
        }

    def _build_generation_plan(self, shot_plan: List[Dict]) -> Dict:
        return {
            "image_jobs": [
                {
                    "shot_id": shot["shot_id"],
                    "mode": "anchor_image",
                    "output_path": f"renders/images/{shot['shot_id']}_v1.png",
                }
                for shot in shot_plan
            ],
            "video_jobs": [
                {
                    "shot_id": shot["shot_id"],
                    "mode": "image_to_video" if shot["shot_role"] == "primary_delivery" else "text_or_image_to_video",
                    "output_path": f"renders/clips/{shot['shot_id']}_v1.mp4",
                }
                for shot in shot_plan
            ],
            "audio_jobs": [
                {
                    "voice_id": self.settings.get("default_voice_id"),
                    "mode": "tts",
                    "output_path": "renders/audio/voiceover_v1.wav",
                }
            ],
        }

    def _write_outputs(self, project_id: str, package: Dict) -> None:
        base_dir = OUTPUT_ROOT / project_id
        planning_dir = base_dir / "planning"
        prompt_dir = base_dir / "prompts"
        audio_dir = base_dir / "renders" / "audio"

        for directory in [planning_dir, prompt_dir, audio_dir]:
            directory.mkdir(parents=True, exist_ok=True)

        self._write_json(planning_dir / "project_manifest.json", package["project_manifest"])
        self._write_json(planning_dir / "script_map.json", package["script_map"])
        self._write_json(planning_dir / "scene_plan.json", package["scene_plan"])
        self._write_json(planning_dir / "shot_plan.json", package["shot_plan"])
        self._write_json(planning_dir / "timing_map.json", package["timing_map"])
        self._write_json(prompt_dir / "image_prompts.json", package["prompts"]["image_prompts"])
        self._write_json(prompt_dir / "video_prompts.json", package["prompts"]["video_prompts"])
        self._write_json(prompt_dir / "edit_instructions.json", package["prompts"]["edit_instructions"])
        self._write_json(audio_dir / "audio_plan.json", package["audio_plan"])
        self._write_json(base_dir / "generation_plan.json", package["generation_plan"])
        if package.get("ai_plan"):
            self._write_json(base_dir / "ai_prompt_understanding.json", package["ai_plan"])

    def _write_json(self, path: Path, payload) -> None:
        with path.open("w", encoding="utf-8") as handle:
            json.dump(payload, handle, indent=2, ensure_ascii=False)

    def _fit_durations(self, durations: List[float], target_total: float) -> List[float]:
        total = sum(durations)
        if not durations or total <= 0:
            return durations

        scale = target_total / total
        scaled = [round(max(1.8, duration * scale), 1) for duration in durations]
        delta = round(target_total - sum(scaled), 1)
        if scaled and abs(delta) >= 0.1:
            scaled[-1] = round(max(1.8, scaled[-1] + delta), 1)
        return scaled

    def _resolve_scene_assets(self, intent: str) -> List[str]:
        assets = [self.settings.get("default_character_id")]
        if intent in {"solution", "proof", "cta"}:
            assets.append(self.settings.get("default_device_id"))
        if intent == "cta":
            assets.append(self.settings.get("default_logo_id"))
        return assets

    def _scene_brief_for_intent(self, intent: str, text: str) -> str:
        mapping = {
            "hook": "Open with a creator-style first frame that immediately states the pain.",
            "pain_point": "Show manual production friction in a believable creator setup.",
            "solution": "Show the automation flow replacing manual content production work.",
            "proof": "Reinforce consistency across script, visuals, and voice.",
            "cta": "Close with a creator-style direct invitation to use the engine.",
        }
        return f"{mapping.get(intent, 'Support the narration clearly.')} Narration: {text}"

    def _primary_shot_type_for_intent(self, intent: str) -> str:
        return {
            "hook": "talking_head_phone_style",
            "pain_point": "talking_head_confessional",
            "solution": "device_demo_talking_head",
            "proof": "creator_explainer_with_cutaways",
            "cta": "direct_to_camera_cta",
        }.get(intent, "talking_head_phone_style")

    def _support_shot_type_for_intent(self, intent: str) -> str:
        return {
            "hook": "reaction_closeup",
            "pain_point": "workflow_broll",
            "solution": "screen_demo_broll",
            "proof": "before_after_process_broll",
            "cta": "logo_endframe_with_host",
        }.get(intent, "ugc_broll")

    def _environment_for_intent(self, intent: str) -> str:
        return {
            "hook": "modern creator home office",
            "pain_point": "creator desk with light production clutter",
            "solution": "clean workstation with phone and laptop ready",
            "proof": "organized content production desk",
            "cta": "bright creator studio corner",
        }.get(intent, "modern creator home office")

    def _support_environment_for_intent(self, intent: str) -> str:
        return {
            "hook": "neutral creator backdrop",
            "pain_point": "desk closeup with notes and editing context",
            "solution": "phone screen and laptop workflow setup",
            "proof": "consistent branded desk setup",
            "cta": "clean branded background with caption-safe space",
        }.get(intent, "neutral creator backdrop")

    def _framing_for_shot(self, shot_type: str, platform_rules: Dict) -> str:
        if "talking_head" in shot_type or "direct_to_camera" in shot_type:
            return "medium close up vertical"
        return platform_rules.get("framing", "vertical 9:16")

    def _support_framing_for_intent(self, intent: str) -> str:
        return "close up vertical" if intent in {"solution", "proof"} else "medium vertical"

    def _camera_motion_for_intent(self, intent: str) -> str:
        return {
            "hook": "subtle handheld push-in",
            "pain_point": "slight handheld drift",
            "solution": "steady creator-style hand movement",
            "proof": "controlled handheld micro-movement",
            "cta": "gentle push-in toward the final line",
        }.get(intent, "subtle handheld motion")

    def _support_motion_for_intent(self, intent: str) -> str:
        return {
            "hook": "minimal face motion for a strong hold frame",
            "pain_point": "slow lateral move across the workspace",
            "solution": "deliberate device interaction",
            "proof": "clean product and interface reveal",
            "cta": "light logo reveal and settle",
        }.get(intent, "controlled motion")

    def _edit_notes_for_intent(self, intent: str) -> str:
        return {
            "hook": "Keep the first 0.5 second extremely clear for scroll stop.",
            "pain_point": "Use captions to highlight workflow friction words.",
            "solution": "Punch in slightly when the system benefit is stated.",
            "proof": "Use a quick support cutaway for process credibility.",
            "cta": "Reserve safe space for end-card or CTA overlay.",
        }.get(intent, "Prioritize clear edit rhythm.")

    def _resolve_asset_context(self, asset_ids: List[str]) -> List[Dict]:
        return [self.asset_registry[asset_id] for asset_id in asset_ids if asset_id in self.asset_registry]

    def _build_image_prompt(self, shot: Dict, scene: Dict, asset_context: List[Dict], platform_rules: Dict) -> str:
        subject = self._subject_phrase(asset_context)
        object_phrase = self._object_phrase(asset_context)
        style_suffix = self.style_presets.get(shot["style"], {}).get("prompt_suffix", "realistic UGC social ad style")
        return (
            f"{subject}, {self._action_phrase(shot['intent'], shot['shot_role'])}, "
            f"{object_phrase}, in {shot['environment']}, {shot['framing']}, "
            f"{platform_rules.get('lighting', 'natural daylight')}, {style_suffix}, "
            f"support narration meaning: {scene['narration_text']}, strong first frame, "
            "brand-safe composition, clean background, identity consistency."
        )

    def _build_video_prompt(self, shot: Dict, asset_context: List[Dict]) -> str:
        subject = self._subject_phrase(asset_context)
        return (
            f"Preserve the exact identity and styling of {subject}. "
            f"Animate {self._action_phrase(shot['intent'], shot['shot_role'])} with {shot['camera_motion']}. "
            "Keep motion realistic, edit-friendly, and consistent with the first frame. "
            f"Duration target {shot['duration_sec']} seconds. "
            f"Narration alignment: {shot['narration_text']}"
        )

    def _build_negative_prompt(self, asset_context: List[Dict]) -> str:
        forbidden = []
        for asset in asset_context:
            forbidden.extend(asset.get("forbidden", []))
        defaults = [
            "no extra fingers",
            "no distorted face",
            "no fake logo",
            "no unreadable UI",
            "no chaotic camera movement",
            "no cinematic over-stylization",
        ]
        return ", ".join(dict.fromkeys(defaults + forbidden))

    def _subject_phrase(self, asset_context: List[Dict]) -> str:
        character = next((asset for asset in asset_context if asset["type"] == "character"), None)
        return character["description"] if character else "a confident UGC creator"

    def _object_phrase(self, asset_context: List[Dict]) -> str:
        non_character = [asset["description"] for asset in asset_context if asset["type"] != "character"]
        return ", ".join(non_character) if non_character else "no extra props"

    def _action_phrase(self, intent: str, shot_role: str) -> str:
        primary_actions = {
            "hook": "speaking directly to camera with a stopping-the-scroll expression",
            "pain_point": "explaining the manual production struggle with believable frustration",
            "solution": "showing how the automation flow replaces manual work",
            "proof": "demonstrating consistency across script, visuals, and voice",
            "cta": "delivering a clear invitation to try the system",
        }
        support_actions = {
            "hook": "holding a scroll-stopping expression for a strong cover frame",
            "pain_point": "visualizing the manual workflow friction through creator desk b-roll",
            "solution": "revealing the automated workflow through device-led support visuals",
            "proof": "showing consistent assets and process continuity in support b-roll",
            "cta": "supporting the final invitation with branded closing visuals",
        }
        if shot_role == "primary_delivery":
            return primary_actions.get(intent, "speaking naturally to camera")
        return support_actions.get(intent, "supporting the narration with clear visual context")

    def _emotion_for_intent(self, intent: str) -> str:
        return {
            "hook": "energetic",
            "pain_point": "empathetic",
            "solution": "confident",
            "proof": "assured",
            "cta": "encouraging",
        }.get(intent, "natural")

    def _pace_for_intent(self, intent: str) -> str:
        return {
            "hook": "fast",
            "pain_point": "medium",
            "solution": "medium_fast",
            "proof": "medium",
            "cta": "medium_slow",
        }.get(intent, "medium")

    def _normalize_spaces(self, text: str) -> str:
        return re.sub(r"\s+", " ", text or "").strip()


def build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="UGC video planning orchestrator")
    parser.add_argument("--brief", required=True, help="Single prompt or campaign brief")
    parser.add_argument("--script", help="Optional prepared script. If omitted the engine generates one.")
    parser.add_argument("--project-name", help="Optional project name")
    parser.add_argument("--platform", default="tiktok", help="Target platform key from Scheme.json")
    parser.add_argument("--render-video", action="store_true", help="Render a draft MP4 after generating the plan")
    parser.add_argument("--voice", default="id-ID-GadisNeural", help="Edge TTS voice used when --render-video is enabled")
    parser.add_argument("--fps", default=24, type=int, help="Output FPS used when --render-video is enabled")
    parser.add_argument("--width", default=1080, type=int, help="Output width used when --render-video is enabled")
    parser.add_argument("--height", default=1920, type=int, help="Output height used when --render-video is enabled")
    return parser


def main() -> None:
    args = build_arg_parser().parse_args()
    engine = VideoGenerationEngine()
    package = engine.run(
        brief=args.brief,
        script=args.script,
        project_name=args.project_name,
        platform=args.platform,
    )
    project = package["project_manifest"]
    summary = {
        "project_id": project["project_id"],
        "target_platform": project["target_platform"],
        "scene_count": len(package["scene_plan"]),
        "shot_count": len(package["shot_plan"]),
        "output_dir": str((OUTPUT_ROOT / project["project_id"]).resolve()),
    }
    if args.render_video:
        from render_video import render_project_video

        render_result = render_project_video(
            project_dir=OUTPUT_ROOT / project["project_id"],
            voice=args.voice,
            fps=args.fps,
            size=(args.width, args.height),
        )
        summary["video_path"] = render_result["video_path"]
        summary["duration_sec"] = render_result["duration_sec"]
        summary["voice"] = render_result["voice"]
    print(json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
