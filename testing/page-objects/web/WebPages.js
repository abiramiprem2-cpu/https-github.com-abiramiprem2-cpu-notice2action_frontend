const { By, until } = require('selenium-webdriver');
const env = require('../../config/env');

class BaseWebPage {
  constructor(driver) {
    this.driver = driver;
  }

  async open(route = '/') {
    await this.driver.get(`${env.webBaseUrl}${route}`);
    await this.driver.sleep(400);
  }

  async getTitle() {
    return this.driver.getTitle();
  }

  async getBodyText() {
    const el = await this.driver.findElement(By.tagName('body'));
    return el.getText();
  }

  async waitForSelector(css, timeout = 8000) {
    return this.driver.wait(until.elementLocated(By.css(css)), timeout);
  }
}

class LoginPage extends BaseWebPage {
  async openLogin() {
    await this.open('/login');
  }

  async login(email, password) {
    const emailInput = await this.waitForSelector('input[type="email"]');
    const passInput = await this.waitForSelector('input[type="password"]');
    await emailInput.clear();
    await emailInput.sendKeys(email);
    await passInput.clear();
    await passInput.sendKeys(password);
    const submitBtn = await this.waitForSelector('button[type="submit"]');
    await submitBtn.click();
    await this.driver.sleep(1000);
  }
}

class SmartMultiDocWebPage extends BaseWebPage {
  async openHub() {
    await this.open('/multi-doc-hub');
  }

  async openInsights() {
    await this.open('/doc-insights');
  }
}

module.exports = { BaseWebPage, LoginPage, SmartMultiDocWebPage };
