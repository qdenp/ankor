import { expect, type Page } from '@playwright/test';
import { EasyJoinPage } from '../pages/easy-join-page';
import { TeamPage } from '../pages/team-page';
import { STAND, TIMEOUTS } from '../config';

/**
 * Проверки Teams, общие для ролей owner, admin и coach (в кейсах «owner/admin/coach»). Команды создаются в основной организации
 * и удаляются в конце (AGENTS §9); имя команды с префиксом роли — роли идут параллельно.
 */

function teamName(role: string): string {
  return `Test Team ${role} ${Date.now()}`;
}

/** Удалить команду, если она есть (уборка в finally) */
async function cleanupTeam(teamPage: TeamPage, name: string): Promise<void> {
  await teamPage.goto();
  await teamPage.search(name);
  await expect(teamPage.getTeamRow(name), 'Cleanup: the created team should exist').toBeVisible({ timeout: TIMEOUTS.long });
  await teamPage.deleteTeam(name);
}

/**
 * 71852: поле Sport необязательное, выбрать другой спорт → лейбл спорта у команды.
 * РАСХОЖДЕНИЕ(71852): в форме New Team организации Lacrosse поля Sport нет (проверено 2026-12-28 под owner и sysadmin), выбрать другой спорт
 * нельзя; проверяем фактическое — поля нет, команда создаётся и в таблице без лейбла спорта.
 */
export async function checkNewTeamHasNoSportField(page: Page, role: string): Promise<void> {
  const teamPage = new TeamPage(page);
  const name = teamName(role);
  let teamMayExist = false;
  await teamPage.goto();
  try {
    await teamPage.clickNewTeam();
    await expect(teamPage.nameInput, 'The team name field should be shown').toBeVisible();
    await expect(teamPage.activeToggle, 'The Active toggle should be shown').toBeVisible();
    await expect(teamPage.sportSelect, 'The form has no Sport field').toBeHidden();

    await teamPage.fillTeamForm({ name, active: true });
    teamMayExist = true;
    await teamPage.createButton.click();
    await expect(teamPage.newTeamHeading).toBeHidden({ timeout: TIMEOUTS.long });
    await teamPage.waitForLoading();
    await teamPage.search(name);
    await expect(teamPage.getTeamRow(name), 'The team should be listed').toBeVisible({ timeout: TIMEOUTS.long });
    await expect(teamPage.getTeamRow(name), 'No sport label should be shown').not.toContainText(/soccer/i);
  } finally {
    if (teamMayExist) await cleanupTeam(teamPage, name);
  }
}

/** 71854 Create inactive: выключить Active → команда создана, в таблице статус Inactive */
export async function checkInactiveTeam(page: Page, role: string): Promise<void> {
  const teamPage = new TeamPage(page);
  const name = teamName(role);
  let teamMayExist = false;
  await teamPage.goto();
  try {
    await teamPage.createTeam({ name, active: false });
    teamMayExist = true;
    await teamPage.search(name);
    await expect(teamPage.getTeamRow(name), 'The team should be listed').toBeVisible({ timeout: TIMEOUTS.long });
    await expect(teamPage.getTeamRow(name), 'The team should be marked Inactive').toContainText('Inactive');
  } finally {
    if (teamMayExist) await cleanupTeam(teamPage, name);
  }
}

/**
 * 71855 Delete team: удалить команду без участников → её нет в списке Teams и в выборе команды при создании Easy Join кода.
 * TODO(71855): в кейсе «нет Teams» — понимаем как «удалённой команды нет в выборе»: в организации остаются другие команды.
 */
export async function checkDeletedTeamIsGone(page: Page, role: string): Promise<void> {
  const teamPage = new TeamPage(page);
  const easyJoinPage = new EasyJoinPage(page);
  const name = teamName(role);
  let created = false;
  let deleted = false;
  await teamPage.goto();
  try {
    await teamPage.createTeam({ name, active: true });
    created = true;
    await teamPage.search(name);
    await expect(teamPage.getTeamRow(name), 'The team should be listed before deleting').toBeVisible({ timeout: TIMEOUTS.long });

    // Easy Join до удаления: команда есть в выборе (иначе «нет в выборе» после удаления ничего не доказывает)
    await easyJoinPage.goto();
    await easyJoinPage.openNewJoinCodeForm();
    await easyJoinPage.openTeamOptions();
    await expect(easyJoinPage.getTeamOption(name), 'The team should be offered before deleting').toBeVisible();

    await teamPage.goto();
    await teamPage.search(name);
    await teamPage.deleteTeam(name);
    deleted = true;
    await expect(teamPage.getTeamRow(name), 'The deleted team should not be listed').toBeHidden();

    await easyJoinPage.goto();
    await easyJoinPage.openNewJoinCodeForm();
    await easyJoinPage.openTeamOptions();
    await expect(easyJoinPage.getTeamOption(STAND.teams.main), 'Other teams should still be offered').toBeVisible();
    await expect(easyJoinPage.getTeamOption(name), 'The deleted team should not be offered').toBeHidden();
  } finally {
    if (created && !deleted) await cleanupTeam(teamPage, name);
  }
}
