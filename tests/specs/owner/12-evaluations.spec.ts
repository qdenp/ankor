import * as allure from 'allure-js-commons';
import type { Page } from '@playwright/test';
import { test, expect } from '../../fixtures';
import { EvaluationPage } from '../../pages/evaluation-page';
import { SignInPage } from '../../pages/sign-in-page';
import { EVALUATED_ATHLETE, STAND, TIMEOUTS, WORKOUT_ATHLETE } from '../../config';
import { recallEntity, rememberEntity } from '../../helpers/test-data-store';

// Данные стенда (bootstrap): шаблон с одной категорией и четырьмя навыками, команда оцениваемого атлета
const TEMPLATE_NAME = STAND.evaluationTemplate.name;
const TEAM_NAME = STAND.teams.evaluated;
// Команда Workout Athlete (71563): своя команда и свой атлет, чтобы Submit этой группы не пересекался с группой выше
const WORKOUT_TEAM_NAME = STAND.teams.workout;
const CATEGORY = STAND.evaluationTemplate.category;
const [SKILL1, SKILL2, SKILL3, SKILL4] = STAND.evaluationTemplate.skills;

/** Создать черновик оценки (In Progress) с оценкой категории и вернуться в список. Черновики удаляет afterEach. */
async function createDraft(evaluationPage: EvaluationPage, skillName: string, rating: number): Promise<void> {
  await evaluationPage.goto();
  await evaluationPage.clickNewEvaluation();
  await evaluationPage.selectScorecardTemplate(TEMPLATE_NAME);
  await evaluationPage.selectTeam(TEAM_NAME);
  await evaluationPage.addSkill(skillName);
  await evaluationPage.rateCategory(rating);
  await evaluationPage.saveAsDraft();
}

/**
 * Новый отчёт атлета после Submit. У каждой группы тестов свой атлет и своя команда, поэтому «самый новый отчёт атлета»
 * не зависит от Submit соседней группы на другом воркере. Отчёты на странице новыми вперёд, список показывает только
 * последние 20: ищем отчёт самого атлета, а не самый новый в организации. У атлета уже есть отчёт (bootstrap).
 */
async function newestReportUrl(evaluationPage: EvaluationPage, page: Page, athleteName: string): Promise<string> {
  await evaluationPage.gotoReports();
  await evaluationPage.openReportOfAthlete(athleteName);
  return page.url();
}

async function openNewReportAfter(evaluationPage: EvaluationPage, page: Page, athleteName: string, previousUrl: string): Promise<void> {
  await expect(async () => {
    await evaluationPage.gotoReports();
    await evaluationPage.openReportOfAthlete(athleteName);
    await expect(page).not.toHaveURL(previousUrl);
  }).toPass({ timeout: TIMEOUTS.long });
}

