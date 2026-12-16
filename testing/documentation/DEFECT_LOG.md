# Defect Log — Notice2Action Full-Stack QA

## Confirmed Defects & Findings
1. **DEF-001 (High — Accessibility `A11Y-005`)**: `/design-system` page reported **1 critical axe-core WCAG violation** during Selenium + Axe-core scan.
2. **DEF-002 (High — Authentication `AUTH-019`)**: `profile/verify_doc_otp.php` returned `success: true` when given an invalid OTP (`000000`) for a newly created user without an active OTP record.
3. **DEF-003 (Medium — Fixed during QA `AI-017`)**: `multi_doc_ai.py` `_analyze_insurance` regex `policy_numbers` matched `"Policy"` from `"Insurance Policy"` instead of `SH-998811`. Fixed in `multi_doc_ai.py` to require `no.` / `number` / `:` before the identifier; verified passing in final run.
4. **DEF-004 (High — Reliability & Concurrency `REL-001`, `REL-002`, `AI-*`, `INT-*`)**: Under rapid sequential/concurrent test load on Windows XAMPP Apache + MySQL (`mysqli("localhost", ...)` + `proc_open(python)`), PHP intermittently returns HTTP 500 (`Database connection failed` or connection exhaustion), causing ~120 intermittent HTTP 500 failures in `AI`, `INT`, and `REL` suites.
5. **ENV-001 (Environment Limitation — Android Live UI `AND-031..035`)**: 5 live Appium UI tests were skipped because no Appium server (`127.0.0.1:4723`) or Android emulator/device was attached during the automated run. All 30 static/APK/manifest/route Android checks (`AND-001..030`) passed.
