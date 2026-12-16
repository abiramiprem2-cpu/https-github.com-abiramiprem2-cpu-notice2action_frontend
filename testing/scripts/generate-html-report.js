const fs = require('fs');
const path = require('path');

const htmlPath = path.resolve(__dirname, '../reports/html/index.html');
if (fs.existsSync(htmlPath)) {
  console.log('HTML report available at:', htmlPath);
} else {
  console.log('Run `npm test` first to generate Mochawesome HTML report.');
}
