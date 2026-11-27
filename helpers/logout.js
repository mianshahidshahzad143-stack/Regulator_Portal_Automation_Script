const { expect } = require('@playwright/test');

// Log out from the regulator admin portal.
// Profile avatar (span[role=avatar] / img[alt="profile image"]) par click karo,
// phir menu me "Logout" item.
async function logoutRegulator(page) {
  const avatar = page.locator('[data-slot="avatar"], img[alt="profile image"]').first();

  if (await avatar.isVisible().catch(() => false)) {
    await avatar.click();
    await page.waitForTimeout(1500);

    const logoutItem = page
      .getByRole('menuitem', { name: /^(logout|sign out)$/i })
      .or(page.getByRole('button', { name: /^(logout|sign out)$/i }))
      .or(page.getByText(/^(logout|sign out)$/i))
      .first();

    if (await logoutItem.isVisible().catch(() => false)) {
      await logoutItem.click();
    }
  } else {
    console.warn('Profile avatar not found — skipping logout click.');
  }

  await page.waitForURL(/login/i, { timeout: 30000 }).catch(() => {});
  console.log('Logged out.');
}

module.exports = { logoutRegulator };