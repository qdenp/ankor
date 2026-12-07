import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { EvaluationPage } from '../../pages/evaluation-page';
import { EVALUATED_ATHLETE, TIMEOUTS, WORKOUT_ATHLETE } from '../../config';

/**
 * 17 — Evaluation Reports для роли Owner.
 */
test.describe('Owner Evaluation Reports', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('owner');
  });

  /**
   * 71603 Coach/Administrator/Owner видят все завершённые отчёты организации (тот же кейс — coach/17).
   * «Все» — видны отчёты разных атлетов: Evaluated Athlete и Workout Athlete (их отправляет owner/12-evaluations, по одному
   * отчёту за прогон — поэтому они всегда среди новых). На самые старые отчёты опираться нельзя: список показывает только
   * последние 20, и старые отчёты вытесняются. Поиска и фильтра по атлету на странице нет.
   */
  test('owner sees evaluation reports of all athletes of the organization', async ({ page }) => {
    await allure.allureId('71603');
    const evaluationPage = new EvaluationPage(page);

    await evaluationPage.gotoReports();
    await expect(evaluationPage.getReportCardsOfAthlete(EVALUATED_ATHLETE.name).first()).toBeVisible({ timeout: TIMEOUTS.long });

    await expect(evaluationPage.getReportCardsOfAthlete(WORKOUT_ATHLETE.name).first()).toBeVisible();
  });
});
