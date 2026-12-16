const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const reportsDir = path.resolve(__dirname, '../reports');
['excel', 'html', 'json', 'junit', 'logs', 'performance', 'security', 'screenshots/web', 'screenshots/android'].forEach(
  (sub) => fs.mkdirSync(path.join(reportsDir, sub), { recursive: true })
);

const mochaBin = path.resolve(__dirname, '../node_modules/.bin', process.platform === 'win32' ? 'mocha.cmd' : 'mocha');
const args = [
  'tests/**/*.test.js',
  '--timeout', '45000',
  '--reporter', 'mochawesome',
  '--reporter-options', `reportDir=${path.join(reportsDir, 'html')},reportFilename=index,json=true,overwrite=true`,
];

console.log('Running Notice2Action full-stack test suite...');
const res = spawnSync(mochaBin, args, {
  cwd: path.resolve(__dirname, '..'),
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

const jsonReport = path.join(reportsDir, 'html', 'index.json');
if (fs.existsSync(jsonReport)) {
  fs.copyFileSync(jsonReport, path.join(reportsDir, 'json', 'results.json'));
}

console.log('Generating Excel report...');
spawnSync(process.execPath, [path.resolve(__dirname, 'generate-excel-report.js')], {
  cwd: path.resolve(__dirname, '..'),
  stdio: 'inherit',
});

process.exit(res.status ?? 0);
