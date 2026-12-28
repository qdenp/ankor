import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { HomePage } from '../../pages/home-page';

/**
 * @TC-71821 Home page (Athlete)
 *
 * CSV Steps:
 * [step 1] Перейти на home page
 *   [step 1.1] No Workout for Today во вкладке workout
 *   [step 1.2] Также есть элементы:
 *     - Submitted Evaluations: Total number of submitted evaluation reports
 *     - Assigned Plans: Total number of plans athlete invited to
 *     - Assigned Drills: Total number of unique drills mapped to Primary Development Focus skills
 *     - Last Evaluation: Date of most recent submitted evaluation
 */
test.describe('Athlete Home Page Tests', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('athlete');
  });

  test('should display Athlete Summary dashboard on Home page', async ({ page }) => {
    await allure.allureId('71821');
    const homePage = new HomePage(page);

    await homePage.goto();

    // [step 1] Welcome back, Athlete
    await expect(homePage.welcomeHeading, 'Athlete welcome heading should be visible').toBeVisible();

    // [step 1.1] Today's Workout block — No Workout for Today or drills list
    await expect(homePage.todayWorkoutHeading, "Today's Workout heading should be visible").toBeVisible();

    // [step 1.2] Session Summary block — все карточки видны
    await expect(homePage.sessionSummaryHeading, 'Session Summary heading should be visible').toBeVisible();
    await expect(homePage.totalEvaluationsMetric, 'Total Evaluations metric should be visible').toBeVisible();
    await expect(homePage.sharedPlansMetric, 'Shared Plans metric should be visible').toBeVisible();
    await expect(homePage.assignedDrillsMetric, 'Assigned Drills metric should be visible').toBeVisible();
    await expect(homePage.lastEvaluationMetric, 'Last Evaluation metric should be visible').toBeVisible();
  });

  // 74351: Athlete с одной активной организацией — контрол показывает только название, без списка
  // TODO(74351): шаги 3–4 кейса (добавить атлета во вторую организацию и увидеть дропдаун со второй организацией) не
  // автоматизированы: нужен импорт атлета в другую организацию — необратимое действие на стенде
  test('athlete with a single organization sees only the organization name without a switcher', async ({ page }) => {
    await allure.allureId('74351');
    const homePage = new HomePage(page);

    // [step 1] Открыть любой экран Athlete (Home)
    await homePage.goto();
    await expect(homePage.navHome, 'Sidebar should be loaded').toBeVisible();

    // [step 2] exp контрол показывает название текущей организации (без привязки к имени: его временно меняет owner/04)
    const control = homePage.organizationControl;
    await expect(control, 'Organization control should show the current organization').toHaveText(/\S/);

    // [step 2.1] exp клик по контролу не открывает список, переключение недоступно: контрол — не интерактивный элемент.
    // Проверка слабая и косвенная: прямое «список не открылся» после клика нечем подтвердить (у проверки отсутствия нет
    // сигнала завершения), а разметка контрола с несколькими организациями неизвестна — ловится только появление
    // role=button / aria-haspopup / aria-expanded. Усилить, когда будет атлет в двух организациях (TODO выше)
    await expect(control, 'Single-organization control should not be a button').not.toHaveAttribute('role', 'button');
    await expect(control, 'Single-organization control should not open a popup').not.toHaveAttribute('aria-haspopup');
    await expect(control, 'Single-organization control should not be expandable').not.toHaveAttribute('aria-expanded');
    await control.click();
    await expect(control, 'Click should change nothing: the organization is still shown').toHaveText(/\S/);
    await expect(page, 'Click should not navigate away from Home').toHaveURL(/\/$/);
  });
});

/**
 * 72668 идёт под Athlete организации пользователей: его никто не оценивает, поэтому submitted evaluation у него нет
 * (атлет основной организации, которого оценивают тесты, не подходит). Чтение, ничего не создаёт.
 */
test.describe('Athlete Home Without Evaluations', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersAthlete');
  });

  // 72668: No workout shows empty state
  test('athlete without submitted evaluations sees No Workout for Today', async ({ page }) => {
    await allure.allureId('72668');
    const homePage = new HomePage(page);

    // [step 1] Перейти на home page
    await homePage.goto();
    await expect(homePage.sessionSummaryHeading, 'Home should be loaded').toBeVisible();

    // [step 1.1] exp показано «No Workout for Today»
    await expect(homePage.noWorkoutMessage).toBeVisible();
  });
});
