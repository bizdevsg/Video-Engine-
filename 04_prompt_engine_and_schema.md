# 04 — Prompt Engine and Schema

## 1) Kenapa prompt engine wajib ada?
Karena user brief biasanya terlalu abstrak.
Model generatif butuh prompt yang:
- spesifik
- terstruktur
- tidak ambigu
- tetap fleksibel

Jadi, sistem harus punya **prompt compiler**, bukan sekadar menempel script ke model.

---

## 2) Hierarki prompt

### Level 1 — Creative Prompt
Menerjemahkan brief menjadi tujuan kreatif:
- siapa target audience
- vibe konten
- CTA level
- visual tone
- pain point

### Level 2 — Scene Prompt
Menjelaskan fungsi scene:
- hook
- education
- demo
- proof
- CTA

### Level 3 — Shot Prompt
Menjelaskan shot aktual:
- siapa di frame
- objek apa di frame
- kamera seperti apa
- aksi apa
- mood apa
- komposisi apa

### Level 4 — Model Prompt
Versi final yang dikirim ke model:
- visual subject
- environment
- composition
- lens/camera motion
- lighting
- constraints
- negative prompt

---

## 3) Template shot schema

```json
{
  "scene_id": "scene_01",
  "shot_id": "scene_01_shot_02",
  "narration_text": "Ini bukan video biasa, ini sistem yang bisa bikin konten UGC tanpa capek syuting terus.",
  "intent": "hook",
  "shot_type": "talking_head_phone_style",
  "duration_sec": 2.8,
  "required_assets": [
    "char_host_female_01",
    "logo_company_main_white"
  ],
  "optional_assets": [
    "device_phone_iphone_black_01"
  ],
  "environment": "modern home office",
  "framing": "medium close up vertical",
  "camera_motion": "subtle handheld push-in",
  "style": "ugc_clean_high_trust",
  "image_prompt": "",
  "video_prompt": "",
  "negative_prompt": ""
}
```

---

## 4) Formula prompt yang direkomendasikan

### Formula image prompt
**subject + action + device/object + environment + framing + lighting + style + brand constraints**

Contoh:
> A confident female creator holding a black smartphone in a modern home office, speaking to camera, medium close-up, vertical framing, natural daylight, realistic UGC social media ad style, clean background, brand-safe composition, strong first-frame clarity.

### Formula video prompt
**preserve subject + animate action + camera motion + realism + continuity + output cleanliness**

Contoh:
> Preserve the exact subject identity and styling from the first frame. Subtle natural talking motion, realistic hand movement, slight handheld vertical camera drift, believable creator-style delivery, no exaggerated motion, clean edit-friendly output.

### Formula negative prompt
**artifact prevention + asset protection + brand protection**

Contoh:
> No extra fingers, no deformed phone, no fake logo, no distorted face, no unreadable UI, no cinematic over-stylization, no chaotic camera movement, no unrelated objects.

---

## 5) Rules prompt compiler

### Rule A — Asset-first
Kalau ada asset wajib, prompt harus dimulai dari asset itu.

### Rule B — Narration-aligned
Visual tidak boleh hanya “bagus”, tapi harus “menjelaskan teks”.

### Rule C — First-frame-first
Frame pertama harus kuat karena akan dipakai sebagai:
- cover
- anchor image
- titik evaluasi kualitas

### Rule D — Low entropy
Jangan kasih prompt terlalu liar.
Untuk UGC performance, biasanya prompt yang fokus lebih stabil.

### Rule E — Controlled variation
Boleh bikin 2–3 varian:
- angle beda
- gesture beda
- background micro-change
Tapi jangan ubah identity inti.

---

## 6) Prompt compiler pseudocode

```text
INPUT:
  brief, script_segment, shot_plan, assets, brand_rules, platform_rules

STEP:
  1. detect shot intent
  2. resolve required assets
  3. resolve platform framing
  4. resolve style preset
  5. build image prompt
  6. build video prompt
  7. build negative prompt
  8. attach retry strategy

OUTPUT:
  compiled prompts package
```

---

## 7) Retry strategy
Kalau hasil gagal:
- kalau identitas gagal → retry image prompt
- kalau motion gagal → retry video prompt
- kalau brand gagal → tighten constraints
- kalau terlalu generik → tambah environment specificity
- kalau terlalu kaku → longgarkan motion instruction
