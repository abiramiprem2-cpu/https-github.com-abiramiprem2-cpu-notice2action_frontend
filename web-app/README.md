# Notice2Action Web Application

**Turn Documents Into Actions** — The responsive React + TypeScript web companion to the Notice2Action Android application, sharing the existing XAMPP PHP backend and MySQL database (`notice2action`).

---

## 1. Project Overview

Notice2Action converts dense academic, financial, examination, and institutional circulars/notices into plain-language summaries, structured action checklists, deadlines, calendar exports, and smart reminders.

This React web application (`web-app/`) mirrors the workflows and user roles of the Kotlin Jetpack Compose Android app (`app/`), enabling users to sign in with the exact same accounts and synchronize documents, tasks, security PINs, profile photos, reminders, and notice Q&A exchanges against the single shared PHP & MySQL backend (`notice2action_backend`).

---

## 2. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Web Frontend (`web-app/`)** | React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), React Router DOM v7, Axios, Lucide React icons |
| **Client-Side Document OCR & Extraction** | `pdfjs-dist` (PDF page rendering & text-layer extraction), `tesseract.js` (client-side image/scanned-PDF OCR), native `DecompressionStream` (DOCX XML extraction), dynamically loaded on demand |
| **Web Quality Tooling** | `oxlint` (fast linting across 125 source files), `tsc -b` / `tsc --noEmit` (strict TypeScript checking) |
| **Android Companion (`app/`)** | Kotlin, Jetpack Compose, Material 3, CameraX, Google ML Kit Text Recognition, Firebase Cloud Messaging, `HttpURLConnection` |
| **Shared Backend (`notice2action_backend`)** | PHP 8 (Apache via XAMPP), MySQL / MariaDB (`mysqli` prepared statements), CORS headers, optional server-side Google Gemini (`gemini-1.5-flash`) |

---

## 3. System Architecture

Both the Android app and React web app act as thin clients over the **same PHP REST-style API and MySQL database**—no duplicate backend server, duplicate SQL schema, or duplicate authentication store exists inside `web-app/`.

```text
+-----------------------------------+      +------------------------------------+
|     Android Mobile App (Kotlin)   |      |      React Web App (Vite/SPA)      |
|  ApiConfig: 10.0.2.2 / LAN IP     |      |  Dev Proxy (/api) / Direct Prod URL|
+-----------------+-----------------+      +------------------+-----------------+
                  |                                           |
                  +-------------------+   +-------------------+
                                      |   |
                                      v   v
                    +---------------------------------------+
                    |    Apache + PHP 8 Backend             |
                    |  (htdocs/notice2action_backend/)      |
                    |  auth/ profile/ documents/ tasks/     |
                    |  reminders/ ai/ uploads/profiles/     |
                    +-------------------+-------------------+
                                        |
                                        v
                    +---------------------------------------+
                    |        MySQL Database                 |
                    |        Schema: `notice2action`        |
                    +---------------------------------------+
```

### Key Frontend Architecture Highlights
- **Route-Based Code Splitting:** Every route in [src/routes/AppRouter.tsx](src/routes/AppRouter.tsx) and heavy global modals (`CommandSearchModal`, `VoiceAssistantModal`) load via `React.lazy()` + `<Suspense>`, reducing the initial JavaScript entry bundle (`dist/assets/index-*.js`) to **`425.89 kB` (`137.05 kB` gzip)**.
- **Dynamic OCR Loading:** `pdfjs-dist` and `tesseract.js` in [src/utils/ocrExtractor.ts](src/utils/ocrExtractor.ts) are imported dynamically only when a user inspects or analyzes a PDF/image file.
- **Request Deduplication & Short-TTL Cache:** [src/services/requestCache.ts](src/services/requestCache.ts) deduplicates concurrent identical `GET` requests, caches read responses for 15 seconds across quick route switches, invalidates automatically on writes/deletes, and clears on logout or account deletion (`forceRefresh = true` bypasses cache for manual Sync controls).
- **Debounced Search:** [src/hooks/useDebouncedValue.ts](src/hooks/useDebouncedValue.ts) debounces search inputs in `CommandSearchModal`, `MyDocumentsPage`, `MyTasksPage`, and `AiAssistantPage`.

---

## 4. Folder Structure

### Workspace Overview
```text
notice2action/
├── app/                         # Native Android Kotlin/Compose application (untouched)
├── web-app/                     # React + TypeScript + Vite web application
└── (XAMPP) C:\xampp\htdocs\notice2action_backend\  # Shared PHP backend & SQL schema
```

