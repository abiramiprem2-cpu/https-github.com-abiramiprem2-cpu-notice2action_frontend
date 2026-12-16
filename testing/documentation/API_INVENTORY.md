# API Inventory — Notice2Action Backend (`http://localhost/notice2action_backend`)

## Authentication (`auth/`)
- `POST auth/signup.php` — Register new user (`name`, `email`, `password`).
- `POST auth/login.php` — Authenticate user (`email`, `password`).
- `POST auth/reset_password.php` — Reset password (`email`, `new_password`).
- `POST auth/delete_account.php` — Delete user account (`user_id`).

## Profile & Security (`profile/`)
- `GET/POST profile/profile_fetch.php` — Fetch profile by `user_id`.
- `POST profile/profile_add.php` — Create profile.
- `POST profile/profile_edit.php` — Update profile.
- `POST profile/update_doc_pin.php` — Set/update document lock PIN.
- `POST profile/send_doc_otp.php` — Generate & log OTP for document unlock.
- `POST profile/verify_doc_otp.php` — Verify OTP.

## Documents (`documents/`)
- `POST documents/save_document.php` — Save analyzed document metadata & OCR text.
- `GET/POST documents/fetch_documents.php` — Fetch user documents (`user_id`).
- `POST documents/delete_document.php` — Delete document & linked tasks.
- `POST documents/upload_document.php` — Multipart file upload + OCR + auto-classification.
- `POST documents/compare_documents.php` — Compare two documents by ID or inline text.
- `GET/POST documents/analytics.php` — Document category counts, sensitive counts, task completion rate.

## AI & NLP (`ai/`)
- `POST ai/analyze_notice.php` — Notice analysis + Tamil explanation.
- `POST ai/ask_notice.php` — Free-form notice Q&A.
- `POST ai/classify_document.php` — Multi-domain classification (Medical, Bank, Insurance, Education, Legal, Notices).
- `POST ai/analyze_document.php` — Domain-specific structured analysis + `document_insights` persistence.
- `POST ai/ask_document.php` — Evidence-backed Q&A with line numbers and uncertainty detection.

## Tasks & Reminders (`tasks/`, `reminders/`)
- `POST tasks/save_task.php` — Create/update task.
- `GET/POST tasks/fetch_tasks.php` — Fetch tasks for `user_id`.
- `POST tasks/update_task_status.php` — Update task status/completion.
- `POST tasks/delete_task.php` — Delete task.
- `POST reminders/sync_reminders.php` — Sync reminders for `user_id`.
