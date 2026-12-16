class AndroidLoginScreen {
  constructor(driver) {
    this.driver = driver;
  }

  async getActivity() {
    return this.driver.getCurrentActivity();
  }

  async findByText(text) {
    return this.driver.$(`android=new UiSelector().textContains("${text}")`);
  }
}

class AndroidSmartHubScreen {
  constructor(driver) {
    this.driver = driver;
  }

  async openSmartHubCard() {
    const el = await this.driver.$('android=new UiSelector().textContains("Smart Multi-Doc AI")');
    await el.click();
  }

  async openChartsCard() {
    const el = await this.driver.$('android=new UiSelector().textContains("Charts & Compare")');
    await el.click();
  }
}

module.exports = { AndroidLoginScreen, AndroidSmartHubScreen };
