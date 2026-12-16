const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

module.exports = {
  apiBaseUrl: (process.env.API_BASE_URL || 'http://localhost/notice2action_backend').replace(/\/+$/, ''),
  webBaseUrl: (process.env.WEB_BASE_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'notice2action',
  },
  selenium: {
    browser: process.env.SELENIUM_BROWSER || 'chrome',
    headless: String(process.env.HEADLESS || 'true').toLowerCase() === 'true',
  },
  appium: {
    host: process.env.APPIUM_HOST || '127.0.0.1',
    port: Number(process.env.APPIUM_PORT || 4723),
    deviceName: process.env.ANDROID_DEVICE_NAME || 'Android Emulator',
    appPackage: process.env.ANDROID_APP_PACKAGE || 'com.simats.notice2action',
    appActivity: process.env.ANDROID_APP_ACTIVITY || '.MainActivity',
    apkPath: path.resolve(__dirname, '..', process.env.ANDROID_APK_PATH || 'app/build/outputs/apk/debug/app-debug.apk'),
  },
  perf: {
    maxP95Ms: Number(process.env.PERF_MAX_P95_MS || 1500),
    connections: Number(process.env.PERF_CONNECTIONS || 10),
    durationSec: Number(process.env.PERF_DURATION_SEC || 3),
  },
};
