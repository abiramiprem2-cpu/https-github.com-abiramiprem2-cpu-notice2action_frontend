# Requirements Traceability Matrix (RTM)

| Requirement | Module | Backend Endpoint / Component | Test IDs |
|---|---|---|---|
| Auth Signup / Login / Reset / Delete | Auth | `auth/*.php` | `AUTH-001` .. `AUTH-040` |
| API Contract & CRUD | REST API | `documents/*.php`, `tasks/*.php`, `profile/*.php`, `reminders/*.php` | `API-001` .. `API-060` |
| MySQL Schema & Referential Integrity | Database | `notice2action` DB (8 tables) | `DB-001` .. `DB-035` |
| Multi-Doc AI Classification & 6-Domain NLP | AI Engine | `ai/*.php`, `multi_doc_ai.py`, `python_ai_service.py` | `AI-001` .. `AI-050` |
| Input Validation & Boundary Handling | Validation | All PHP endpoints | `VAL-001` .. `VAL-040` |
| Defensive Security (SQLi/XSS/IDOR/Traversal) | Security | All PHP endpoints & uploads | `SEC-001` .. `SEC-040` |
| Load & Latency Benchmarks | Performance | `login`, `fetch_documents`, `classify`, `analytics` | `PERF-001` .. `PERF-020` |
| Web UI Automation (Selenium) | Web App | `web-app/` routes & forms | `WEB-001` .. `WEB-045` |
| Accessibility (Axe-core WCAG) | Web App | `web-app/` public & protected pages | `A11Y-001` .. `A11Y-020` |
| Android Automation (Appium) | Android App | `com.simats.notice2action` | `AND-001` .. `AND-035` |
| Cross-Platform Integration | Full Stack | Web + Android + Backend + DB + AI | `INT-001` .. `INT-030` |
| Reliability & Recovery | Resilience | Concurrent requests, malformed OCR, fallbacks | `REL-001` .. `REL-025` |
