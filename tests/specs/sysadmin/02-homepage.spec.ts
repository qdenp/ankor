import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { HomePage } from '../../pages/home-page';
import { OrganizationPage } from '../../pages/organization-page';
import { CREDENTIALS } from '../../config';

/** Карточки статистики Home у SysAdmin (как у Owner/Admin) */
const STAT_CARDS = ['Total Athletes', 'Submitted Evaluations', 'Shared Plans', 'Active Coaches'];

/**
 * 02 — Home (пункт меню Home) для SysAdmin.
 * SysAdmin tests run sequentially within the role.
 */
test.describe('SysAdmin Home Page Tests', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('sysadmin');
  });

  // 72679: Home page (System Administrator) — счётчики текущей организации
  test('should show counters of the current organization on Home', async ({ page }) => {
    await allure.allureId('72679');
    const homePage = new HomePage(page);
    const orgPage = new OrganizationPage(page);

    // [step 1] Перейти на Home → exp 4 карточки с числами
    await homePage.goto();
    for (const label of STAT_CARDS) {
      await expect(homePage.getStatValue(label), `${label} should show a number`).toHaveText(/^\d+$/);
    }
    // exp карточки Teams нет (после положительной проверки карточек)
    await expect(homePage.getStatLabel('Teams'), 'Teams count should not be one of the cards').toBeHidden();

    // [step 2] Счётчики относятся к текущей организации, а не ко всей платформе
    const ownAthletes = await homePage.getStatValue('Total Athletes').innerText();

    // [step 3] Manage organizations → Open у другой организации → Home → exp счётчики другой организации
    const orgName = await orgPage.openOrganization(CREDENTIALS.owner.email);
    await homePage.goto();
    // Сначала доказательство, что открыта другая организация, потом сравнение чисел (у двух организаций они могут совпасть только случайно)
    await expect(homePage.currentOrganization, 'Sidebar should show the opened organization').toHaveText(orgName);
    await expect(homePage.getStatValue('Total Athletes')).toHaveText(/^\d+$/);
    await expect(homePage.getStatValue('Total Athletes'), 'Counters should belong to the newly opened organization').not.toHaveText(ownAthletes);
  });
});
