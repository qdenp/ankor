import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { EvaluationPage } from '../../pages/evaluation-page';
import { SignInPage } from '../../pages/sign-in-page';
import { CREDENTIALS, MULTI_CHILD_PARENT, ROLE_ATHLETE_NAME, TIMEOUTS } from '../../config';

/**
 * 17 вЂ” Evaluation Reports РґР»СЏ СЂРѕР»Рё Parent.
 */
test.describe('Parent Evaluation Reports', () => {
  test.describe.configure({ mode: 'serial' });

  /**
   * 71602 Parent РІРёРґРёС‚ РѕС‚С‡С‘С‚С‹ РїСЂРёРІСЏР·Р°РЅРЅС‹С… Рє РЅРµРјСѓ Р°С‚Р»РµС‚РѕРІ (СЂРѕРґРёС‚РµР»СЊ СЂРѕР»Рё parent вЂ” СЂРµР±С‘РЅРѕРє Autotest Athlete).
   * Р§СѓР¶РёС… РЅРµС‚ вЂ” РїРµСЂРІРѕР№ СЃС‚СЂР°РЅРёС†С‹ РґРѕСЃС‚Р°С‚РѕС‡РЅРѕ: СЃР°РјС‹Рµ РЅРѕРІС‹Рµ РѕС‚С‡С‘С‚С‹ РѕСЂРіР°РЅРёР·Р°С†РёРё вЂ” Evaluated Athlete.
   */
  test('parent sees only reports of own athletes', async ({ page, loginAs }) => {
    await allure.allureId('71602');
    await loginAs('parent');
    const evaluationPage = new EvaluationPage(page);

    await evaluationPage.gotoReports();

    await expect(evaluationPage.getReportCardsOfAthlete(ROLE_ATHLETE_NAME).first()).toBeVisible({ timeout: TIMEOUTS.long });
    await expect(
      evaluationPage.getReportCardsNotOfAthletes([ROLE_ATHLETE_NAME]),
      'Reports of athletes not linked to the parent should not be listed',
    ).toHaveCount(0);
  });

  /**
   * 71604 Родитель нескольких атлетов из разных команд переходит к отчётам каждого ребёнка.
   * Pair Parent Two (дети First Team Athlete, Autotest Team First, и Second Athlete, Autotest Team B) создаётся tests/setup один раз;
   * детей никто не оценивает — у каждого ровно один отчёт, и Submit других тестов список не меняет. Это не роль — вход формой в отдельном контексте (AGENTS §8).
   */
  test('parent of several athletes opens the report of each child', async ({ browser, baseURL }) => {
    await allure.allureId('71604');
    const context = await browser.newContext({ baseURL });
    try {
      const page = await context.newPage();
      const signInPage = new SignInPage(page);
      const evaluationPage = new EvaluationPage(page);
      const [firstChild, secondChild] = MULTI_CHILD_PARENT.children;

      await signInPage.goto();
      // РџР°СЂРѕР»СЊ Сѓ РІСЃРµС… С‚РµСЃС‚РѕРІС‹С… Р°РєРєР°СѓРЅС‚РѕРІ РѕРґРёРЅ (AGENTS В§5)
      await signInPage.login(MULTI_CHILD_PARENT.email, CREDENTIALS.parent.password);
      await expect(evaluationPage.navHome, 'Pair Parent Two should be logged in (created by tests/setup)').toBeVisible({ timeout: TIMEOUTS.long });

      // [step 1] Р’ СЃРїРёСЃРєРµ С‚РѕР»СЊРєРѕ РѕС‚С‡С‘С‚С‹ РґРµС‚РµР№ СЌС‚РѕРіРѕ СЂРѕРґРёС‚РµР»СЏ: РїРѕ РѕРґРЅРѕРјСѓ РѕС‚С‡С‘С‚Сѓ Сѓ РєР°Р¶РґРѕРіРѕ, РЅР° РѕРґРЅРѕР№ СЃС‚СЂР°РЅРёС†Рµ
      await evaluationPage.gotoReports();
      await expect(evaluationPage.getReportCardsOfAthlete(firstChild).first()).toBeVisible({ timeout: TIMEOUTS.long });
      await expect(evaluationPage.getReportCardsOfAthlete(secondChild).first()).toBeVisible();
      await expect(
        evaluationPage.getReportCardsNotOfAthletes(MULTI_CHILD_PARENT.children),
        'Only reports of the children of the parent should be listed',
      ).toHaveCount(0);

      // [step 2] РћС‚С‡С‘С‚ СЂРµР±С‘РЅРєР° 1
      await evaluationPage.gotoReports();
      await evaluationPage.openReportOfAthlete(firstChild);
      await expect(evaluationPage.getReportDetailAthlete(firstChild)).toBeVisible();

      // [step 3] РћС‚С‡С‘С‚ СЂРµР±С‘РЅРєР° 2
      await evaluationPage.gotoReports();
      await evaluationPage.openReportOfAthlete(secondChild);
      await expect(evaluationPage.getReportDetailAthlete(secondChild)).toBeVisible();
    } finally {
      await context.close();
    }
  });
});
