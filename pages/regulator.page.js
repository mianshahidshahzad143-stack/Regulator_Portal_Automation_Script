const { expect } = require('@playwright/test');
const env = require('../config/env');

// Regulator page object — real admin portal flow.
//
// Flow (har role same):
//   1. openDashboard()        -> login ke baad /regulator/dashboard
//   2. openNewApplications()  -> sidebar toggle -> New Applications
//   3. openApplication(name)  -> scheme row ka Detail (/regulator/applications/.../proposedarea)
//   4. checkDocuments(count)  -> har tab (Proposed Area, Owners Details,
//                                Land Detail, Plans) ke docs:
//                                View Document -> Check -> browser back
//   5. addNoting(role, msg)   -> Noting tab -> Select Role -> message -> Add Note
//   6. logout (run-flow.js)
//
// Har step me fallback hai: agar click selector na mile to direct URL par
// navigate kar deta hai, taake flow kisi ek selector ki wajah se na ruke.
class RegulatorPage {
  constructor(page) {
    this.page = page;

    // Document-check tabs (isi order me). Plans ke baad Noting.
    this.docTabs = ['Proposed Area', 'Owners Details', 'Land Detail', 'Plans'];
  }

  async shot(name) {
    await this.page.screenshot({ path: `test-results/${name}.png` }).catch(() => {});
  }

  // Regulator dashboard par jao (login ke baad).
  async openDashboard() {
    await this.page.goto(`${env.adminBaseUrl}/regulator/dashboard`, { waitUntil: 'domcontentloaded' });
    await expect(this.page).toHaveURL(env.regulatorDashboardPattern, { timeout: 30000 });
  }

