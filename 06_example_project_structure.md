# 06 — Example Project Structure

```text
ugc-video-system/
├─ assets/
│  ├─ characters/
│  │  ├─ char_host_female_01/
│  │  │  ├─ refs/
│  │  │  ├─ metadata.json
│  ├─ devices/
│  │  ├─ device_phone_iphone_black_01/
│  │  │  ├─ refs/
│  │  │  ├─ metadata.json
│  ├─ logos/
│  │  ├─ logo_company_main_white.png
│  │  ├─ metadata.json
│  ├─ voices/
│  │  ├─ voice_female_warm_01/
│  │  │  ├─ samples/
│  │  │  ├─ metadata.json
│  ├─ styles/
│  │  ├─ ugc_clean_high_trust.md
│
├─ projects/
│  ├─ project_001/
│  │  ├─ input/
│  │  │  ├─ brief.md
│  │  │  ├─ script.md
│  │  │  ├─ campaign_config.json
│  │  ├─ planning/
│  │  │  ├─ project_manifest.json
│  │  │  ├─ script_map.json
│  │  │  ├─ scene_plan.json
│  │  │  ├─ shot_plan.json
│  │  ├─ prompts/
│  │  │  ├─ image_prompts.json
│  │  │  ├─ video_prompts.json
│  │  │  ├─ edit_instructions.json
│  │  ├─ renders/
│  │  │  ├─ images/
│  │  │  ├─ clips/
│  │  │  ├─ audio/
│  │  │  ├─ subtitles/
│  │  ├─ qc/
│  │  │  ├─ qc_report.json
│  │  ├─ exports/
│  │  │  ├─ preview.mp4
│  │  │  ├─ final_tiktok.mp4
│
├─ instructions/
│  ├─ global_video_system.md
│  ├─ image_generator.md
│  ├─ video_generator.md
│  ├─ audio_engine.md
│  ├─ qc_engine.md
│
├─ templates/
│  ├─ scene_schema.json
│  ├─ shot_schema.json
│  ├─ subtitle_style.json
│
├─ orchestration/
│  ├─ ingest/
│  ├─ planning/
│  ├─ prompting/
│  ├─ generation/
│  ├─ assembly/
│  ├─ qc/
│
└─ README.md
```

---

## Aturan struktur folder
- semua asset harus punya metadata
- semua proyek harus punya manifest
- semua hasil render harus bisa ditrace ke `scene_id` dan `shot_id`
- tidak boleh ada file output tanpa status / metadata

---

## Metadata asset minimum
```json
{
  "asset_id": "char_host_female_01",
  "type": "character",
  "label": "Main UGC Female Host",
  "must_preserve": [
    "face identity",
    "hair style category",
    "age range",
    "creator vibe"
  ],
  "can_vary": [
    "pose",
    "micro-expression",
    "camera angle"
  ],
  "forbidden": [
    "dramatic costume changes",
    "incorrect brand colors"
  ],
  "reference_priority": 10
}
```

---

## Kesimpulan
Blueprint ini sengaja dibangun supaya:
- konsisten
- bisa di-debug
- gampang di-scale
- gampang di-switch model
- gampang diubah dari “konten satuan” jadi “content engine”
