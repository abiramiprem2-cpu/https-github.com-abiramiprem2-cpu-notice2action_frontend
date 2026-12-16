# Architecture Analysis — Notice2Action

## 1. High-Level System Architecture
```
[Android App (Jetpack Compose)] ──HTTP/JSON/Multipart──┐
                                                      ├──> [PHP REST API (XAMPP Apache)] ──> [MySQL (notice2action)]
[Web App (React + Vite)] ──────────HTTP/JSON/Multipart──┘               │
                                                                      ▼ (proc_open JSON)
                                                         [Python AI Engine (python_ai_service.py + multi_doc_ai.py)]
```

## 2. Cross-Platform Data Flow
1. **Authentication**: Android (`AuthRepository.kt`) and Web (`authService.ts`) call `auth/signup.php`, `auth/login.php`, `auth/reset_password.php`, `auth/delete_account.php`.
2. **Document Capture & OCR**:
   - Android uses ML Kit + `PdfRenderer` (`DocumentAnalysis.kt`) or multipart upload (`MultiDocumentRepository.kt`).
   - Web uses `pdfjs-dist` + `tesseract.js` (`ocrExtractor.ts`) or multipart upload (`multiDocService.ts`).
   - Backend `documents/upload_document.php` stores files under `uploads/documents/{user_id}/`, invokes Python `ocr` + `classify`, and persists to `documents` and `document_insights`.
3. **AI Classification & Domain Analysis**:
   - `ai/classify_document.php` classifies into `Medical`, `Bank`, `Insurance`, `Education`, `Legal`, `Notices`.
   - `ai/analyze_document.php` and `ai/analyze_notice.php` extract summaries, structured domain insights, deadlines, and action tasks.
   - `ai/ask_document.php` and `ai/ask_notice.php` provide grounded Q&A with line-numbered evidence snippets.
4. **Tasks, Reminders & Analytics**:
   - `tasks/*.php`, `reminders/sync_reminders.php`, `documents/compare_documents.php`, `documents/analytics.php`.
