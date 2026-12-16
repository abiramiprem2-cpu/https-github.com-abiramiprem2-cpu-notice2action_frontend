const fs = require('fs');
const path = require('path');

const RECORDS_FILE = path.resolve(__dirname, '../reports/json/test-records.json');

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function appendRecord(record) {
  ensureDir(RECORDS_FILE);
  let list = [];
  if (fs.existsSync(RECORDS_FILE)) {
    try {
      list = JSON.parse(fs.readFileSync(RECORDS_FILE, 'utf8'));
    } catch {
      list = [];
    }
  }
  list.push(record);
  fs.writeFileSync(RECORDS_FILE, JSON.stringify(list, null, 2));
}

module.exports = { RECORDS_FILE, appendRecord };
