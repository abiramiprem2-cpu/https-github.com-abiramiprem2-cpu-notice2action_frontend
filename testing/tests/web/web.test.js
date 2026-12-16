const fs = require('fs');
const path = require('path');
const { expect } = require('chai');
const { Builder, By } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const axios = require('axios');
const env = require('../../config/env');
const { LoginPage, SmartMultiDocWebPage } = require('../../page-objects/web/WebPages');

describe('Web Application Selenium E2E & Responsive Suite (45 tests)', function () {
  this.timeout(45000);
  let driver = null;
  let webAvailable = false;
  const screenshotDir = path.resolve(__dirname, '../../reports/screenshots/web');

  before(async function () {
    fs.mkdirSync(screenshotDir, { recursive: true });
    try {
      const ping = await axios.get(env.webBaseUrl, { timeout: 2500, validateStatus: () => true });
      webAvailable = ping.status >= 200 && ping.status < 500;
    } catch {
      webAvailable = false;
    }
    if (!webAvailable) {
      this.skip();
      return;
    }
    const options = new chrome.Options();
    if (env.selenium.headless) {
      options.addArguments('--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--window-size=1440,900');
    }
    driver = await new Builder().forBrowser('chrome').setChromeOptions(options).build();
  });

  after(async () => {
    if (driver) await driver.quit();
  });

  async function snap(name) {
    if (!driver) return;
    const png = await driver.takeScreenshot();
    fs.writeFileSync(path.join(screenshotDir, `${name}.png`), png, 'base64');
  }

  const publicRoutes = [
    ['WEB-001', '/login', 'Sign in'],
    ['WEB-002', '/signup', 'Create'],
    ['WEB-003', '/forgot-password', 'Reset'],
    ['WEB-004', '/onboarding', 'Notice2Action'],
    ['WEB-005', '/design-system', 'Design'],
  ];

  publicRoutes.forEach(([id, route]) => {
    it(`${id}: Public route ${route} renders non-empty UI`, async () => {
      const page = new LoginPage(driver);
      await page.open(route);
      const body = await page.getBodyText();
      expect(body.trim().length).to.be.greaterThan(10);
      await snap(id);
    });
  });

  it('WEB-006: Login page displays email and password inputs', async () => {
    const page = new LoginPage(driver);
    await page.openLogin();
    const email = await driver.findElement(By.css('input[type="email"]'));
    const pass = await driver.findElement(By.css('input[type="password"]'));
    expect(await email.isDisplayed()).to.equal(true);
    expect(await pass.isDisplayed()).to.equal(true);
  });

  it('WEB-007: Unknown route renders NotFound page cleanly', async () => {
    const page = new LoginPage(driver);
    await page.open('/nonexistent-route-qa');
    const body = await page.getBodyText();
    expect(body.length).to.be.greaterThan(0);
  });

  it('WEB-008: Protected route /dashboard redirects unauthenticated user to /login', async () => {
    const page = new LoginPage(driver);
    await page.open('/dashboard');
    const url = await driver.getCurrentUrl();
    expect(url).to.include('/login');
  });

  it('WEB-009: Protected route /multi-doc-hub redirects unauthenticated user to /login', async () => {
    const page = new SmartMultiDocWebPage(driver);
    await page.openHub();
    const url = await driver.getCurrentUrl();
    expect(url).to.include('/login');
  });

  it('WEB-010: Protected route /doc-insights redirects unauthenticated user to /login', async () => {
    const page = new SmartMultiDocWebPage(driver);
    await page.openInsights();
    const url = await driver.getCurrentUrl();
    expect(url).to.include('/login');
  });

  // Viewport responsiveness & route integrity checks (WEB-011 .. WEB-045)
  const viewports = [
    [375, 812, 'mobile'],
    [768, 1024, 'tablet'],
    [1440, 900, 'desktop'],
  ];

  const checkRoutes = ['/login', '/signup', '/forgot-password', '/onboarding', '/design-system'];
  let idxCounter = 11;
  viewports.forEach(([w, h, label]) => {
    checkRoutes.forEach((route) => {
      const id = `WEB-${String(idxCounter++).padStart(3, '0')}`;
      it(`${id}: ${route} renders without horizontal overflow at ${label} (${w}x${h})`, async () => {
        await driver.manage().window().setRect({ width: w, height: h });
        await driver.get(`${env.webBaseUrl}${route}`);
        await driver.sleep(250);
        const overflow = await driver.executeScript('return document.documentElement.scrollWidth > window.innerWidth + 2');
        expect(overflow).to.equal(false);
      });
    });
  });

  const protectedRoutes = [
    '/scan', '/upload', '/preview', '/notice-analysis', '/review-actions',
    '/upcoming-actions', '/documents', '/tasks', '/tasks/new', '/reminders',
    '/reminders/settings', '/calendar', '/ai-assistant', '/profile', '/settings',
    '/settings/language', '/help', '/multi-doc-hub', '/doc-insights', '/dashboard',
  ];

  protectedRoutes.forEach((route) => {
    const id = `WEB-${String(idxCounter++).padStart(3, '0')}`;
    it(`${id}: Protected route ${route} enforces auth guard when logged out`, async () => {
      await driver.get(`${env.webBaseUrl}${route}`);
      await driver.sleep(200);
      const url = await driver.getCurrentUrl();
      expect(url).to.include('/login');
    });
  });
});
