# Project Analysis — Notice2Action

## 1. Workspace Structure
- **Android Application**: `app/` (Kotlin + Jetpack Compose, Gradle KTS)
  - Package / Application ID: `com.simats.notice2action`
  - Main Activity: `com.simats.notice2action.MainActivity`
  - SDK Config: `minSdk = 24`, `compileSdk = 37`, `targetSdk = 37`, Java 11
- **Web Application**: `web-app/` (React 19 + TypeScript + Vite 8 + Tailwind CSS v4)
  - Proxy target: `http://localhost/notice2action_backend` via `/api`
- **Backend API Application**: `C:\xampp\htdocs\notice2action_backend` (PHP 8 + Python 3 AI Engine)
- **Database**: MySQL (`notice2action` on `localhost`, 8 tables)

## 2. Technologies & Frameworks
- **Android**: Kotlin, Jetpack Compose, Material 3, CameraX, ML Kit Text Recognition (`play-services-mlkit-text-recognition:19.0.1`), Firebase Cloud Messaging.
- **Web**: React 19, React Router v7, Axios, `pdfjs-dist`, `tesseract.js`, `lucide-react`.
- **Backend**: PHP (`mysqli` prepared statements), Python 3 (`python_ai_service.py` + `multi_doc_ai.py`) invoked via `proc_open` STDIN/STDOUT JSON (`python_bridge.php`).
- **Database**: MariaDB / MySQL (`utf8mb4`).

## 3. User Roles & Authentication
- Single authenticated user model (`users` table with `bcrypt` `password_hash()`).
- Profile & Document PIN security (`profiles`, `otp_verifications` for sensitive document lock/unlock).

## 4. Git Repositories & Workflows
- Frontend repo (`c:\Users\student\StudioProjects\notice2action`): `origin` on `main`.
- Backend repo (`c:\xampp\htdocs\notice2action_backend`): local `master`.
- Existing GitHub Workflows: None (to be added in `.github/workflows/`).