test.describe('Owner Evaluation Tests', () => {
  test.describe.configure({ mode: 'serial' });

  // Время начала теста: cleanup удаляет только черновики, созданные после него
  let testStartedAt: Date;
  // Отчёт TC-71562 проверяет и TC-71528 — через хранилище, в том числе отчёт прошлого прогона (REVIEW-PLAN 3.12)

  test.beforeEach(async ({ loginAs }) => {
    testStartedAt = new Date();
    await loginAs('owner');
  });

  test.afterEach(async ({ page }) => {
    // Cleanup: удалить черновики (In Progress), созданные этим тестом.
    // Отправленные (Submit) оценки становятся отчётами — их в интерфейсе удалить нельзя.
    const evaluationPage = new EvaluationPage(page);
    await evaluationPage.deleteDraftsCreatedSince(testStartedAt, TEAM_NAME);
  });

  /**
   * TC-71460 Create evaluation (Save, NOT Submit)
   * [step 1-5] Create Evaluation → шаблон → команда → оценка категории
   * [step 6] Сохранить, не нажимая Submit → [step 6.1] сохраняется как редактируемый черновик
   * [step 7] Черновик не виден атлету/родителю — не проверяется (нужен вход под другой ролью)
   */
  test('should create and save evaluation as draft', async ({ page }) => {
    await allure.allureId('71460');
    const evaluationPage = new EvaluationPage(page);

    await createDraft(evaluationPage, SKILL1, 3);

    await expect(evaluationPage.tableRows.filter({ hasText: 'In Progress' }).first()).toBeVisible({ timeout: TIMEOUTS.long });
  });

  /**
   * TC-71561 Просмотр not submitted evaluation
   * [step 2] Список черновиков → [step 2.1] колонки Created, Team, Scorecard, Status
   *   (колонки Evaluation ID из TC в интерфейсе нет); [step 2.2] действия View, Edit, Delete
   */
  test('should list draft evaluations with columns and View, Edit, Delete actions', async ({ page }) => {
    await allure.allureId('71561');
    const evaluationPage = new EvaluationPage(page);

    await createDraft(evaluationPage, SKILL1, 3);

    // [step 2.1]
    const header = evaluationPage.tableRows.first();
    for (const column of ['Created', 'Team', 'Scorecard', 'Status']) {
      await expect(header, `Column ${column}`).toContainText(column, { ignoreCase: true });
    }
    const draft = evaluationPage.tableRows.filter({ hasText: 'In Progress' }).first();
    await expect(draft).toContainText(TEAM_NAME);
    await expect(draft).toContainText(TEMPLATE_NAME);

    // [step 2.2]
    await expect(draft.getByRole('button', { name: 'View' })).toBeVisible();
    await evaluationPage.openNewestDraftMenu();
    await expect(evaluationPage.editMenuItem).toBeVisible();
    await expect(evaluationPage.deleteMenuItem).toBeVisible();
    await evaluationPage.closeMenu();
  });

  /**
   * TC-71495 Ввод рейтинга выше 5 блокируется с предупреждением
   */
  test('should block rating above 5', async ({ page }) => {
    await allure.allureId('71495');
    const evaluationPage = new EvaluationPage(page);

    await evaluationPage.goto();
    await evaluationPage.clickNewEvaluation();
    await evaluationPage.selectScorecardTemplate(TEMPLATE_NAME);
    await evaluationPage.selectTeam(TEAM_NAME);
    await evaluationPage.addSkill(SKILL2);

    // Click on rating cell "—" → becomes number input
    const categoryCell = evaluationPage.getCategoryRatingCell(CATEGORY);
    await expect(categoryCell).toBeVisible();
    await categoryCell.click();

    // Wait for input to appear and enter 6
    const ratingInput = evaluationPage.getRatingInput();
    await expect(ratingInput, 'Expected rating input to appear').toBeVisible();
    await evaluationPage.typeRatingAndConfirm('6');

    // Шаг кейса: предупреждение (в приложении текст "Values should be whole numbers from 1 to 5.")
    await expect(evaluationPage.ratingRangeAlert, 'Expected the 1–5 range warning').toBeVisible();
    await expect(ratingInput, 'Expected rating input to be hidden after validation').toBeHidden();

    // Значение не принято: ячейка осталась пустой. Раньше было not.toContainText('6') по «первой ячейке с —»:
    // проходило до обновления ячейки, а локатор после ввода значения перескакивал на другую ячейку
    await expect(categoryCell, 'Rating 6 should not be accepted').toHaveText('—');
  });

  /**
   * TC-71494 Рейтинг категории ниже 3 раскрывает под-скиллы
   * Сохраняется черновиком (Submit не нужен — отчёт неудаляем); черновик удаляет afterEach.
   * TC-71493 (не больше 5 категорий ниже 3) — отдельная группа ниже (шаблон с шестью категориями).
   */
  test('should handle rating below 3 with sub-skills', async ({ page }) => {
    await allure.allureId('71494');
    const evaluationPage = new EvaluationPage(page);
    const skillName = SKILL3;

    await evaluationPage.goto();
    await evaluationPage.clickNewEvaluation();
    await evaluationPage.selectScorecardTemplate(TEMPLATE_NAME);
    await evaluationPage.selectTeam(TEAM_NAME);
    await evaluationPage.addSkill(skillName);

    // Оценка категории 2 (ниже 3)
    await evaluationPage.rateCategory(2);

    // [step 1.1]: раскрываются подскиллы
    await expect(evaluationPage.subskillsPopupTitle).toBeVisible({ timeout: TIMEOUTS.long });
    await evaluationPage.setSubskillRating(skillName, 2);
    await evaluationPage.saveSubskillRatings();

    // Отправка доступна — оценка ниже 3 с оценёнными подскиллами допустима
    await evaluationPage.waitForSubmitEnabled();

    await evaluationPage.saveAsDraft();
    await expect(evaluationPage.tableRows.filter({ hasText: 'In Progress' }).first()).toBeVisible({ timeout: TIMEOUTS.long });
  });

  /**
   * TC-71567 View evaluation (на черновике — по предусловию TC «не submitted»)
   * [step 2] View → открылся просмотр: Scorecard, Team; [step 2.2] есть Back и Edit
   * [step 4] Back → переход назад
   */
  test('should view a draft evaluation', async ({ page }) => {
    await allure.allureId('71567');
    const evaluationPage = new EvaluationPage(page);

    await createDraft(evaluationPage, SKILL2, 4);

    // [step 2]
    await evaluationPage.openNewestDraftView();
    await expect(evaluationPage.scorecardHeading).toBeVisible();
    await expect(evaluationPage.teamHeading).toBeVisible();
    await expect(evaluationPage.athletesEvaluatedHeading).toBeVisible();
    await expect(evaluationPage.editEvaluationButton).toBeVisible();
    await expect(evaluationPage.backLink).toBeVisible();
    await expect(evaluationPage.getCategoryRow(CATEGORY)).toContainText('4');

    // [step 4]
    await evaluationPage.backToList();
  });

  /**
   * TC-71600 Edit evaluation (на черновике — по предусловию TC «не submitted»)
   * [step 2] Edit → форма редактирования
   * [step 3-4] Изменить оценку и НЕ сохранять → [step 4.1] данные не сохранены
   * [step 5-6] Снова изменить и сохранить → [step 6.1] данные сохранены
   * В форме черновика кнопки Save as draft / Submit (отдельной Update нет) — сохраняем черновиком.
   */
  test('should not keep unsaved edits and keep saved edits of a draft evaluation', async ({ page }) => {
    await allure.allureId('71600');
    const evaluationPage = new EvaluationPage(page);
    const category = CATEGORY;

    await createDraft(evaluationPage, SKILL2, 4);

    // [step 2-4]
    await evaluationPage.openNewestDraftEdit();
    await evaluationPage.updateCategoryRating(5);
    await evaluationPage.backToList();

    // [step 4.1]
    await evaluationPage.openNewestDraftView();
    await expect(evaluationPage.getCategoryRow(category)).toContainText('4');
    await evaluationPage.backToList();

    // [step 5-6]
    await evaluationPage.openNewestDraftEdit();
    await evaluationPage.updateCategoryRating(5);
    await evaluationPage.saveAsDraft();

    // [step 6.1]
    await evaluationPage.openNewestDraftView();
    await expect(evaluationPage.getCategoryRow(category)).toContainText('5');
  });

  /**
   * TC-71562 После submit генерируется evaluation report
   * Один из двух тестов с Submit (второй — workout, TC-71563): отчёт в интерфейсе удалить нельзя,
   * 1 отчёт за прогон — это и есть проверка создания. Оценка категории 4 (выше 3) — её отчёт проверяет TC-71528.
   */
  test('should generate an evaluation report after submit', async ({ page }) => {
    await allure.allureId('71562');
    const evaluationPage = new EvaluationPage(page);
    const today = new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });

    const newestReportBefore = await newestReportUrl(evaluationPage, page, EVALUATED_ATHLETE.name);

    await evaluationPage.goto();
    await evaluationPage.clickNewEvaluation();
    await evaluationPage.selectScorecardTemplate(TEMPLATE_NAME);
    await evaluationPage.selectTeam(TEAM_NAME);
    await evaluationPage.addSkill(SKILL4);
    await evaluationPage.rateCategory(4);
    await evaluationPage.waitForSubmitEnabled();

    await evaluationPage.submit();

    await openNewReportAfter(evaluationPage, page, EVALUATED_ATHLETE.name, newestReportBefore);
    await expect(evaluationPage.reportContent).toContainText(TEMPLATE_NAME);
    await expect(evaluationPage.reportContent).toContainText(today);
    rememberEntity('owner', 'evaluation-report', { url: page.url() });
  });

  /**
   * TC-71528 Оценка категории подтягивает оценку на все сабскилы
   * (на отчёте из TC-71562: категория оценена на 4 и отправлена)
   * [step 3-4] Открыть отчёт → [step 4.1] у ВСЕХ подскиллов та же оценка, что у категории
   */
  test('should apply the category rating to all subskills in the report', async ({ page }) => {
    await allure.allureId('71528');
    const reportUrl = recallEntity<{ url: string }>('owner', 'evaluation-report', 'should generate an evaluation report after submit').url;
    const evaluationPage = new EvaluationPage(page);

    await evaluationPage.openReport(reportUrl);
    for (const subskill of STAND.evaluationTemplate.skills) {
      await expect(evaluationPage.reportContent, `${subskill} should have the category rating 4.0`).toContainText(new RegExp(`${subskill}\\s*4\\.0`));
    }
  });

});

