const fs = require('fs');
const path = require('path');
const ExcelJS = require('exceljs');

async function generate() {
  const jsonPath = path.resolve(__dirname, '../reports/json/results.json');
  const outPath = path.resolve(__dirname, '../reports/excel/Notice2Action_Test_Report.xlsx');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  if (!fs.existsSync(jsonPath)) {
    console.error('Missing results.json at', jsonPath);
    process.exit(1);
  }

  const report = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const stats = report.stats || {};
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Notice2Action QA Automation';
  wb.created = new Date();

  const summary = wb.addWorksheet('Executive Summary');
  summary.columns = [
    { header: 'Metric', key: 'metric', width: 30 },
    { header: 'Value', key: 'value', width: 25 },
  ];
  summary.addRows([
    { metric: 'Total Suites', value: stats.suites ?? 0 },
    { metric: 'Total Tests', value: stats.tests ?? 0 },
    { metric: 'Passed', value: stats.passes ?? 0 },
    { metric: 'Failed', value: stats.failures ?? 0 },
    { metric: 'Skipped / Pending', value: stats.pending ?? 0 },
    { metric: 'Duration (ms)', value: stats.duration ?? 0 },
    { metric: 'Pass Rate (%)', value: stats.tests ? Number(((stats.passes / stats.tests) * 100).toFixed(2)) : 0 },
    { metric: 'Generated At', value: new Date().toISOString() },
  ]);

  const casesSheet = wb.addWorksheet('All Test Cases');
  casesSheet.columns = [
    { header: 'Suite', key: 'suite', width: 38 },
    { header: 'Test Title', key: 'title', width: 65 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Duration (ms)', key: 'duration', width: 15 },
    { header: 'Error / Note', key: 'err', width: 55 },
  ];

  function walkSuite(suite, parentTitle = '') {
    const suiteTitle = suite.title ? (parentTitle ? `${parentTitle} > ${suite.title}` : suite.title) : parentTitle;
    (suite.tests || []).forEach((t) => {
      casesSheet.addRow({
        suite: suiteTitle || 'Root',
        title: t.title,
        status: t.pending ? 'SKIPPED' : t.pass ? 'PASSED' : 'FAILED',
        duration: t.duration ?? 0,
        err: t.err?.message || '',
      });
    });
    (suite.suites || []).forEach((child) => walkSuite(child, suiteTitle));
  }

  (report.results || []).forEach((r) => walkSuite(r));

  await wb.xlsx.writeFile(outPath);
  console.log('Excel report generated:', outPath);
}

generate().catch((e) => {
  console.error(e);
  process.exit(1);
});
