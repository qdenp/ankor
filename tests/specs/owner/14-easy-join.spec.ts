import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { EasyJoinPage } from '../../pages/easy-join-page';
import { STAND, TIMEOUTS } from '../../config';

/**
 * 14 — Easy Join Codes для Owner. Работает в организации пользователей (loginAs('usersOwner')), как и регистрации по коду
 * (03-signup): коды создаёт и удаляет сам тест.
 */
test.describe('Owner Easy Join Tests', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersOwner');
  });

  /**
   * 71847 Easy Join Codes
   * [step 1] Зайти в Easy Join Codes → [step 1.1] показаны коды (или пустой список)
   * [step 2] New join code → [step 2.1] форма; [step 2.2] поля team, max uses, expires at
   *   (полей active и disabled из кейса в форме создания нет: код создаётся активным)
   * [step 3-4] Заполнить, сохранить → [step 4.1] код создан и отображён в таблице
   * Код удаляется в finally (в меню строки есть Delete).
   */
  test('owner creates a join code and sees it in the table', async ({ page }) => {
    await allure.allureId('71847');
    const easyJoinPage = new EasyJoinPage(page);
    const maxUses = 7;
    let code = '';

    try {
      // [step 1]
      await easyJoinPage.goto();
      await expect(easyJoinPage.codesCount, 'Number of codes should be shown').toBeVisible({ timeout: TIMEOUTS.long });

      // [step 2]
      await easyJoinPage.newJoinCodeButton.click();
      await expect(easyJoinPage.newJoinCodeHeading).toBeVisible();
      await expect(easyJoinPage.teamSelect).toBeVisible();
      await expect(easyJoinPage.maxUsesInput).toBeVisible();
      await expect(easyJoinPage.expiresAtInput).toBeVisible();
      await easyJoinPage.cancelButton.click();
      await expect(easyJoinPage.newJoinCodeHeading).toBeHidden();

      // [step 3-4]
      code = await easyJoinPage.createJoinCode({ team: STAND.teams.users, maxUses });
      const row = easyJoinPage.getRow(code);
      await expect(row, 'The new code should be listed with its team').toContainText(STAND.teams.users);
      await expect(row).toContainText('Active');
      await expect(row, 'No uses yet, the limit is the entered max uses').toContainText(`0 / ${maxUses}`);
    } finally {
      if (code) await easyJoinPage.deleteJoinCode(code);
    }
  });
});