/**
 * TC-71563 — отдельная группа без ретраев: в serial-группе ретрай перезапускает ВСЮ группу, включая Submit,
 * и каждый повтор оставлял бы ещё неудаляемые отчёты. Здесь не больше одного Submit за прогон.
 */
test.describe('Owner Evaluation Workout', () => {
  test.describe.configure({ retries: 0 });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('owner');
  });

  /**
   * TC-71563 После submit генерируется персонализированный workout
   * Отдельная оценка ниже 3 и второй Submit: +1 неудаляемый отчёт за прогон (выбрано пользователем).
   * Workout в приложении — блок отчёта "Recommended drills" (дриллы с Play / View), отдельной вкладки нет;
   * в отчёте с оценкой 4.0 (TC-71562) там "No recommended drills for the selected focus skills."
   * [step 1] Submit оценки с рейтингом ниже 3 → [step 3] в отчёте есть рекомендованные дриллы
   * [step 4] Зайти атлетом → в его отчёте тоже есть рекомендованные дриллы
   */
  test('should generate a personalized workout after submit with a rating below 3', async ({ page, browser, baseURL }) => {
    await allure.allureId('71563');
    // Submit, ожидание нового отчёта, отчёт и вход атлета не укладываются в 60 с по умолчанию
    test.setTimeout(TIMEOUTS.long * 8);
    const evaluationPage = new EvaluationPage(page);
    const skillName = SKILL3;
    // Данные атлета — до Submit: если их не получить, тест падает раньше, чем создаст неудаляемый отчёт
    const athlete = { email: WORKOUT_ATHLETE.email, password: WORKOUT_ATHLETE.password };

    const newestReportBefore = await newestReportUrl(evaluationPage, page, WORKOUT_ATHLETE.name);

    // [step 1] Оценка категории 2: раскрываются подскиллы, их тоже нужно оценить
    await evaluationPage.goto();
    await evaluationPage.clickNewEvaluation();
    await evaluationPage.selectScorecardTemplate(TEMPLATE_NAME);
    await evaluationPage.selectTeam(WORKOUT_TEAM_NAME);
    await evaluationPage.addSkill(skillName);
    await evaluationPage.rateCategory(2);
    await expect(evaluationPage.subskillsPopupTitle).toBeVisible({ timeout: TIMEOUTS.long });
    await evaluationPage.setSubskillRating(skillName, 2);
    await evaluationPage.saveSubskillRatings();
    await evaluationPage.waitForSubmitEnabled();
    await evaluationPage.submit();

    await openNewReportAfter(evaluationPage, page, WORKOUT_ATHLETE.name, newestReportBefore);
    const reportUrl = page.url();

    // Это новый отчёт этого теста, а не прежний отчёт атлета: общая оценка в Overview — 2.0, как поставлено
    // (у отчёта из bootstrap там 4.0)
    await expect(evaluationPage.reportContent, 'Newest report should be the one rated 2 by this test').toContainText(/Overview[\s\S]*?metrics\.\s*2\.0/);

    // [step 3] Owner: в отчёте атлета есть рекомендованные дриллы
    await expect(evaluationPage.reportContent).toContainText(WORKOUT_ATHLETE.name);
    await expect(evaluationPage.recommendedDrillsHeading).toBeVisible();
    await expect(evaluationPage.recommendedDrillViewButtons.first(), 'Workout drills should be recommended').toBeVisible();
    // После появления дриллов — заглушки нет (сама по себе toBeHidden прошла бы и до рендера блока)
    await expect(evaluationPage.noRecommendedDrillsText).toBeHidden();

    // [step 4] Атлет видит тот же workout. Отдельный контекст: сессия owner не трогается
    const athleteContext = await browser.newContext({ baseURL });
    try {
      const athleteTab = await athleteContext.newPage();
      const signInPage = new SignInPage(athleteTab);
      const athleteReport = new EvaluationPage(athleteTab);

      await signInPage.goto();
      await signInPage.login(athlete.email, athlete.password);
      await expect(athleteReport.navHome, 'Workout athlete should be logged in').toBeVisible({ timeout: TIMEOUTS.long });

      await athleteReport.openReport(reportUrl);
      await expect(athleteReport.recommendedDrillsHeading).toBeVisible({ timeout: TIMEOUTS.long });
      await expect(athleteReport.recommendedDrillViewButtons.first(), 'Athlete should see the workout drills').toBeVisible();
      await expect(athleteReport.noRecommendedDrillsText).toBeHidden();
    } finally {
      await athleteContext.close();
    }
  });
});

