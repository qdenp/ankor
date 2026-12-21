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

  /**
   * 71850 Delete code
   * [step 1] Delete в меню строки → [step 1.1] открылось окно подтверждения для этого кода
   * [step 2] Подтвердить → [step 2.1] код удалён из списка
   */
  test('owner deletes a join code after confirmation', async ({ page }) => {
    await allure.allureId('71850');
    const easyJoinPage = new EasyJoinPage(page);
    await easyJoinPage.goto();
    const code = await easyJoinPage.createJoinCode({ team: STAND.teams.joinCodes, maxUses: 9 });
    let deleted = false;

    try {
      await easyJoinPage.openDeleteDialog(code);
      await expect(easyJoinPage.deleteDialog, 'The confirmation should name the code').toContainText(code);
      await easyJoinPage.confirmDelete();
      deleted = true;

      await expect(easyJoinPage.getRow(code), 'The deleted code should be gone from the list').toBeHidden();
    } finally {
      // Тест упал до удаления — убираем код сами
      if (!deleted) await easyJoinPage.removeJoinCode(code);
    }
  });

  /**
   * 71849 Copy
   * [step 1] Иконка Copy у кода → [step 1.1] код скопирован в буфер обмена и его можно вставить
   */
  test('owner copies a join code to the clipboard', async ({ page, context }) => {
    await allure.allureId('71849');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const easyJoinPage = new EasyJoinPage(page);
    await easyJoinPage.goto();
    const code = await easyJoinPage.createJoinCode({ team: STAND.teams.joinCodes, maxUses: 9 });

    try {
      await easyJoinPage.getCopyButton(code).click();
      await expect.poll(() => easyJoinPage.readClipboard(), { message: 'The code should be in the clipboard', timeout: TIMEOUTS.long }).toBe(code);
    } finally {
      await easyJoinPage.deleteJoinCode(code);
    }
  });

  /**
   * 71848 Состояния кода в списке
   * У кода бывают только состояния Active, Expired, удалён (в списке его нет) и Active с исчерпанным лимитом; переключателей
   * active/disabled из кейса в приложении нет — inactive и disabled соответствуют удалённому коду.
   * [step 1] Код с прошедшей датой окончания — Expired (постоянный код, bootstrap)
   * [step 2] Удалённый (неактивный) код из списка пропадает; отказ регистрации по нему — 71082
   * [step 3] Код с исчерпанным лимитом остаётся Active и показывает «1 / 1» (постоянный код, bootstrap); отказ регистрации — 71083
   */
  test('join code states are shown in the list', async ({ page }) => {
    await allure.allureId('71848');
    const easyJoinPage = new EasyJoinPage(page);
    await easyJoinPage.goto();

    // [step 1]
    const expiredCode = await easyJoinPage.findCode(STAND.teams.joinCodes, 'Expired');
    expect(expiredCode, 'The permanent expired code should exist (created by tests/setup)').not.toBeNull();
    await expect(easyJoinPage.getRow(expiredCode as string)).toContainText('Expired');

    // [step 3]
    const usedCode = await easyJoinPage.findCode(STAND.teams.joinCodes, /\b1 \/ 1(?!\d)/);
    expect(usedCode, 'The permanent fully used code should exist (created by tests/setup)').not.toBeNull();
    await expect(easyJoinPage.getRow(usedCode as string), 'A fully used code stays Active').toContainText('Active');

    // [step 2] Удалённый код из списка пропадает — после положительных проверок списка выше
    const deletedCode = await easyJoinPage.createJoinCode({ team: STAND.teams.joinCodes, maxUses: 9 });
    let deleted = false;
    try {
      await easyJoinPage.deleteJoinCode(deletedCode);
      deleted = true;
      await expect(easyJoinPage.getRow(deletedCode), 'A deleted (inactive) code should not be listed').toBeHidden();
    } finally {
      if (!deleted) await easyJoinPage.removeJoinCode(deletedCode);
    }
  });
});