### `web-app/` Directory Layout
```text
web-app/
├── .env                         # Active environment configuration
├── .env.example                 # Environment template
├── .oxlintrc.json               # Oxlint configuration
├── index.html                   # App HTML shell & Google Fonts
├── package.json                 # Dependencies & npm scripts
├── vite.config.ts               # Vite bundler + /api dev proxy configuration
└── src/
    ├── App.tsx                  # Root provider composition (Theme, Toast, App, DocumentCapture)
    ├── index.css                # Tailwind CSS v4 styles & semantic design tokens
    ├── main.tsx                 # React 19 entry point
    ├── assets/                  # Static image assets (empty after removing starter clutter)
    ├── components/
    │   ├── BrandLogo.tsx        # Notice2Action wordmark & icon mark
    │   ├── ai/                  # NoticeAiQaPanel, VoiceAssistantModal
    │   ├── auth/                # DocumentSecurityOtpModal (3-step phone OTP & PIN reset)
    │   ├── dashboard/           # StatCard, DashboardCharts, DailyAiBriefingCard, sections, skeletons
    │   ├── documents/           # CapturePipelineStepper
    │   ├── navigation/          # Sidebar, Navbar, MobileBottomNav, CommandSearchModal, NavIcon
    │   └── ui/                  # Reusable Button, Input, Select, Textarea, Card, Dialog, Avatar, Badge, Tabs, Switch, Table, Skeleton, EmptyState, PageHeader, ToastViewport
    ├── hooks/                   # useAuth, useDashboardData, useDebouncedValue, re-exports
    ├── layouts/                 # AuthLayout, AppLayout (responsive shell + keyboard shortcuts)
    ├── pages/
    │   ├── account/             # ProfilePage, LanguageSettingsPage, HelpSupportPage
    │   ├── ai/                  # AiAssistantPage
    │   ├── auth/                # OnboardingPage, LoginPage, CreateAccountPage, ForgotPasswordPage
    │   ├── dashboard/           # DashboardPage, MemberDashboardView, AdminDashboardView
    │   ├── documents/           # ScanDocumentPage, UploadDocumentPage, DocumentPreviewPage, NoticeAnalysisPage, ReviewSuggestedActionsPage, UpcomingActionsPage, MyDocumentsPage, DocumentDetailsPage, ShareNoticePage
    │   ├── groups/              # YourGroupsPage, GroupDetailsPage, PublishNoticePage (Admin route)
    │   ├── schedule/            # RemindersPage, ReminderSettingsPage, CalendarPage
    │   ├── tasks/               # MyTasksPage, TaskFormPage, TaskDetailsPage
    │   ├── DesignSystemPage.tsx # Interactive UI component showcase
    │   ├── NotFoundPage.tsx     # 404 fallback screen
    │   └── SettingsPrivacyPage.tsx
    ├── routes/                  # AppRouter.tsx (lazy routes), RouteGuards.tsx, routeConfig.ts
    ├── services/                # apiClient.ts, requestCache.ts, authService.ts, profileService.ts, documentService.ts, taskService.ts, reminderService.ts, aiService.ts
    ├── store/                   # AppContext, DocumentCaptureProvider, ThemeProvider, ToastProvider
    ├── types/                   # Shared TypeScript interfaces & models
    └── utils/                   # ocrExtractor.ts, noticeAnalyzer.ts, voiceCommandProcessor.ts, shareAndCalendarHelpers.ts, reminderStorage.ts, aiHistoryStorage.ts, groupStorage.ts, fileHelpers.ts, streakUtils.ts, roleUtils.ts, storage.ts, constants.ts
```

---

## 5. Android and Web Feature Comparison

