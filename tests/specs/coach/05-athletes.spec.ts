import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { AthletePage } from '../../pages/athlete-page';
import { SignInPage } from '../../pages/sign-in-page';
import { HomePage } from '../../pages/home-page';
import { STAND, TIMEOUTS, sharedTestPassword, tempEmail } from '../../config';
import { deactivateCreatedUser } from '../../helpers/deactivate-user';
import { USERS_ORG_SCOPE, checkAthleteExistingEmail, checkAthletePasswords } from '../../helpers/manual-add-validation';

/**
 * 05 — Athletes для Coach. Работает в организации пользователей (loginAs('usersCoach')): созданные атлеты
 * неудаляемы, и в основной организации они копились бы (AGENTS §9).
 */
test.describe('Coach Athlete Tests', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersCoach');
  });

  /**
   * 71149 Manually Add Athlete by coach
   * [step 1] Вкладка Athletes → [step 1.1] показаны атлеты
   * [step 2] New athlete → [step 2.1] форма
   * [step 3] Create без данных → [step 3.1] обязательны first name, last name, email, gender, team, password, confirm password
   *   (в интерфейсе обязательны ещё graduation year и position; ошибки показываются по шагам: сначала email, имена, team,
   *   gender, после их заполнения — password и confirm password)
   * [step 4-5] Заполнить обязательные поля, создать → [step 5.1] успешно; [step 5.2] атлет в таблице
   * [step 6-7] Войти созданным → [step 7.1] вошёл; [step 7.2] роль атлета (дашборд атлета)
   * Атлет неудаляем — деактивируется в finally под owner организации.
   */
  test('coach creates an athlete with the required fields and the athlete can sign in', async ({ page, browser, baseURL }) => {
    await allure.allureId('71149');
    const athletePage = new AthletePage(page);
    const stamp = Date.now();
    const athlete = {
      firstName: `Athlete${stamp}`,
      lastName: 'Auto',
      email: tempEmail('athlete', stamp), // +temp- — маркер для чистки (AGENTS §9)
      password: sharedTestPassword(),
      graduationYear: STAND.graduationYear,
      team: STAND.teams.users,
      gender: 'Male',
    };
    let created = false;

    try {
      // [step 1]
      await athletePage.goto();
      await expect(athletePage.athleteRows.first(), 'Athletes of the organization should be listed').toBeVisible({ timeout: TIMEOUTS.long });

      // [step 2]
      await athletePage.clickNewAthlete();

      // [step 3] Create без данных
      await athletePage.createButton.click();
      for (const field of [athletePage.emailInput, athletePage.firstNameInput, athletePage.lastNameInput, athletePage.teamSelect, athletePage.genderSelect]) {
        await expect(field).toHaveAttribute('aria-invalid', 'true');
      }

      // [step 3.1] password и confirm password тоже обязательны: их ошибки видны после заполнения остальных полей
      await athletePage.firstNameInput.fill(athlete.firstName);
      await athletePage.lastNameInput.fill(athlete.lastName);
      await athletePage.emailInput.fill(athlete.email);
      await athletePage.selectTeam(athlete.team);
      await athletePage.selectGender(athlete.gender);
      await athletePage.createButton.click();
      await expect(athletePage.passwordInput).toHaveAttribute('aria-invalid', 'true');
      await expect(athletePage.confirmPasswordInput).toHaveAttribute('aria-invalid', 'true');

      // [step 4-5] Обязательные поля (без телефона и данных родителя) → атлет создан
      await athletePage.fillAthleteForm({ ...athlete, confirmPassword: athlete.password });
      await athletePage.createButton.click();
      created = true;
      await expect(athletePage.newAthleteHeading).toBeHidden({ timeout: TIMEOUTS.long });
      await athletePage.waitForLoading();
      await athletePage.search(athlete.email);
      await expect(athletePage.getAthleteRow(athlete.email), 'Created athlete should be listed').toBeVisible({ timeout: TIMEOUTS.long });

      // [step 6-7] Вход созданным атлетом — в отдельном контексте, сессия coach не трогается
      const context = await browser.newContext({ baseURL });
      try {
        const tab = await context.newPage();
        const signInPage = new SignInPage(tab);
        const athleteHome = new HomePage(tab);
        await signInPage.goto();
        await signInPage.login(athlete.email, athlete.password);
        await expect(athleteHome.navHome, 'New athlete should be logged in').toBeVisible({ timeout: TIMEOUTS.long });
        await expect(athleteHome.todayWorkoutHeading, 'Athlete dashboard should be shown').toBeVisible({ timeout: TIMEOUTS.long });
      } finally {
        await context.close();
      }
    } finally {
      if (created) await deactivateCreatedUser(browser, baseURL, athlete.email);
    }
  });
});

/** Валидация формы New Athlete (ничего не создаётся; проверки — tests/helpers/manual-add-validation.ts) */
test.describe('Coach Athlete Form Validation', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersCoach');
  });

  /** 71217 Add manual > email уже зарегистрирован */
  test('coach cannot add an athlete with an already registered email', async ({ page }) => {
    await allure.allureId('71217');
    await checkAthleteExistingEmail(page, USERS_ORG_SCOPE);
  });

  /** 71218 Пароль валидация (тексты — TODO в helper) */
  test('coach cannot add an athlete with a short password or a mismatching confirmation', async ({ page }) => {
    await allure.allureId('71218');
    await checkAthletePasswords(page, USERS_ORG_SCOPE);
  });
});