/**
 * TC-71493 — отдельная группа: шаблон с шестью категориями (bootstrap, STAND.evaluationTemplateSix) и своя команда Workout
 * только для открытия формы: оценка нигде не сохраняется, черновик удаляется на случай, если приложение сохранит его вопреки
 * проверке.
 */
// Команда, которую никто не оценивает: тест 71493 ничего не сохраняет (если приложение всё же сохранит черновик, он не пересечётся с Workout)
const RATING_LIMITS_TEAM_NAME = STAND.teams.first;

test.describe('Owner Evaluation Rating Limits', () => {
  test.describe.configure({ mode: 'serial' });
  let testStartedAt: Date;

  test.beforeEach(async ({ loginAs }) => {
    testStartedAt = new Date();
    await loginAs('owner');
  });

  test.afterEach(async ({ page }) => {
    await new EvaluationPage(page).deleteDraftsCreatedSince(testStartedAt, RATING_LIMITS_TEAM_NAME);
  });

  /**
   * TC-71493 Можно сделать оценку менее 3 только для 5 категорий
   * [step 1] Открыть evaluation с шаблоном из шести категорий
   * [step 2] Пяти категориям поставить 1 и 2
   * [step 3] Шестой поставить 2 → [step 3.1] валидация: ниже 3 не больше пяти категорий
   *   (сообщение появляется при сохранении; сохранение не происходит)
   */
  test('should not allow ratings below 3 for more than 5 categories', async ({ page }) => {
    await allure.allureId('71493');
    const evaluationPage = new EvaluationPage(page);
    const categories = STAND.evaluationTemplateSix.categories.map((category) => category.name);

    // [step 1]
    await evaluationPage.goto();
    await evaluationPage.clickNewEvaluation();
    await evaluationPage.selectScorecardTemplate(STAND.evaluationTemplateSix.name);
    await evaluationPage.selectTeam(RATING_LIMITS_TEAM_NAME);

    // [step 2] Пять категорий с оценками 1 и 2
    for (const [index, category] of categories.slice(0, 5).entries()) {
      await evaluationPage.rateCategoryByName(category, index % 2 === 0 ? 1 : 2);
    }

    // [step 3] Шестая категория с оценкой 2
    await evaluationPage.rateCategoryByName(categories[5], 2);
    await evaluationPage.saveAsDraftButton.click();
    await expect(evaluationPage.belowThreeLimitAlert, 'More than 5 ratings below 3 should be rejected').toBeVisible({ timeout: TIMEOUTS.long });
    await expect(evaluationPage.heading, 'The evaluation should not be saved: the form stays open').toBeVisible();
  });
});
