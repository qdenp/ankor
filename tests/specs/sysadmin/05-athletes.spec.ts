import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { AthletePage } from '../../pages/athlete-page';
import { OrganizationPage } from '../../pages/organization-page';
import { CREDENTIALS, STAND, sharedTestPassword, tempEmail } from '../../config';

/**
 * 05 — Athletes для SysAdmin. Форма New Athlete открывается в организации пользователей (SysAdmin сначала открывает
 * организацию через Manage organizations); ничего не создаётся.
 */
test.describe('SysAdmin Athlete Tests', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('sysadmin');
  });

  /**
   * 71216 Add manual > проверка email: невалидный email атлета, затем невалидный email родителя.
   * TODO(71216): в кейсе текст не задан; в приложении «Invalid email» — проверяем его.
   */
  test('sysadmin cannot add an athlete with an invalid athlete or parent email', async ({ page }) => {
    await allure.allureId('71216');
    const athletePage = new AthletePage(page);
    const athlete = {
      firstName: 'Validation',
      lastName: 'Athlete',
      email: 'not-an-email',
      password: sharedTestPassword(),
      confirmPassword: sharedTestPassword(),
      graduationYear: STAND.graduationYear,
      team: STAND.teams.users,
      gender: 'Male',
    };

    // [pre] SysAdmin открывает организацию пользователей
    await new OrganizationPage(page).openOrganization(CREDENTIALS.usersOwner.email);

    // [step 1-2] Athletes → New athlete; валидные данные
    await athletePage.goto();
    await athletePage.clickNewAthlete();
    await athletePage.fillAthleteForm(athlete);

    // [step 3] невалидный email атлета → валидация
    await athletePage.createButton.click();
    await expect(athletePage.getMessage('Invalid email'), 'The invalid athlete email should be reported').toBeVisible();
    await expect(athletePage.emailInput, 'The athlete email field should be flagged').toHaveAttribute('aria-invalid', 'true');

    // [step 4-5] валидный email атлета, невалидный email родителя → валидация
    await athletePage.emailInput.fill(tempEmail('athlete'));
    await athletePage.fillParentInfo({ firstName: 'Validation', lastName: 'Parent', email: 'not-an-email', relationship: 'Mother' });
    await athletePage.createButton.click();
    await expect(athletePage.parentEmailValue, 'The parent email field should be flagged').toHaveAttribute('aria-invalid', 'true');
    await expect(athletePage.getMessage('Invalid email'), 'The invalid parent email should be reported').toBeVisible();
    await expect(athletePage.newAthleteHeading, 'The form should stay open').toBeVisible();
  });
});
