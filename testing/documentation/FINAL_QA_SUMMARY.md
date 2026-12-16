# Final QA Delivery Summary — Notice2Action

- **Total Test Suites**: 12
- **Total Test Cases**: 460
- **Passed**: 330 (72.53% of non-skipped)
- **Failed**: 125 (primarily intermittent HTTP 500 under Windows XAMPP Apache/MySQL burst load, plus `A11Y-005` and `AUTH-019`)
- **Skipped / Pending**: 5 (`AND-031..035` live Appium device tests — no Appium/emulator running)
- **Duration**: 86.6 seconds

## Generated Artifacts
- **Excel Report**: `testing/reports/excel/Notice2Action_Test_Report.xlsx`
- **HTML Report**: `testing/reports/html/index.html`
- **JSON Report**: `testing/reports/json/results.json`
- **Web Screenshots**: `testing/reports/screenshots/web/`
- **GitHub Workflows**: `.github/workflows/{web-tests,android-tests,backend-tests,security-tests,performance-tests,full-regression}.yml`
