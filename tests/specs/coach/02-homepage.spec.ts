import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { HomePage } from '../../pages/home-page';
import { TIMEOUTS } from '../../config';

/**
 * @TC-71818 Home page (Coach Summary)
 *
 * CSV Steps:
 * [step 1] Перейти на Home
 *   [step 1.1] exp отображается Coach Summary
 *   [step 1.2] exp Athletes: количество атлетов
 *   [step 1.3] exp Submitted Evaluations
 *   [step 1.4] exp Shared Plans
 *   [step 1.5] exp Assigned Drills
 */
test.describe('Coach Home Page Tests', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('coach');
  });

  test('should display Coach Summary dashboard on Home page', async ({ page }) => {
    await allure.allureId('71818');
    const homePage = new HomePage(page);

    await homePage.goto();

    // [step 1] Coach Home page loaded
    await expect(homePage.coachWelcomeHeading, 'Coach welcome heading should be visible').toBeVisible();

    // [step 1.2-1.5] Team Snapshot metrics
    await expect(homePage.teamSnapshotHeading, 'Team Snapshot heading should be visible').toBeVisible();
    await expect(homePage.teamsMetric, 'Teams metric should be visible').toBeVisible();
    await expect(homePage.athletesMetric, 'Athletes metric should be visible').toBeVisible();
    await expect(homePage.evaluationsMetric, 'Evaluations metric should be visible').toBeVisible();
    await expect(homePage.practicePlansMetric, 'Practice plans metric should be visible').toBeVisible();
  });

  // 74353: Роль Coach не видит контрол переключения организации
  test('coach does not see the organization switch control', async ({ page }) => {
    await allure.allureId('74353');
    const homePage = new HomePage(page);

    // [step 1] Открыть любой экран приложения (Home)
    await homePage.goto();

    // [step 2] exp в сайдбаре нет контрола организации (как у Athlete); сначала — что Home загружен целиком
    // (организация подгружается отдельно от меню: одного navHome мало, «нет контрола» могло бы пройти до его появления)
    await expect(homePage.navHome, 'Sidebar should be loaded').toBeVisible();
    await expect(homePage.welcomeHeading, 'Home should be loaded').toBeVisible({ timeout: TIMEOUTS.long });
    await expect(homePage.organizationControl, 'Coach should not have the organization control').toBeHidden();
  });
});

/** Чтение: Home тренера ничего не создаёт и не меняет, идёт на любом воркере отдельно от serial-группы. */
test.describe('Coach Home Quick Actions', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('coach');
  });

  // 72674: [NEW] Coach Home: quick actions set without Add Drill
  test('coach quick actions are New evaluation, Create Practice plan and Create team without Add Drill', async ({ page }) => {
    await allure.allureId('72674');
    const homePage = new HomePage(page);

    // [step 1] Перейти на Home
    await homePage.goto();
    await expect(homePage.quickActionsHeading, 'Quick Actions block should be loaded').toBeVisible({ timeout: TIMEOUTS.long });

    // [step 1.1] exp доступны quick actions: New Evaluation, Create Practice Plan, Create Team
    await expect(homePage.getQuickAction('New evaluation')).toBeVisible();
    await expect(homePage.getQuickAction('Create Practice plan')).toBeVisible();
    await expect(homePage.getQuickAction('Create team')).toBeVisible();

    // [step 1.2] exp кнопки Add Drill среди quick actions нет (Coach view-only на drills)
    await expect(homePage.getQuickAction('Add drill')).toBeHidden();
  });
});
