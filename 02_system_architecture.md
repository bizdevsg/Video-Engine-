# 02 — System Architecture

## 1) Tujuan arsitektur
Arsitektur harus:
- modular
- vendor-agnostic
- bisa ganti model tanpa bongkar sistem
- bisa retry per komponen
- bisa scale jadi batch generation

---

## 2) Komponen inti

## A. Project Ingestor
Fungsi:
- membaca brief
- membaca script
- membaca asset folder
- membaca brand rules
- membuat `project_manifest.json`

Input:
- markdown brief
- script txt/md/json
- assets folder

Output:
- manifest project

---

## B. Asset Registry
Semua asset harus punya ID.

Contoh:
- `char_host_female_01`
- `device_phone_iphone_black_01`
- `device_laptop_macbook_01`
- `logo_company_main_white`
- `voice_female_warm_01`
- `style_ugc_clean_modern`

Setiap asset punya metadata:
- type
- orientation
- usage rules
- do/don't use
- reference priority
- fallback assets

Tujuan:
supaya prompt tidak lagi bicara “pakai karakter cewek yang itu”, tapi pakai ID yang jelas.

---

## C. Script Parser
Script dipisah menjadi unit:
- line
- beat
- emphasis
- CTA
- pause
- segment intent

Contoh intent:
- hook
- trust builder
- demo
- testimonial vibe
- CTA hard sell
- CTA soft sell

Output:
- `script_map.json`

---

## D. Scene Planner
Mengubah script menjadi:
- daftar scene
- tujuan scene
- visual intent
- shot type
- estimated duration
- asset priority

Contoh shot type:
- talking head
- over-the-shoulder laptop
- phone hand demo
- lifestyle b-roll
- logo close
- UI insert

---

## E. Prompt Compiler
Ini otak sistem.

Dia mengambil:
- scene plan
- asset metadata
- style rules
- platform spec

Lalu menyusun:
- image prompt
- video prompt
- negative prompt
- camera instruction
- motion instruction
- compositing instruction

---

## F. Image Generator Adapter
Layer adapter ke image model pilihan.

Kenapa adapter?
Supaya kalau nanti model image berubah, pipeline inti tidak ikut berubah.

Tugas:
- menerima prompt standar internal
- menerjemahkan ke format model tertentu
- simpan hasil + metadata

---

## G. Video Generator Adapter
Fungsi sama seperti image adapter, tapi untuk video model.

Bisa punya beberapa mode:
- `image_to_video`
- `text_to_video`
- `avatar_video`
- `extend_clip`

---

## H. Audio Engine
Komponen untuk:
- TTS / voice clone
- speech timing
- emotional tag mapping
- subtitle generation

---

## I. Editor / Assembler
Menggabungkan:
- clip
- VO
- subtitle
- logo
- overlays
- background music
- CTA end frame

Bisa berbasis:
- ffmpeg pipeline
- NLE API
- timeline JSON renderer

---

## J. QC Engine
Menilai:
- apakah asset yang wajib tampil sudah ada
- apakah scene terlalu jauh dari script
- apakah durasi sesuai
- apakah subtitle timing cocok
- apakah branding aman

QC harus mengeluarkan:
- pass
- soft fail
- hard fail
- retry recommendation

---

## 3) Data contracts yang wajib ada

### project_manifest.json
Berisi:
- project_id
- aspect_ratio
- target_platform
- language
- total_duration_target
- brand_id
- available_assets
- rendering_policy

### scene_plan.json
Berisi:
- scene_id
- purpose
- narration_text
- shot_count
- shot list
- duration target

### shot_plan.json
Berisi:
- shot_id
- scene_id
- shot_type
- camera
- action
- assets_required
- assets_optional
- image_prompt
- video_prompt
- edit_notes

### render_status.json
Berisi:
- image_done
- video_done
- audio_done
- edit_done
- qc_status

---

## 4) Arsitektur berpikir
Jangan berpikir “tool apa dulu?”
Tapi pikir:
1. apa unit terkecil produksi? → **shot**
2. apa unit terkecil konsistensi? → **asset ID**
3. apa unit terkecil retry? → **scene/shot**
4. apa unit terkecil evaluasi? → **clip**

Dengan cara pikir ini, sistem tidak rapuh.
