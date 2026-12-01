import * as allure from 'allure-js-commons';
import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures';
import { OrganizationPage } from '../../pages/organization-page';
import { SignInPage } from '../../pages/sign-in-page';
import { SkillPage } from '../../pages/skill-page';
import { DrillPage } from '../../pages/drill-page';
import { ScorecardTemplatePage } from '../../pages/scorecard-template-page';
import { AthletePage } from '../../pages/athlete-page';
import { CoachPage } from '../../pages/coach-page';
import { ParentPage } from '../../pages/parent-page';
import { TeamPage } from '../../pages/team-page';
import { EvaluationPage } from '../../pages/evaluation-page';
import { PlanPage } from '../../pages/plan-page';
import { HomePage } from '../../pages/home-page';
import { CREDENTIALS, ORGANIZATIONS, TIMEOUTS } from '../../config';

/**
 * Права сисадмина в текущей организации (шаги 2–12 кейсов 71889 и 74719): кнопки создания в разделах,
 * Evaluation Reports в меню и вкладки Plans. Сами CRUD-операции не выполняются.
 */
async function expectCreateActionsInAllSections(page: Page): Promise<void> {
  const homePage = new HomePage(page);
  const skillPage = new SkillPage(page);
  const drillPage = new DrillPage(page);
  const scorecardPage = new ScorecardTemplatePage(page);
  const athletePage = new AthletePage(page);
  const coachPage = new CoachPage(page);
  const parentPage = new ParentPage(page);
  const teamPage = new TeamPage(page);
  const evaluationPage = new EvaluationPage(page);
  const planPage = new PlanPage(page);

  // [step 2] Skill - CRUD (Create button visible)
  await homePage.goToSkills();
  await expect(skillPage.heading, 'Skills heading should be visible').toBeVisible({ timeout: TIMEOUTS.long });
  await expect(skillPage.createSkillButton, 'Create Skill button should be visible for sysadmin').toBeVisible();

  // [step 3] Drill - CRUD (Create button visible)
  await homePage.goToDrills();
  await expect(drillPage.heading, 'Drills heading should be visible').toBeVisible({ timeout: TIMEOUTS.long });
  await expect(drillPage.newDrillButton, 'Create drill button should be visible for sysadmin').toBeVisible();

  // [step 4] Scorecard Templates - CRUD (Create button visible)
  await scorecardPage.goto();
  await expect(scorecardPage.newScorecardButton, 'New template button should be visible for sysadmin').toBeVisible();

  // [step 5] Athlete - CRUD (Create button visible)
  await athletePage.goto();
  await expect(athletePage.heading, 'Athletes heading should be visible').toBeVisible({ timeout: TIMEOUTS.long });
  await expect(athletePage.newAthleteButton, 'New Athlete button should be visible for sysadmin').toBeVisible();

  // [step 6] Parents - CRUD (Create button visible)
  await parentPage.goto();
  await expect(parentPage.heading, 'Parents heading should be visible').toBeVisible({ timeout: TIMEOUTS.long });
  await expect(parentPage.newParentButton, 'New Parent button should be visible for sysadmin').toBeVisible();

  // [step 7] Coach - CRUD (Create button visible)
  await coachPage.goto();
  await expect(coachPage.heading, 'Coaches heading should be visible').toBeVisible({ timeout: TIMEOUTS.long });
  await expect(coachPage.newCoachButton, 'New Coach button should be visible for sysadmin').toBeVisible();

  // [step 8] Team - CRUD (Create button visible)
  await teamPage.goto();
  await expect(teamPage.heading, 'Teams heading should be visible').toBeVisible({ timeout: TIMEOUTS.long });
  await expect(teamPage.newTeamButton, 'New Team button should be visible for sysadmin').toBeVisible();

  // [step 9] Easy join - CRUD (page loads)
  await homePage.goToEasyJoin();
  await expect(homePage.pageHeading, 'Easy Join page should load').toBeVisible({ timeout: TIMEOUTS.long });

  // [step 10] Evaluation - CRUD (Create button visible)
  await evaluationPage.goto();
  await expect(evaluationPage.newEvaluationButton, 'Create evaluation button should be visible for sysadmin').toBeVisible();

  // [step 11] Evaluation report - see all organization reports (sidebar visible)
  await expect(homePage.navEvaluationReports, 'Evaluation Reports sidebar link should be visible for sysadmin').toBeVisible();

  // [step 12] Plan - see all organization plans
  await planPage.goto();
  await expect(planPage.myPlansTab, 'My Plans tab should be visible').toBeVisible();
  await expect(planPage.newPlanButton, 'Create Plan button should be visible for sysadmin').toBeVisible();

  await planPage.goToInvited();
  await expect(planPage.invitedTab, 'Invited tab should be visible').toBeVisible();

  await planPage.goToPrebuilt();
  await expect(planPage.prebuiltTab, 'Prebuilt tab should be visible').toBeVisible();

  // Org Plans tab — VISIBLE for sysadmin (full access)
  await expect(planPage.orgPlansTab, 'Org Plans tab should be visible for sysadmin').toBeVisible();
}

