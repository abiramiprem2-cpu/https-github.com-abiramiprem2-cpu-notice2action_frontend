# Feature Inventory — Notice2Action

| Module | Android Screen / Class | Web Page / Service | Backend Endpoint(s) |
|---|---|---|---|
| Authentication | `AuthScreens.kt`, `AuthRepository.kt` | `LoginPage`, `CreateAccountPage`, `ForgotPasswordPage` | `auth/login.php`, `auth/signup.php`, `auth/reset_password.php`, `auth/delete_account.php` |
| Profile & PIN Lock | `ProfileScreens.kt` | `ProfilePage`, `SettingsPrivacyPage` | `profile/profile*.php`, `profile/update_doc_pin.php`, `profile/send_doc_otp.php`, `profile/verify_doc_otp.php` |
| Dashboard | `DashboardScreens.kt` | `DashboardPage` | `documents/fetch_documents.php`, `tasks/fetch_tasks.php` |
| Notice Scan & Upload | `DocumentScreens.kt` | `ScanDocumentPage`, `UploadDocumentPage`, `DocumentPreviewPage` | `documents/save_document.php`, `ai/analyze_notice.php` |
| Multi-Doc AI Hub | `MultiDocumentScreens.kt` | `SmartMultiDocPage` | `documents/upload_document.php`, `ai/classify_document.php`, `ai/analyze_document.php`, `ai/ask_document.php` |
| Analytics & Compare | `MultiDocumentScreens.kt` (`DocumentInsightsChartsScreen`) | `DocumentInsightsPage` | `documents/analytics.php`, `documents/compare_documents.php` |
| Tasks & Calendar | `TaskScreens.kt`, `CalendarScreens.kt` | `MyTasksPage`, `TaskFormPage`, `TaskDetailsPage`, `CalendarPage` | `tasks/save_task.php`, `tasks/fetch_tasks.php`, `tasks/update_task_status.php`, `tasks/delete_task.php` |
| Reminders | `ReminderScreens.kt`, `AlarmReceiver.kt` | `RemindersPage`, `ReminderSettingsPage` | `reminders/sync_reminders.php` |
