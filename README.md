# Video Engine

Video Engine adalah generator konten UGC yang saat ini punya:
- engine planner dan renderer berbasis Python
- backend API (FastAPI) untuk expose workflow ke frontend
- frontend React + Vite + TypeScript

## Backend API

Install dependency:

```powershell
.\.venv\Scripts\python -m pip install -r requirements.txt
```

Jalankan API server:

```powershell
.\.venv\Scripts\python -m uvicorn backend.api.app:app --reload --host 127.0.0.1 --port 8000
```

Endpoint utama:
- `GET /api/health`
- `GET /api/dashboard/metrics`
- `GET /api/projects?limit=10`
- `GET /api/projects/{project_id}`
- `GET /api/projects/{project_id}/video`
- `POST /api/projects/generate`

Contoh payload generate:

```json
{
  "brief": "Iklan AI untuk bisnis kuliner",
  "project_name": "campaign_kuliner",
  "platform": "tiktok",
  "render_video": true,
  "video_provider": "sora-2",
  "video_model": "sora-2"
}
```

Kalau `video_provider` diisi `sora-2`, backend akan memakai OpenAI Sora-2 dan membaca `OPENAI_API_KEY` dari `backend/.env`.

Format `backend/.env`:

```powershell
OPENAI_API_KEY=sk-proj-...
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

## Frontend

Masuk ke folder frontend:

```powershell
cd frontend
```

Install dependency:

```powershell
npm install
```

Set base URL backend (opsional, default ke `http://127.0.0.1:8000`):

```powershell
copy .env.example .env
```

Run dev:

```powershell
npm run dev
```

Build production:

```powershell
npm run build
```

## Struktur Frontend

Struktur source sudah dipisah:
- `src/app` konfigurasi app global
- `src/entities` model/type domain
- `src/features` logic use-case per fitur
- `src/shared` utility, http client, reusable UI
- `src/screens` layout dan page

## CLI Lama (Tetap Bisa Dipakai)

Generate plan:

```powershell
python Orchestrator.py --brief "iklan AI untuk bisnis kuliner"
```

Generate + render video:

```powershell
python Orchestrator.py --brief "iklan AI untuk bisnis kuliner" --render-video
```