| Feature / Screen | Android (`AppScreen.kt` / Kotlin) | Web (`web-app/` Route) | Status & Integration Notes |
| :--- | :--- | :--- | :--- |
| **Splash / Route Resolver** | `SPLASH` (`MainActivity.kt`) | `/` (`RootRedirect`) | Redirects to `/dashboard`, `/login`, or `/onboarding` from session state |
| **Onboarding** | `ONBOARDING_1`, `ONBOARDING_2` | `/onboarding` (`OnboardingPage`) | 2-step onboarding flow with Skip action |
| **Login / Registration / Reset** | `LOGIN`, `CREATE_ACCOUNT`, `FORGOT_PASSWORD` | `/login`, `/signup`, `/forgot-password` | Full form validation & PHP `auth/*` API integration |
| **Role-Based Dashboards** | `MAIN` (`DashboardScreens.kt`) | `/dashboard` (`MemberDashboardView`, `AdminDashboardView`) | Role resolved via `resolveWorkspaceRole` (`admin` if role includes `admin`/`coordinator`/`hod`, else `user`); live KPI cards, analytics charts, daily briefing, activity log |
| **Camera Scanner** | `SCAN_DOCUMENT` (CameraX + ML Kit) | `/scan` (`ScanDocumentPage`) | Live browser `getUserMedia` camera viewfinder, flip camera/torch when supported, plus gallery image fallback & cleanup guard |
| **File Upload & Text Paste** | `UPLOAD_DOCUMENT` | `/upload` (`UploadDocumentPage`) | Drag-and-drop PDF, JPG, PNG, WEBP, TXT, DOCX upload or raw pasted text |
| **Preview & OCR Correction** | `DOCUMENT_PREVIEW` | `/preview` (`DocumentPreviewPage`) | Multi-page preview + `pdfjs-dist` / `tesseract.js` progress + manual text editor |
| **Notice Analysis & Bilingual View** | `NOTICE_DETAILS` | `/notice-analysis` (`NoticeAnalysisPage`) | Plain-language summary, English / Tamil (`EN / தமிழ்`) toggle, required items checklist, PIN lock toggle, smart reminders, embedded AI Q&A |
| **Review & Save Actions** | `REVIEW_ACTIONS`, `UPCOMING_ACTIONS` | `/review-actions`, `/upcoming-actions` | Edit/add/remove suggested tasks, persist document + tasks + reminders to MySQL |
| **Documents Vault & Details** | `MY_DOCUMENTS`, `DOCUMENT_DETAILS` | `/documents`, `/documents/:id` | Debounced search, category & lock filters, session PIN unlock gate, Google Calendar/`.ics` export, delete confirmation. *(Web parses per-document `is_locked` and server `id`; untouched Android `DocumentManager.syncWithBackend` uses global session lock state)* |
| **Notice Sharing** | `SHARE_NOTICE` (Android Intent) | `/documents/:id/share` (`ShareNoticePage`) | Web Share API, clipboard copy (with error fallback), email (`mailto:`), WhatsApp Web, local group preview |
| **Tasks CRUD & Checklists** | `MY_TASKS`, `TASK_DETAILS`, `EDIT_TASK` | `/tasks`, `/tasks/new`, `/tasks/:id`, `/tasks/:id/edit` | Live MySQL task list, filter tabs, priority sort, status toggles, custom sub-checklists, delete modal |
| **Reminders & Settings** | `REMINDERS`, `REMINDER_SETTINGS` | `/reminders`, `/reminders/settings` | Local per-user storage synced to `reminders/sync_reminders.php`, Browser Notification permission alerts & Web Audio chimes |
| **Schedule Calendar** | `CALENDAR` | `/calendar` (`CalendarPage`) | Monthly grid merging tasks, notice deadlines, and active reminders |
| **AI & Voice Assistant** | `NoticeAiAssistant.kt`, `VoiceAssistant.kt` | `/ai-assistant`, Global Navbar Search & Voice Modals | Grounded queries to `ai/ask_notice.php`, offline keyword fallback, Web Speech API mic + speech synthesis when browser supports it |
| **Profile & Photo Upload** | `PROFILE`, `EditProfileDialog` | `/profile` (`ProfilePage`) | Live sync, multipart/form-data avatar upload (`profile_edit.php`), `image_base64` cross-platform compatibility |
| **Security, OTP & PIN** | `SETTINGS_PRIVACY` | `/settings` (`SettingsPrivacyPage`, `DocumentSecurityOtpModal`) | Light/Dark/System theme, 3-step phone OTP -> custom `doc_pin` update, account deletion (`auth/delete_account.php`) |
| **Language & Help** | `LANGUAGE_SETTINGS`, `HELP_SUPPORT` | `/settings/language`, `/help` | Persistent language preference (6 languages with regional preview cards; UI chrome stays English outside EN/TA notice summary toggle) & interactive FAQ |
| **Groups & Admin Notice Publisher** | `YOUR_GROUPS`, `GROUP_DETAILS`, `PUBLISH_NOTICE` | `/groups`, `/groups/:id`, `/groups/:id/publish` | Local demo workspace hubs in `localStorage`; Admin role guard (`RoleRoute`) with optional real MySQL notice/task publishing |
| **Design System Showcase** | N/A (Web addition) | `/design-system` | Interactive reference of all reusable UI primitives |

