# 01 — Master Flow

## 1) Prinsip utama
Jangan mendesain sistem sebagai:
> 1 prompt → 1 video final

Tapi desain sebagai:
> 1 brief → creative plan → scene plan → image anchors → video clips → final assembly

Alasannya:
- konsistensi karakter dan brand lebih mudah dijaga
- prompt bisa diaudit dan di-regenerate per scene
- kalau 1 scene jelek, cukup re-generate scene itu saja
- satu script bisa dipakai untuk banyak varian output

---

## 2) Flow utama end-to-end

### A. Input Layer
Sistem menerima:
- `brief`
- `script`
- `brand rules`
- `character pack`
- `device pack` (HP/laptop)
- `logo pack`
- `voice pack`
- `music/SFX pack`
- `instruction file` untuk model tertentu

Output layer ini:
- **project manifest**
- **creative intent**
- **target platform spec** (TikTok/Reels/Shorts/Ads)

---

### B. Planning Layer
Script dipecah menjadi:
- hook
- pain point
- product mention
- CTA
- outro

Lalu dipecah lagi menjadi:
- scenes
- shots
- durasi per shot
- visual intention per shot
- dialog/narasi per shot
- asset requirements per shot

Output:
- `scene_plan.json`
- `shot_plan.json`
- `timing_map.json`

---

### C. Asset Binding Layer
Di sini sistem menentukan asset apa yang wajib muncul di scene:
- karakter mana
- wardrobe/look mana
- device mana
- screen content mana
- logo placement mana
- style mana
- apakah scene perlu talking-head / product-demo / b-roll / UI showcase

Output:
- `bound_scene_plan.json`

---

### D. Prompt Engineering Layer
Setiap shot akan punya 3 prompt berbeda:

1. **Image Prompt**
   Untuk membuat first frame / keyframe / anchor image

2. **Video Prompt**
   Untuk membuat motion dari frame tersebut

3. **Edit Prompt**
   Untuk compositing, subtitle style, logo, punch-in, transitions, caption behavior

Output:
- `image_prompts.json`
- `video_prompts.json`
- `edit_instructions.json`

---

### E. Image Generation Layer
Setiap shot menghasilkan:
- first frame
- alternate first frame
- backup variation

Tujuan:
- jaga konsistensi visual
- jadi anchor untuk image-to-video
- jadi basis QC sebelum video digenerate

Output:
- `/renders/images/scene_XX_shot_YY_v1.png`
- metadata score per image

---

### F. Video Generation Layer
Tiap shot diproses oleh model video:
- image-to-video untuk shot yang butuh konsistensi
- talking-avatar/talking-photo jika perlu delivery langsung
- text-to-video hanya untuk b-roll generatif, bukan elemen inti

Output:
- clip per shot
- alt clip per shot
- motion score / prompt adherence score

---

### G. Audio Layer
VO diproses paralel:
- TTS / voice clone
- pacing
- emotion
- pause map
- sentence emphasis
- optional SFX cue map

Output:
- `voiceover.wav`
- `subtitle.srt`
- `speech_timing.json`

---

### H. Assembly Layer
Semua clip digabung:
- sesuai shot order
- audio di-sync
- subtitle masuk
- logo masuk
- screen inserts/device overlays masuk
- music ducking
- loudness normalize
- CTA end card

Output:
- master preview
- final export
- platform exports

---

### I. QC + Retry Layer
Cek otomatis:
- karakter konsisten?
- logo benar?
- device benar?
- script sesuai?
- subtitle sinkron?
- shot terlalu statis?
- durasi sesuai?
- scene mismatch?

Kalau gagal:
- retry image only
- retry video only
- retry voice only
- retry specific scene only

---

## 3) Workflow paralel yang ideal

### Track 1 — Narrative Track
brief → script parsing → scene logic → timing

### Track 2 — Visual Track
asset binding → image prompt → first frame → video clips

### Track 3 — Audio Track
voice generation → subtitle timing → emphasis map

### Track 4 — Post Track
assembly → branding → export → QC

Keempat track ini berjalan paralel, tapi sinkron di:
- `scene_id`
- `shot_id`
- `duration`
- `narration_segment_id`

---

## 4) Aturan emas sistem
1. **Script adalah sumber narasi**
2. **Scene plan adalah sumber struktur**
3. **Asset manifest adalah sumber konsistensi**
4. **First frame adalah sumber kendali visual**
5. **Final editor adalah sumber penyatuan**

Kalau lima sumber ini dipisah jelas, sistem bisa scale.
