import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { TeamPage } from '../../pages/team-page';
import { EasyJoinPage } from '../../pages/easy-join-page';
import { STAND, TIMEOUTS } from '../../config';

/**
 * 08 — Teams (пункт меню Teams).
 * Owner tests run sequentially within the role.
 */
test.describe('Owner Team Tests', () => {
  test.describe.configure({ mode: 'serial' });

  // 71851: Create team
  test('should create new team', async ({ loginAs, page }) => {
    await allure.allureId('71851');
    const teamPage = new TeamPage(page);

    await loginAs('owner');

    await teamPage.goto();

    // Создаём команду
    const teamName = `Test Team ${Date.now()}`;
    let teamMayExist = false;
    try {
      teamMayExist = true;
      await teamPage.createTeam({
        name: teamName,
        active: true,
      });

      // Проверяем, что команда создалась и отображается в таблице
      await teamPage.search(teamName);
      await expect(teamPage.getTeamRow(teamName)).toBeVisible();
    } finally {
      // Команды удаляются в интерфейсе (AGENTS §9): тест убирает за собой, иначе каждый прогон копит «Test Team»
      if (teamMayExist) {
        await teamPage.goto();
        await teamPage.search(teamName);
        await expect(teamPage.getTeamRow(teamName), 'Cleanup: the created team should exist').toBeVisible({ timeout: TIMEOUTS.long });
        await teamPage.deleteTeam(teamName);
      }
    }
  });

  /**
   * 71852 Create team non lacrose: поле Sport (необязательное) выбрать другой спорт → лейбл спорта у команды.
   * РАСХОЖДЕНИЕ(71852): в форме New Team организации Lacrosse поля Sport нет (проверено 2026-12-28 под owner и sysadmin), выбрать другой спорт
   * нельзя; проверяем фактическое — поля нет, команда создаётся и в таблице без лейбла спорта.
   */
  test('new team form has no sport field', async ({ loginAs, page }) => {
    await allure.allureId('71852');
    const teamPage = new TeamPage(page);
    await loginAs('owner');
    await teamPage.goto();
    const teamName = `Test Team ${Date.now()}`;
    let teamMayExist = false;
    try {
      // [step 1-2] Teams → New team: имя и Active есть, а поля Sport нет
      await teamPage.clickNewTeam();
      await expect(teamPage.nameInput, 'The team name field should be shown').toBeVisible();
      await expect(teamPage.activeToggle, 'The Active toggle should be shown').toBeVisible();
      await expect(teamPage.sportSelect, 'The form has no Sport field').toBeHidden();

      // [step 3] создать с именем и Active → команда в таблице, без лейбла спорта
      await teamPage.fillTeamForm({ name: teamName, active: true });
      teamMayExist = true;
      await teamPage.createButton.click();
      await expect(teamPage.newTeamHeading).toBeHidden({ timeout: TIMEOUTS.long });
      await teamPage.waitForLoading();
      await teamPage.search(teamName);
      await expect(teamPage.getTeamRow(teamName), 'The team should be listed').toBeVisible({ timeout: TIMEOUTS.long });
      await expect(teamPage.getTeamRow(teamName), 'No sport label should be shown').not.toContainText(/soccer/i);
    } finally {
      if (teamMayExist) {
        await teamPage.goto();
        await teamPage.search(teamName);
        await expect(teamPage.getTeamRow(teamName), 'Cleanup: the created team should exist').toBeVisible({ timeout: TIMEOUTS.long });
        await teamPage.deleteTeam(teamName);
      }
    }
  });

  /** 71854 Create inactive: выключить Active → команда создана, в таблице статус Inactive */
  test('should create an inactive team', async ({ loginAs, page }) => {
    await allure.allureId('71854');
    const teamPage = new TeamPage(page);
    await loginAs('owner');
    await teamPage.goto();
    const teamName = `Test Team ${Date.now()}`;
    let teamMayExist = false;
    try {
      teamMayExist = true;
      await teamPage.createTeam({ name: teamName, active: false });
      await teamPage.search(teamName);
      await expect(teamPage.getTeamRow(teamName), 'The team should be listed').toBeVisible({ timeout: TIMEOUTS.long });
      await expect(teamPage.getTeamRow(teamName), 'The team should be marked Inactive').toContainText('Inactive');
    } finally {
      if (teamMayExist) {
        await teamPage.goto();
        await teamPage.search(teamName);
        await expect(teamPage.getTeamRow(teamName), 'Cleanup: the created team should exist').toBeVisible({ timeout: TIMEOUTS.long });
        await teamPage.deleteTeam(teamName);
      }
    }
  });

  /**
   * 71855 Delete team: удалить команду без участников → её нет в списке Teams и в выборе команды при создании Easy Join кода.
   * TODO(71855): в кейсе «нет Teams» — понимаем как «удалённой команды нет в выборе»: в организации остаются другие команды.
   */
  test('deleted team disappears from Teams and from the Easy Join team choice', async ({ loginAs, page }) => {
    await allure.allureId('71855');
    const teamPage = new TeamPage(page);
    const easyJoinPage = new EasyJoinPage(page);
    await loginAs('owner');
    await teamPage.goto();
    const teamName = `Test Team ${Date.now()}`;
    let deleted = false;
    try {
      await teamPage.createTeam({ name: teamName, active: true });
      await teamPage.search(teamName);
      await expect(teamPage.getTeamRow(teamName), 'The team should be listed before deleting').toBeVisible({ timeout: TIMEOUTS.long });

      // Easy Join до удаления: команда есть в выборе (иначе «нет в выборе» после удаления ничего не доказывает)
      await easyJoinPage.goto();
      await easyJoinPage.openNewJoinCodeForm();
      await easyJoinPage.openTeamOptions();
      await expect(easyJoinPage.getTeamOption(teamName), 'The team should be offered before deleting').toBeVisible();

      // [step 1-2] Teams → удалить команду
      await teamPage.goto();
      await teamPage.search(teamName);
      await teamPage.deleteTeam(teamName);
      deleted = true;
      await expect(teamPage.getTeamRow(teamName), 'The deleted team should not be listed').toBeHidden();

      // [step 3] Easy Join → создание кода: удалённой команды нет в выборе, остальные команды есть
      await easyJoinPage.goto();
      await easyJoinPage.openNewJoinCodeForm();
      await easyJoinPage.openTeamOptions();
      await expect(easyJoinPage.getTeamOption(STAND.teams.main), 'Other teams should still be offered').toBeVisible();
      await expect(easyJoinPage.getTeamOption(teamName), 'The deleted team should not be offered').toBeHidden();
    } finally {
      if (!deleted) {
        await teamPage.goto();
        await teamPage.search(teamName);
        if (await teamPage.getTeamRow(teamName).isVisible()) await teamPage.deleteTeam(teamName);
      }
    }
  });
});
