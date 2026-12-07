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
   * 71604 Р РѕРґРёС‚РµР»СЊ РЅРµСЃРєРѕР»СЊРєРёС… Р°С‚Р»РµС‚РѕРІ РёР· СЂР°Р·РЅС‹С… РєРѕРјР°РЅРґ РїРµСЂРµС…РѕРґРёС‚ Рє РѕС‚С‡С‘С‚Р°Рј РєР°Р¶РґРѕРіРѕ СЂРµР±С‘РЅРєР°.
   * Pair Parent (РґРµС‚Рё First Athlete, Autotest Team A, Рё Second Athlete, Autotest Team B) СЃРѕР·РґР°С‘С‚СЃСЏ tests/setup РѕРґРёРЅ СЂР°Р·;
   * РґРµС‚РµР№ РЅРёРєС‚Рѕ РЅРµ РѕС†РµРЅРёРІР°РµС‚ вЂ” Сѓ РєР°Р¶РґРѕРіРѕ СЂРѕРІРЅРѕ РѕРґРёРЅ РѕС‚С‡С‘С‚, Рё Submit РґСЂСѓРіРёС… С‚РµСЃС‚РѕРІ СЃРїРёСЃРѕРє РЅРµ РјРµРЅСЏРµС‚. Р­С‚Рѕ РЅРµ СЂРѕР»СЊ вЂ” РІС…РѕРґ С„РѕСЂРјРѕР№ РІ РѕС‚РґРµР»СЊРЅРѕРј РєРѕРЅС‚РµРєСЃС‚Рµ (AGENTS В§8).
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
      await expect(evaluationPage.navHome, 'Pair Parent should be logged in (created by tests/setup)').toBeVisible({ timeout: TIMEOUTS.long });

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
