const { expect } = require('@playwright/test');
const env = require('../config/env.js');

// Regulator login (admin portal):
//   admin /login -> Continue with CIMS -> CIMS (Username + Password + Login)
//   -> regulator dashboard.
// Credentials config/regulators.js se aate hain.
async function loginRegulator(page, { email, password } = {}) {
  const adminBaseUrl = env.adminBaseUrl;
  const cimsHost = env.cimsHost;
  const dashboardPattern = env.regulatorDashboardPattern;

  if (!email || !password) {
    throw new Error(
      'Missing regulator credentials. Set email/password in config/regulators.js.'
    );
  }

  const loginUrl = `${adminBaseUrl}${env.adminLoginPath}`;
  const maxNavigationAttempts = 3;

  for (let attempt = 1; attempt <= maxNavigationAttempts; attempt++) {
    try {
      await page.goto(loginUrl, { waitUntil: 'domcontentloaded' });
      break;
    } catch (error) {
      const isTransientNetworkError =
        /net::ERR_(?:CONNECTION_RESET|CONNECTION_CLOSED|CONNECTION_REFUSED|TIMED_OUT|NETWORK_CHANGED)/i.test(
          error.message
        );

      if (!isTransientNetworkError || attempt === maxNavigationAttempts) {
        throw error;
      }

      console.warn(
        `Login page navigation failed (${attempt}/${maxNavigationAttempts}): ` +
          `${error.message.split('\n')[0]}. Retrying.`
      );
      await page.waitForTimeout(attempt * 1000);
    }
  }

  // Continue with CIMS
  const continueWithCims = page.getByRole('button', { name: /continue with cims/i });
  await expect(continueWithCims).toBeVisible({ timeout: 30000 });
  await expect(continueWithCims).toBeEnabled({ timeout: 30000 });
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});

  await Promise.all([
    page.waitForURL(url => url.hostname === cimsHost, {
      timeout: 60000,
      waitUntil: 'domcontentloaded'
    }),
    continueWithCims.click()
  ]);

  await page.waitForLoadState('domcontentloaded');

  // CIMS form: "Enter your Username" (text) + "Enter your Password" (password) + Login
  const usernameInput = page.getByPlaceholder(/enter your username/i)
    .or(page.locator('input[type="text"]'));
  const passwordInput = page.getByPlaceholder(/enter your password/i)
    .or(page.locator('input[type="password"]'));
  const loginBtn = page.getByRole('button', { name: /^login$/i });

  await expect(usernameInput).toBeVisible({ timeout: 30000 });
  await usernameInput.fill(email);
  await passwordInput.fill(password);
  await loginBtn.click();

  // Redirect to the regulator dashboard
  await page.waitForURL(
    url => url.hostname === new URL(adminBaseUrl).hostname && dashboardPattern.test(url.pathname),
    { timeout: 90000 }
  );
  await page.waitForLoadState('domcontentloaded');

  console.log(`Regulator logged in successfully (${email}).`);
}

module.exports = { loginRegulator };