---

## 6. API Integration Documentation

All HTTP traffic routes through the centralized Axios client in [src/services/apiClient.ts](src/services/apiClient.ts) (15s timeout, automatic `FormData` multipart header handling, HTTP 401 / deleted-user 404 session-expiry interceptor, `ApiError` normalization, and `getFullImageUrl()` URL resolution).

| Domain | Service File | Method & Endpoint | Notes |
| :--- | :--- | :--- | :--- |
| **Auth** | `authService.ts` | `POST auth/login.php` | Authenticates user, clears API cache, normalizes user object |
| **Auth** | `authService.ts` | `POST auth/signup.php` | Creates `users` and `profiles` rows |
| **Auth** | `authService.ts` | `POST auth/reset_password.php` | Resets password by email |
| **Auth** | `authService.ts` | `POST auth/delete_account.php` | Deletes user account, cascaded records, uploaded avatar & local cache |
| **Profile** | `profileService.ts` | `GET profile/profile.php?user_id=` | Cached/deduped profile retrieval (`forceRefresh` supported) |
| **Profile** | `profileService.ts` | `POST profile/profile_fetch.php` | Alternate POST profile retrieval |
| **Profile** | `profileService.ts` | `POST profile/profile_add.php` | Creates profile (JSON or Multipart `image`) |
| **Profile** | `profileService.ts` | `POST profile/profile_edit.php` | Updates profile details and/or uploads photo (Multipart `image` or `image_base64`) |
| **Security** | `profileService.ts` | `POST profile/send_doc_otp.php` | Generates & logs/dispatches 6-digit phone OTP |
| **Security** | `profileService.ts` | `POST profile/verify_doc_otp.php` | Verifies OTP code |
| **Security** | `profileService.ts` | `POST profile/update_doc_pin.php` | Saves custom `doc_pin` in `profiles` & invalidates profile cache |
| **Documents** | `documentService.ts` | `POST documents/save_document.php` | Saves parsed notice, `actions_json`, and `is_locked` flag |
| **Documents** | `documentService.ts` | `GET documents/fetch_documents.php?user_id=` | Cached/deduped document list fetch |
| **Documents** | `documentService.ts` | `POST documents/delete_document.php` | Deletes by `document_id` or `user_id` + `document_title` |
| **Tasks** | `taskService.ts` | `POST tasks/save_task.php` | Inserts or updates task (`ON DUPLICATE KEY UPDATE`) & invalidates cache |
| **Tasks** | `taskService.ts` | `GET tasks/fetch_tasks.php?user_id=` | Cached/deduped task list fetch |
| **Tasks** | `taskService.ts` | `POST tasks/update_task_status.php` | Updates status (`pending`, `in_progress`, `completed`) |
| **Tasks** | `taskService.ts` | `POST tasks/delete_task.php` | Deletes task by `task_id` |
| **Reminders** | `reminderService.ts` | `POST reminders/sync_reminders.php` | Batch upserts reminders into MySQL `reminders` table |
| **AI** | `aiService.ts` | `POST ai/ask_notice.php` | Submits question + notice text; logs Q&A to `notice_chat_logs` |

---

## 7. Database Integration Overview

The shared MySQL database (`notice2action` configured in `C:/xampp/htdocs/notice2action_backend/config/config.php`) comprises:
- **Seeded Schema (`notice2action.sql`):**
  - `users` (`id`, `name`, `email`, `password` [bcrypt], `created_at`)
  - `profiles` (`user_id` FK -> `users.id` `ON DELETE CASCADE`, `image_path`, `role`, `phone`, `address`, `doc_pin` column used by `update_doc_pin.php`, `created_at`, `updated_at`)
- **Feature Tables Used / Auto-Created by PHP Endpoints:**
  - `documents` (`id`, `user_id`, `document_title`, `category`, `simple_explanation`, `key_summary`, `primary_deadline`, `days_remaining`, `issuing_authority`, `raw_ocr_text`, `actions_json`, `file_path`, `is_locked`, `expiry_date`, `created_at`)
  - `tasks` (`id`, `user_id`, `document_id`, `title`, `description`, `date_time`, `priority`, `status`, `category`, `checklist_json`, `created_at`)
  - `reminders` (`id`, `user_id`, `task_id`, `title`, `scheduled_time`, `deadline`, `status`, `timing_preset`, `source_document`)
  - `otp_verifications` (auto-created by `send_doc_otp.php`: `id`, `phone`, `otp`, `purpose`, `created_at`)
  - `notice_chat_logs` (auto-created by `ask_notice.php`: `id`, `user_id`, `document_title`, `question`, `answer`, `created_at`)

