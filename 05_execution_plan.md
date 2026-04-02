# 05 — Execution Plan

## Fase 1 — MVP
Target:
- 1 format output
- 1 karakter utama
- 1 brand
- 1 voice
- 1 style preset
- 1 aspect ratio (9:16)

### MVP capabilities
- input script
- split per scene
- generate image per scene
- generate clip per scene
- generate VO
- merge final
- export TikTok/Reels

### Jangan dulu di MVP
- multi-language auto-localization
- multi-character conversations
- dynamic scene branching
- auto A/B testing di banyak channel
- realtime rendering dashboard yang kompleks

---

## Fase 2 — Production Ready
Tambah:
- asset registry UI
- scene override editor
- retry per scene
- batch jobs
- template campaign
- QA scoring

---

## Fase 3 — Scale Engine
Tambah:
- one script → multiple hooks
- one visual system → multiple brand variants
- auto thumbnail pack
- performance feedback loop
- prompt improvement from prior winners

---

## Stack yang direkomendasikan

### Control layer
- Node.js / Python orchestration
- queue system
- metadata DB
- storage bucket

### Generation layer
- image model
- video model
- TTS / voice clone model
- subtitle/timing model

### Post layer
- ffmpeg / render pipeline
- template-based subtitle engine
- brand overlay engine

### Management layer
- dashboard untuk project/job/status/retry

---

## Sumber kebenaran per layer
- Brief truth = campaign goal
- Script truth = exact message
- Asset truth = visual identity
- Scene truth = shot logic
- Timeline truth = final duration map

Jangan campur semua jadi satu file.
Pisahkan truth source-nya.

---

## Prinsip implementasi
1. hardcode dulu alur
2. pastikan satu vertical slice jadi
3. baru modularisasi
4. baru bikin dashboard
5. baru scale ke batch

Urutan ini jauh lebih aman dibanding bikin dashboard dulu tapi pipeline belum stabil.