/**
 * @TC-71889 Permission (Sys admin)
 *
 * CSV Steps:
 * [step 1] Organization profile - может просматривать, редактировать ВСЕ организации
 * [step 2] Skill - CRUD
 * [step 3] Drill - CRUD
 * [step 4] Scorecard Templates - CRUD
 * [step 5] Athlete - CRUD
 * [step 6] Parents - CRUD
 * [step 7] Coach - CRUD
 * [step 8] Team - CRUD
 * [step 9] Easy join - CRUD
 * [step 10] Evaluation - CRUD
 * [step 11] Evaluation report - see all organization report
 * [step 12] Plan - see all organization plan
 */
test.describe('SysAdmin Permission Tests', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('sysadmin');
  });

  // Название — по реальным проверкам: видимость кнопок создания (не сами CRUD-операции) и чужие организации
  test('should see create actions in all sections and organizations of other owners', async ({ page }) => {
    await allure.allureId('71889');
    const orgPage = new OrganizationPage(page);

    // [step 1] Organization profile - может просматривать, редактировать ВСЕ организации
    await orgPage.gotoOrganizationsList();
    await orgPage.waitForDataGridLoaded();
    // Все организации: находятся две разные — owner (Ankor Autotests) и Ankor Autotests Edit; owner видит только свою
    for (const adminEmail of [CREDENTIALS.owner.email, ORGANIZATIONS.sysadminEdit.adminEmail]) {
      await orgPage.search(adminEmail);
      await expect(orgPage.getOrgRowByEmail(adminEmail), `Organization of ${adminEmail} should be listed`).toBeVisible({ timeout: TIMEOUTS.long });
    }

    // [step 2–12] права в текущей (собственной) организации сисадмина
    await expectCreateActionsInAllSections(page);
  });

  // 74719: Permission TO OTHER ORG — права сисадмина в чужой организации и изоляция данных между организациями.
  // Неудаляемого не создаёт: команда (Teams удаляются) создаётся и удаляется в самом тесте
  test('should have the same permissions in another organization and keep created data in it only', async ({ page, browser, baseURL }) => {
    await allure.allureId('74719');
    test.setTimeout(TIMEOUTS.long * 8);
    const orgPage = new OrganizationPage(page);
    const teamPage = new TeamPage(page);
    const otherOrg = ORGANIZATIONS.sysadminEdit;
    const createdName = `Sysadmin Org Team ${Date.now()}`;
    const renamedName = `Sysadmin Org Renamed ${Date.now()}`;
    // Общая часть обоих имён: finally удаляет команду под любым из них, если тест упал на любом шаге после начала создания
    const teamNameBase = 'Sysadmin Org';
    let teamMayExist = false;

    // [pre] Выбрать организацию → Open → зайти в организацию: в сайдбаре её название
    const orgName = await orgPage.openOrganization(CREDENTIALS.owner.email);
    await expect(orgPage.currentOrganization, 'Sidebar should show the opened organization').toHaveText(orgName);

    // [step 1] Organization profile - отредактировать: у строки открытой организации в меню есть Edit
    // (само редактирование — 71957)
    await orgPage.openManageOrganizationsFromSidebar();
    await orgPage.search(CREDENTIALS.owner.email);
    const orgRow = orgPage.getOrgRowByEmail(CREDENTIALS.owner.email);
    await expect(orgRow).toBeVisible({ timeout: TIMEOUTS.long });
    await orgPage.openRowMenu(orgRow);
    await expect(orgPage.rowEditMenuItem, 'Organization should be editable by sysadmin').toBeVisible();
    await orgPage.closeRowMenu();

    // [step 2–12] права в открытой организации
    await expectCreateActionsInAllSections(page);

    try {
      // [step 13] Данные создаются в выбранную организацию
      await teamPage.goto();
      teamMayExist = true;
      await teamPage.createTeam({ name: createdName, active: true });
      await teamPage.search(createdName);
      await expect(teamPage.getTeamRow(createdName), 'Team should be created in the opened organization').toBeVisible({ timeout: TIMEOUTS.long });

      // [step 13.1] Данные не дублируются в другие организации
      await orgPage.openManageOrganizationsFromSidebar();
      const otherName = await orgPage.openOrganizationInList(otherOrg.adminEmail);
      await expect(orgPage.currentOrganization, 'Sidebar should show the other organization').toHaveText(otherName);
      // goto ждёт заголовок Teams и загрузку списка — положительная проверка перед «команды нет»
      await teamPage.goto();
      await teamPage.search(createdName);
      await expect(teamPage.getTeamRow(createdName), 'Team should not be duplicated into another organization').toBeHidden();

      // [step 14] Зайти owner'ом выбранной организации — в отдельном контексте браузера (сессия сисадмина не трогается)
      const ownerContext = await browser.newContext({ baseURL });
      try {
        const ownerTab = await ownerContext.newPage();
        const signInPage = new SignInPage(ownerTab);
        const ownerTeams = new TeamPage(ownerTab);
        await signInPage.goto();
        await signInPage.login(CREDENTIALS.owner.email, CREDENTIALS.owner.password);
        await expect(ownerTeams.navHome, 'Owner should be logged in').toBeVisible({ timeout: TIMEOUTS.long });

        // [step 14.1] Новые данные, созданные сисадмином, отображаются в организации
        await ownerTeams.goto();
        await ownerTeams.search(createdName);
        await expect(ownerTeams.getTeamRow(createdName), 'Team created by sysadmin should be visible to the owner').toBeVisible({ timeout: TIMEOUTS.long });

        // [step 14.2] Данные можно отредактировать
        await ownerTeams.editTeamName(createdName, renamedName);
        await ownerTeams.search(renamedName);
        await expect(ownerTeams.getTeamRow(renamedName), 'Owner should be able to rename the team').toBeVisible({ timeout: TIMEOUTS.long });

        // [step 14.3] … и удалить
        await ownerTeams.deleteTeam(renamedName);
        teamMayExist = false;
        await expect(ownerTeams.heading, 'Teams list should be shown after deleting').toBeVisible();
        await ownerTeams.search(renamedName);
        await expect(ownerTeams.getTeamRow(renamedName), 'Owner should be able to delete the team').toBeHidden();
      } finally {
        await ownerContext.close();
      }
    } finally {
      // Уборка, если тест упал до удаления: сисадмин открывает организацию owner и удаляет команду (под созданным или новым именем)
      if (teamMayExist) {
        await orgPage.openOrganization(CREDENTIALS.owner.email);
        await teamPage.goto();
        await teamPage.search(teamNameBase);
        await expect(teamPage.getTeamRow(teamNameBase), 'Cleanup: the team created by the test should exist (did the test fail before creating it?)').toBeVisible({ timeout: TIMEOUTS.long });
        await teamPage.deleteTeam(teamNameBase);
      }
    }
  });
});
