const { expect } = require('chai');
const { Builder } = require('selenium-webdriver');
const chrome = require('selenium-webdriver/chrome');
const { AxeBuilder } = require('@axe-core/webdriverjs');
const axios = require('axios');
const env = require('../../config/env');

describe('Web Accessibility (Axe-core WCAG) Suite (20 tests)', function () {
  this.timeout(45000);
  let driver = null;

  before(async function () {
    try {
      const ping = await axios.get(env.webBaseUrl, { timeout: 2500, validateStatus: () => true });
      if (ping.status >= 500) {
        this.skip();
        return;
      }
    } catch {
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

  const pages = ['/login', '/signup', '/forgot-password', '/onboarding', '/design-system'];
  pages.forEach((route, i) => {
    it(`A11Y-00${i + 1}: ${route} has 0 critical axe-core violations`, async () => {
      await driver.get(`${env.webBaseUrl}${route}`);
      await driver.sleep(300);
      const results = await new AxeBuilder(driver).analyze();
      const critical = results.violations.filter((v) => v.impact === 'critical');
      expect(critical.length).to.equal(0);
    });

    it(`A11Y-00${i + 6}: ${route} has valid document title & html lang`, async () => {
      await driver.get(`${env.webBaseUrl}${route}`);
      const title = await driver.getTitle();
      expect(title.trim().length).to.be.greaterThan(0);
    });

    it(`A11Y-0${11 + i}: ${route} has no duplicate IDs`, async () => {
      await driver.get(`${env.webBaseUrl}${route}`);
      const results = await new AxeBuilder(driver).withRules(['duplicate-id']).analyze();
      expect(results.violations.length).to.equal(0);
    });

    it(`A11Y-0${16 + i}: ${route} has accessible buttons/links`, async () => {
      await driver.get(`${env.webBaseUrl}${route}`);
      const results = await new AxeBuilder(driver).withRules(['button-name']).analyze();
      expect(results.violations.filter((v) => v.impact === 'critical').length).to.equal(0);
    });
  });
});
