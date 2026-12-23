import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { HomePage } from '../../pages/home-page';
import { TIMEOUTS } from '../../config';

/**
 * @TC-74356 Роль Administrator не видит контрол переключения организации
 *
 * CSV Steps:
 * [step 1] Открыть любой экран приложения (Home)
 *   [step 1.1] exp в сайдбаре нет контрола организации (как у Athlete)
 */
test.describe('Admin Home Page Tests', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('admin');
  });

  test('admin does not see the organization switch control', async ({ page }) => {
    await allure.allureId('74356');
    const homePage = new HomePage(page);

    // [step 1] Открыть любой экран приложения (Home)
    await homePage.goto();

    // [step 1.1] сначала — что Home загружен целиком (организация подгружается отдельно от меню:
    // «нет контрола» могло бы пройти до его появления)
    await expect(homePage.navHome, 'Sidebar should be loaded').toBeVisible();
    await expect(homePage.welcomeHeading, 'Home should be loaded').toBeVisible({ timeout: TIMEOUTS.long });
    await expect(homePage.organizationControl, 'Admin should not have the organization control').toBeHidden();
  });
});
