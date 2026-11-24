import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { HomePage } from '../../pages/home-page';

/**
 * @TC-71822 Home page (Parent)
 *
 * CSV Steps:
 * [step 1] Перейти на home page
 *   [step 1.1] exp отображается Parent Summary
 *   [step 1.2] exp Athletes: количество атлетов
 *   [step 1.3] exp Submitted Evaluations
 *   [step 1.4] exp Shared Plans
 *   [step 1.5] exp Assigned Drills
 */
test.describe('Parent Home Page Tests', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('parent');
  });

  test('should display Parent Summary dashboard on Home page', async ({ page }) => {
    await allure.allureId('71822');
    const homePage = new HomePage(page);

    await homePage.goto();

    // [step 1] Welcome back, Parent
    await expect(homePage.welcomeHeading, 'Parent welcome heading should be visible').toBeVisible();

    // [step 1.1] Today's Workout block — No Workout for Today or drills list
    await expect(homePage.todayWorkoutHeading, "Today's Workout heading should be visible").toBeVisible();

    // [step 1.2] Session Summary block — все карточки видны
    await expect(homePage.sessionSummaryHeading, 'Session Summary heading should be visible').toBeVisible();
    await expect(homePage.totalEvaluationsMetric, 'Total Evaluations metric should be visible').toBeVisible();
    await expect(homePage.sharedPlansMetric, 'Shared Plans metric should be visible').toBeVisible();
    await expect(homePage.assignedDrillsMetric, 'Assigned Drills metric should be visible').toBeVisible();
    await expect(homePage.lastEvaluationMetric, 'Last Evaluation metric should be visible').toBeVisible();
  });

  // 74354: Parent с одной активной организацией — контрол показывает только название, без списка
  // (кейс переписан с «Parent не видит контрол» после задачи по переключению организаций для родителей, UC-42)
  // TODO(74354): сценарий с несколькими организациями (дропдаун) не автоматизирован: нужен родитель в двух организациях
  test('parent with a single organization sees only the organization name without a switcher', async ({ page }) => {
    await allure.allureId('74354');
    const homePage = new HomePage(page);

    // [step 1] Открыть любой экран приложения (Home)
    await homePage.goto();
    await expect(homePage.navHome, 'Sidebar should be loaded').toBeVisible();

    // [step 2] exp контрол показывает название текущей организации, переключения нет
    const control = homePage.organizationControl;
    await expect(control, 'Organization control should show the current organization').toHaveText(/\S/);
    // Проверка слабая и косвенная, как для athlete (74351): у родителя с одной организацией это обычный текст, а разметка
    // контрола с несколькими организациями неизвестна — ловится только появление role=button / aria-haspopup / aria-expanded
    await expect(control, 'Single-organization control should not be a button').not.toHaveAttribute('role', 'button');
    await expect(control, 'Single-organization control should not open a popup').not.toHaveAttribute('aria-haspopup');
    await expect(control, 'Single-organization control should not be expandable').not.toHaveAttribute('aria-expanded');
    await control.click();
    await expect(control, 'Click should change nothing: the organization is still shown').toHaveText(/\S/);
    await expect(page, 'Click should not navigate away from Home').toHaveURL(/\/$/);
  });
});