  // Sidebar toggle -> New Applications / In Process Applications.
  async openNewApplications(listTab = 'New Applications') {
    const isInProcess = /in\s*process/i.test(listTab);
    const urlPattern = isInProcess
      ? /\/regulator\/applications\/in-process-applications(?:\/|$)/i
      : /\/regulator\/applications(?:\/|$)/i;

    if (urlPattern.test(this.page.url())) {
      await this.waitTable();
      return;
    }

    // Pehle nav link check karo (sidebar pehle se open ho sakta hai).
    const newAppLink = this.page
      .locator('.nav-link:visible')
      .filter({ hasText: new RegExp(listTab, 'i') })
      .first();
    await newAppLink.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});

    // Agar link visible nahi, sidebar toggle click karo (expand).
    if (!(await newAppLink.isVisible().catch(() => false))) {
      const toggleCandidates = [
        this.page.locator('button.absolute.top-2.-right-4.rounded-full'),
        this.page.locator('button[data-slot="dropdown-menu-trigger"]'),
        this.page.getByRole('button', { name: /menu|sidebar|toggle|open|expand/i })
      ];

      for (const toggle of toggleCandidates) {
        const t = toggle.first();
        if (await t.isVisible().catch(() => false)) {
          await t.click().catch(() => {});
          await this.page.waitForTimeout(env.minActionDelayMs);
          if (await newAppLink.isVisible().catch(() => false)) break;
        }
      }
      await newAppLink.waitFor({ state: 'visible', timeout: 8000 }).catch(() => {});
    }

    if (await newAppLink.isVisible().catch(() => false)) {
      await newAppLink.click().catch(() => {});
      await this.page.waitForLoadState('domcontentloaded').catch(() => {});
    }

    // Fallback: direct URL
    if (!urlPattern.test(this.page.url())) {
      console.log(`${listTab} link not found — navigating directly.`);
      const fallback = isInProcess
        ? `${env.adminBaseUrl}/regulator/applications/in-process-applications`
        : `${env.adminBaseUrl}/regulator/applications`;
      await this.page.goto(fallback, { waitUntil: 'domcontentloaded' });
    }

    await this.waitTable();
    console.log(`Opened ${listTab} list.`);
  }

  // Table async load hota hai (API ke baad). Row aane tak wait karo.
  async waitTable() {
    await this.page
      .locator('a[href*="/regulator/applications/"]')
      .first()
      .waitFor({ state: 'visible', timeout: 45000 })
      .catch(() => {});
  }

  // Scheme name ki row se Detail par click.
  async openApplication(schemeName) {
    const row = this.page.locator('tr', { hasText: schemeName }).first();

    // 1) Search box me scheme name + Enter (list badi ho to bhi mile).
    const search = this.page
      .getByPlaceholder(/search/i)
      .or(this.page.getByRole('textbox', { name: /search/i }))
      .first();

    if (await search.isVisible().catch(() => false)) {
      await search.fill(schemeName);
      await search.press('Enter').catch(() => {});
      await this.page.waitForTimeout(env.minActionDelayMs);
    }

    // 2) Agar search se row na mile to pages par dhoondo (Next page).
    if (!(await row.isVisible().catch(() => false))) {
      const maxPages = 15;
      for (let p = 1; p <= maxPages; p++) {
        if (await row.isVisible().catch(() => false)) break;

        const nextBtn = this.page
          .getByRole('button', { name: /next|›|»/i })
          .or(this.page.locator('button[aria-label*="next" i]'))
          .first();

        if (!(await nextBtn.isVisible().catch(() => false))) break;
        await nextBtn.click().catch(() => {});
        await this.page.waitForTimeout(env.minActionDelayMs);
      }
    }

    // 3) Row visible hone tak wait (async load).
    await expect(row).toBeVisible({ timeout: 45000 });

    // Row wide ho sakti hai — Detail tak scroll.
    const detailLink = row.getByRole('link', { name: /^detail$/i }).first();
    await expect(detailLink).toBeVisible({ timeout: 30000 });
    await detailLink.scrollIntoViewIfNeeded();
    await detailLink.click();

    await this.page.waitForLoadState('domcontentloaded');
    await expect(this.page).toHaveURL(/\/regulator\/applications\//i, { timeout: 30000 });
    console.log(`Opened application: ${schemeName}`);
  }

  // Ek tab ke saare documents: View Document -> Check -> browser back.
  // KML/map wala View Document (jo "Professional Team Requirements" header se
  // pehle aata hai) skip hota hai — sirf header ke under wale docs check hote hain.
  async checkDocumentsInTab() {
    const docButton = () => this.page.getByRole('button', { name: /view document/i });

    // Pehla View Document aane tak wait (tab async load).
    await docButton()
      .first()
      .waitFor({ state: 'visible', timeout: 45000 })
      .catch(() => {});

    const total = await docButton().count();

    if (total === 0) {
      console.warn('  No "View Document" buttons found in this tab.');
      return 0;
    }

    // Header ke baad wale docs se start karo (KML/map skip).
    let start = 0;
    const header = this.page
      .locator('.bg-primary')
      .filter({ hasText: /Professional Team Requirements/i })
      .first();

    if (await header.isVisible().catch(() => false)) {
      const headerHandle = await header.elementHandle();
      for (let i = 0; i < total; i++) {
        const isAfter = await docButton()
          .nth(i)
          .evaluate(
            (el, h) => (h ? !!(h.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) : false),
            headerHandle
          )
          .catch(() => false);

        if (isAfter) {
          start = i;
          break;
        }
      }
      console.log(`  (skipping ${start} KML/map document(s))`);
    }

    let checked = 0;

    for (let i = start; i < total; i++) {
      // Har iteration me dobara locate karo (DOM back-refresh ke baad badalta hai).
      const button = docButton().nth(i);
      await button.click();
      await this.page.waitForLoadState('domcontentloaded');

      // Doc viewer (dialog) me Check button — poore page par dhoondo (dialog
      // content load hone mein waqt lagta hai). Agar doc pehle se checked ho to
      // Check button nahi hota — us case me skip kar dete hain.
      const checkBtn = this.page.getByRole('button', { name: /^check$/i }).first();

      try {
        await expect(checkBtn).toBeVisible({ timeout: 5000 });
        await checkBtn.click();
      } catch {
        console.warn('  Check button not found (already checked?) — skipped.');
        const close = this.page.getByRole('button', { name: /close/i }).first();
        if (await close.isVisible().catch(() => false)) await close.click().catch(() => {});
      }

      // Loading -> browser back
      await this.page.waitForTimeout(env.minActionDelayMs);
      await this.page.goBack({ waitUntil: 'domcontentloaded' });
      await this.page.waitForTimeout(env.minActionDelayMs);
      await this.page.waitForTimeout(2000);

      checked++;
      console.log(`  checked document ${checked}/${total - start}`);
    }

    return checked;
  }

  // Har document-check tab par jao aur us ke docs check karo.
  async checkDocuments() {
    let grandTotal = 0;

    // Tabs async load hote hain — pehla tab aane tak wait.
    await this.page
      .getByRole('tab', { name: /proposed area/i })
      .first()
      .waitFor({ state: 'visible', timeout: 45000 })
      .catch(() => {});

    for (const tabName of this.docTabs) {
      let tab = this.page.getByRole('tab', { name: new RegExp(tabName, 'i') }).first();

      if (!(await tab.isVisible().catch(() => false))) {
        tab = this.page.getByText(new RegExp(`^${tabName}$`, 'i')).first();
      }

      if (!(await tab.isVisible().catch(() => false))) {
        console.warn(`Tab not found: ${tabName} — skipped.`);
        continue;
      }

      await tab.scrollIntoViewIfNeeded().catch(() => {});
      await tab.click();
      await this.page.waitForTimeout(3000);

      console.log(`Tab: ${tabName}`);
      const checked = await this.checkDocumentsInTab();
      grandTotal += checked;
    }

    console.log(`Checked ${grandTotal} document(s) across all tabs.`);
    return grandTotal;
  }

  // Noting tab: role select karo, message likho, Add Note.
  async addNoting(role, message) {
    const notingTab = this.page.getByRole('tab', { name: /^noting$/i }).first();
    await expect(notingTab).toBeVisible({ timeout: 30000 });
    await notingTab.scrollIntoViewIfNeeded().catch(() => {});
    await notingTab.click();
    await this.page.waitForTimeout(4000);

    // Select Role dropdown (button ya text — dono handle)
    let selectRole = this.page.getByRole('button', { name: /select role/i }).first();
    if (!(await selectRole.isVisible().catch(() => false))) {
      selectRole = this.page.getByText(/select role/i).first();
    }

    try {
      await expect(selectRole).toBeVisible({ timeout: 45000 });
    } catch {
      console.warn('  Noting form (Select Role) not available on this screen — skipped.');
      return false;
    }

    await selectRole.click();
    await this.page.waitForTimeout(env.minActionDelayMs);

    // Role option (e.g. DEPUTY DIRECTOR / Director / CMP)
    const option = this.page
      .getByRole('button', { name: new RegExp(`^${role}$`, 'i') })
      .first();
    await expect(option).toBeVisible({ timeout: 30000 });
    await option.click();
    await this.page.waitForTimeout(env.minActionDelayMs);

    // Message (contenteditable)
    const editor = this.page.locator('div[contenteditable="true"]').first();
    await expect(editor).toBeVisible({ timeout: 30000 });
    await editor.fill(message);

    // Add Note
    const addNote = this.page.getByRole('button', { name: /add note/i }).first();
    await expect(addNote).toBeVisible({ timeout: 30000 });
    await addNote.click();
    await this.page.waitForTimeout(env.minActionDelayMs);

    console.log(`Noting added (to ${role}).`);
  }

  // Login verify: dashboard tak pohncho (sirf login/logout check).
  async loginLogoutCheck() {
    await this.openDashboard();
    await this.page.waitForTimeout(env.minActionDelayMs);
    console.log('Dashboard reached — login OK.');
  }

  // Ek role ka poora stage: open -> docs check -> noting (sirf ek bar).
  async runStage(schemeName, role, noteTo, message, listTab = 'New Applications') {
    console.log(`\n--- Regulator stage: ${role} ---`);

    await this.openDashboard();
    await this.openNewApplications(listTab);
    await this.openApplication(schemeName);
    await this.checkDocuments();
    await this.addNoting(noteTo, message);
  }
}

module.exports = { RegulatorPage };