---

## 8. AI, SLM & RAG Integration Details

Notice2Action intentionally uses a **lightweight grounded backend pipeline rather than a separate client-side LLM/SLM or vector RAG database**:

1. **Server-Side AI Endpoint (`POST ai/ask_notice.php`):**
   - If `GEMINI_API_KEY` is configured on the PHP server environment, `ask_notice.php` sends the document title, extracted notice text, and user question to `gemini-1.5-flash` (`source: "gemini_ai"`).
   - Otherwise (default zero-dependency mode), it runs the built-in PHP regex/keyword NLP **Notice Intelligence Engine** (`source: "notice_intelligence_engine"`) across dates/deadlines, fines/fees, required enclosures, issuing authorities, and keyword-scored sentences.
   - All Q&A turns are logged in MySQL `notice_chat_logs`.
2. **Client-Side Extraction & Offline Assistant ([src/utils/ocrExtractor.ts](src/utils/ocrExtractor.ts), [src/utils/noticeAnalyzer.ts](src/utils/noticeAnalyzer.ts), [src/utils/voiceCommandProcessor.ts](src/utils/voiceCommandProcessor.ts)):**
   - Extracts raw text privately in the browser (`pdfjs-dist` text layer, `tesseract.js` OCR, DOCX XML unzip), synthesizes categories/priorities/deadlines/bilingual summaries (`EN` / `தமிழ்`), and offers an explicit offline Q&A fallback if the backend is unreachable.
   - Zero private AI API keys are exposed in `web-app/`.

---

## 9. Installation and Execution Instructions

### Prerequisites
- **XAMPP** (Apache + MySQL/MariaDB) running locally with `notice2action_backend` served at `http://localhost/notice2action_backend` and the `notice2action` MySQL database imported.
- **Node.js** (`>= 20`, verified with `v26.14.0`) and **npm**.

### Setup & Run (`web-app/`)
```bash
cd web-app
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

### Available Scripts
| Script | Purpose |
| :--- | :--- |
| `npm run dev` | Start Vite dev server with HMR and `/api` proxy |
| `npm run lint` | Run Oxlint across `src/` |
| `npx tsc --noEmit` | Run standalone TypeScript type-check |
| `npm run build` | Type-check (`tsc -b`) and build optimized bundle into `dist/` |
| `npm run preview` | Preview the production `dist/` build locally |

---

## 10. Environment Variable Configuration

Copy `.env.example` to `.env` inside `web-app/` if missing:

| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `http://localhost/notice2action_backend` | Base URL of the PHP backend |
| `VITE_API_PROXY_PREFIX` | `/api` | Local Vite dev-server proxy path prefix |
| `VITE_USE_API_PROXY` | `true` | Routes dev Axios calls through Vite proxy to avoid local CORS preflight friction; automatically disabled in production builds (`import.meta.env.DEV === false`) |
| `VITE_APP_NAME` | `Notice2Action` | Application display title |

*(Optional backend variable on PHP/Apache server: `GEMINI_API_KEY` enables Gemini 1.5 Flash inside `ai/ask_notice.php` without modifying frontend code.)*

---

## 11. Production Deployment Instructions

1. Update `web-app/.env` (or build-time environment) so `VITE_API_BASE_URL` points to your deployed PHP backend origin (for example `https://api.example.com/notice2action_backend`).
2. Build static assets:
   ```bash
   cd web-app
   npm ci
   npm run build
   ```
3. Deploy the generated `web-app/dist/` folder to Apache, Nginx, Netlify, or Vercel.
4. **Configure SPA History Fallback:** Because `BrowserRouter` uses clean paths (`/dashboard`, `/documents/:id`, etc.), rewrite unknown file paths to `/index.html`:
   - **Apache (`.htaccess` inside `dist/`):**
     ```apache
     RewriteEngine On
     RewriteBase /
     RewriteRule ^index\.html$ - [L]
     RewriteCond %{REQUEST_FILENAME} !-f
     RewriteCond %{REQUEST_FILENAME} !-d
     RewriteRule . /index.html [L]
     ```
   - **Nginx:** `try_files $uri $uri/ /index.html;`
