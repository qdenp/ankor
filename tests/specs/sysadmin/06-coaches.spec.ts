import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { CoachPage } from '../../pages/coach-page';
import { OrganizationPage } from '../../pages/organization-page';
import { CREDENTIALS, sharedTestPassword, tempEmail } from '../../config';

/**
 * 06 — Coaches для SysAdmin. Форма New Coach открывается в организации пользователей; ничего не создаётся.
 */
test.describe('SysAdmin Coach Tests', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('sysadmin');
  });

  /**
   * 72058 Add manual > проверка email: невалидный email коуча.
   * TODO(72058): в кейсе текст не задан; в приложении «Invalid email» — проверяем его.
   */
  test('sysadmin cannot add a coach with an invalid email', async ({ page }) => {
    await allure.allureId('72058');
    const coachPage = new CoachPage(page);

    // [pre] SysAdmin открывает организацию пользователей
    await new OrganizationPage(page).openOrganization(CREDENTIALS.usersOwner.email);

    // [step 1-2] Coach → New coach; валидные данные
    await coachPage.goto();
    await coachPage.clickNewCoach();
    await coachPage.fillCoachForm({
      firstName: 'Validation',
      lastName: 'Coach',
      email: tempEmail('coach'),
      password: sharedTestPassword(),
      confirmPassword: sharedTestPassword(),
    });

    // [step 3] невалидный email → валидация
    await coachPage.emailInput.fill('not-an-email');
    await coachPage.createButton.click();
    await expect(coachPage.getMessage('Invalid email'), 'The invalid email should be reported').toBeVisible();
    await expect(coachPage.emailInput, 'The email field should be flagged').toHaveAttribute('aria-invalid', 'true');
    await expect(coachPage.newCoachHeading, 'The form should stay open').toBeVisible();
  });
});
