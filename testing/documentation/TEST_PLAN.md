# Test Plan & Requirements Traceability — Notice2Action

## 1. Scope & Objectives
Implement a centralized Node.js + Mocha + Chai + Selenium + Appium + Autocannon + Axe-core + ExcelJS + Mochawesome testing framework under `testing/` with **400+ unique test cases** across 12 test categories:
1. `web` (Selenium WebDriver)
2. `android` (Appium UiAutomator2 + Android source/APK verification)
3. `api` (Axios REST API tests)
4. `database` (MySQL2 schema, CRUD, integrity, performance)
5. `integration` (End-to-end Backend + DB + AI + Web/Android contract flows)
6. `validation` (Input boundary, malformed payloads, file type/size limits)
7. `authentication` (Signup, Login, Reset Password, Account Deletion, OTP/PIN)
8. `security` (SQLi, XSS, IDOR, path traversal, CORS, sensitive data exposure)
9. `performance` (Autocannon load/latency/throughput benchmarks)
10. `accessibility` (Axe-core WCAG checks on Web UI)
11. `reliability` (Error recovery, empty/corrupt OCR, concurrency, idempotency)
12. `ai` (Classification, 6-domain analysis, evidence Q&A, uncertainty, comparison)

## 2. Requirements Traceability Matrix
| Req ID | Feature | Test Suite(s) |
|---|---|---|
| REQ-01 | User Auth & Account Lifecycle | `authentication`, `api`, `security`, `web`, `android` |
| REQ-02 | Document Upload & OCR Extraction | `api`, `validation`, `integration`, `web`, `android` |
| REQ-03 | AI Multi-Domain Classification | `ai`, `api`, `integration` |
| REQ-04 | 6-Domain Analysis (Medical/Bank/Insurance/Edu/Legal/Notice) | `ai`, `api`, `database` |
| REQ-05 | Evidence-Grounded Q&A & Uncertainty | `ai`, `validation`, `reliability` |
| REQ-06 | Tasks, Reminders, Comparison & Charts | `api`, `database`, `integration`, `web` |
| REQ-07 | Privacy, PIN Lock & Security | `security`, `authentication`, `api` |
| REQ-08 | Performance, Accessibility & Reliability | `performance`, `accessibility`, `reliability` |