5. **HTTPS Requirement:** Use HTTPS in production if users will access `/scan` webcam capture (`navigator.mediaDevices.getUserMedia`), Web Share, or Clipboard APIs cleanly across browsers.

---

## 12. Testing and Verification Report

### Directly Verified Checks (Latest Run)
| Check | Scope & Command | Verified Result |
| :--- | :--- | :--- |
| **Linter** | `npm.cmd run lint` (`oxlint`) | **Passed** — `0 warnings and 0 errors` across 125 files (`87ms`) |
| **TypeScript Typecheck** | `npx.cmd tsc --noEmit` | **Passed** — exit code `0` |
| **Production Build** | `npm.cmd run build` (`tsc -b && vite build`) | **Passed** — exit code `0`, built in `371ms`; initial entry JS `425.89 kB` (`137.05 kB` gzip), route chunks `0.9–32.1 kB`, on-demand `pdf` chunk `444.22 kB` |
| **Unit Logic (`verify_review.mjs`)** | `requestCache.ts`, `roleUtils.ts`, `noticeAnalyzer.ts` | **Passed** — verified concurrent in-flight deduplication (`1` network call for 3 parallel calls), TTL reuse, `forceRefresh`, prefix invalidation, role mapping (`user`/`admin`), and notice deadline/action extraction |
| **Live PHP/MySQL Integration** | `verify_review.mjs` & cross-platform suite against `http://localhost/notice2action_backend` | **Passed** — verified isolated disposable accounts (`id=34`, `id=35`) for Web/Android auth, password reset, locked document create/fetch, task CRUD/status update, multipart & base64 profile photo upload, phone OTP + custom PIN (`8421`/`4321`), reminder sync, and `ai/ask_notice.php` (`notice_intelligence_engine`), with clean cleanup |
| **Android & Backend Isolation** | `git status --short -- app` & recursive `.php`/`.sql` scan in `web-app/` | **Passed** — `0` `.php`/`.sql` files in `web-app/`, `0` modifications to `app/` |

### Not Verified Interactively (Environment Limits)
- **Live Chrome DevTools DOM Walkthrough:** Automated Chrome UI testing via `chrome_devtools` could not connect because Chrome was not launched with remote debugging enabled (`C:\Users\student\AppData\Local\Google\Chrome\User Data\DevToolsActivePort` `ENOENT`). Page rendering, visual states, mobile layout, and form interactions were audited by code review and backed by live API/unit tests, not live headless Chrome clicks.
- **Physical / Emulator Android APK UI:** `adb devices` reported zero attached devices/emulators, so Android HTTP contracts and payloads were verified directly against the shared PHP endpoints rather than inside a booted Android APK UI.

---

## 13. Known Limitations

1. **Reminders Sync Is Write-Only on Backend:** `reminders/sync_reminders.php` supports upsert sync to MySQL, while no `fetch_reminders.php` or `delete_reminder.php` endpoints exist in `notice2action_backend`. Reminders persist per user in browser `localStorage`, auto-hydrate from MySQL tasks (`tasks/fetch_tasks.php`), and sync outward on changes.
2. **Collaboration Groups Are Local Demo Hubs:** Matching `GroupScreens.kt` in the Android codebase, `notice2action_backend` has no groups database tables or group messaging endpoints. `YourGroupsPage` and `GroupDetailsPage` store workspace hubs locally in `localStorage`; Admins on `PublishNoticePage` can optionally persist published circulars into their MySQL `documents` and `tasks` tables.
3. **Browser vs. Android Native Capabilities:** Browsers cannot schedule OS-level `AlarmManager` alarms while closed or auto-read incoming SMS OTPs. Notifications use in-tab Web Notifications + Web Audio chimes; `CalendarPage` / detail views export via Google Calendar links and `.ics` downloads; Sharing uses Web Share + clipboard/`mailto:`/WhatsApp Web links.
4. **Legacy `.doc` Format:** Client-side document extraction supports `.pdf`, images (`JPG`/`PNG`/`WEBP`/`BMP`/`GIF`), `.txt`/text files, `.docx`, and pasted text; legacy binary `.doc` files are rejected cleanly with guidance to export as PDF or paste text.
5. **Localization Scope:** `LanguageSettingsPage` persists selection across 6 languages (`en`, `ta`, `ml`, `te`, `hi`, `kn`) with preview cards, while bilingual explanation toggling (`English` / `தமிழ்`) applies specifically to Notice AI Analysis summaries.
