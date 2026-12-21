import * as allure from 'allure-js-commons';
import type { Browser, Page } from '@playwright/test';
import { test, expect } from '../../fixtures';
import { EasyJoinPage } from '../../pages/easy-join-page';
import { SignUpPage } from '../../pages/sign-up-page';
import { AthletePage } from '../../pages/athlete-page';
import { ParentPage } from '../../pages/parent-page';
import { HomePage } from '../../pages/home-page';
import { PEOPLE, STAND, TIMEOUTS, sharedTestPassword, tempEmail } from '../../config';
import { deactivateCreatedUser } from '../../helpers/deactivate-user';
import { findEmails, findLink, waitForEmail } from '../../helpers/mailbox';

/**
 * 03 — регистрация по join-коду (Sign Up) и проверки владельцем. Работает в организации пользователей (loginAs('usersOwner')):
 * каждый тест создаёт свой join-код и своих неудаляемых пользователей; код удаляется, пользователи деактивируются в finally.
 * Письмо родителю — «Welcome to ANKOR» со ссылкой /activate?token=… (письма приложения, лимит Supabase на них не распространяется).
 */
const MAX_USES = 5;
const TEAM = STAND.teams.users;
const WELCOME_SUBJECT = 'Welcome to ANKOR';

function newAthlete() {
  const stamp = Date.now();
  return {
    firstName: `Join${stamp}`,
    lastName: 'Athlete',
    email: tempEmail('athlete', stamp), // +temp- — маркер для чистки (AGENTS §9)
    gender: 'Male',
    graduationYear: STAND.graduationYear,
    position: STAND.position,
    password: sharedTestPassword(),
  };
}

/** Создать join-код организации пользователей под owner (страница уже под usersOwner) */
async function createCode(page: Page): Promise<string> {
  const easyJoinPage = new EasyJoinPage(page);
  await easyJoinPage.goto();
  return easyJoinPage.createJoinCode({ team: TEAM, maxUses: MAX_USES });
}

/**
 * Зарегистрировать атлета по коду в отдельном контексте без входа: пустая форма → ошибки у обязательных полей
 * (Parent email необязателен) → заполнить → Create account → дашборд атлета. Возвращает после закрытия контекста.
 */
async function registerAthlete(
  browser: Browser,
  baseURL: string | undefined,
  code: string,
  athlete: ReturnType<typeof newAthlete>,
  parentEmail?: string,
): Promise<void> {
  const context = await browser.newContext({ baseURL });
  try {
    const tab = await context.newPage();
    const signUpPage = new SignUpPage(tab);
    await signUpPage.goto();

    // Ничего не заполнять и отправить: валидация обязательных полей, кроме Parent email
    await signUpPage.submitRegistration();
    for (const field of signUpPage.requiredFields) await expect(field).toHaveAttribute('aria-invalid', 'true');
    await expect(signUpPage.parentEmailInput, 'Parent email is optional').not.toHaveAttribute('aria-invalid', 'true');

    await signUpPage.fillAthleteRegistration({ joinCode: code, ...athlete, parentEmail });
    await signUpPage.acceptTerms();
    await signUpPage.submitRegistration();
    // Регистрация входит в приложение: дашборд атлета (регистрация идёт до ~20 с)
    await expect(new HomePage(tab).todayWorkoutHeading, 'Registered athlete should land on the athlete dashboard').toBeVisible({ timeout: TIMEOUTS.long * 2 });
  } finally {
    await context.close();
  }
}

/** Счётчик использований кода вырос на 1 (код создан в этом тесте и до регистрации был 0 / N) */
async function expectCodeUsedOnce(page: Page, code: string): Promise<void> {
  const easyJoinPage = new EasyJoinPage(page);
  await easyJoinPage.goto();
  await expect(easyJoinPage.getRow(code), 'The join code usage counter should grow by 1').toContainText(`1 / ${MAX_USES}`, { timeout: TIMEOUTS.long });
}

test.describe('Owner Sign Up by Join Code', () => {
  // Регистрация (до ~20 с) + письмо + проверки + деактивация в finally не укладываются в 60 с по умолчанию
  test.setTimeout(TIMEOUTS.long * 8);
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersOwner');
  });

  /**
   * 70977 Athlete по join-коду без email родителя
   * [step 1-2] Открыть sign up, ничего не заполнить → валидация всех полей, кроме Parent email
   * [step 3-6] Роль Athlete, данные без Parent email, условия, зарегистрировать → атлет зарегистрирован с ролью атлета
   * [step 7] Счётчик использования кода +1; [step 8] атлет в команде кода; данные совпадают; родителя нет
   */
  test('athlete registers by a join code without a parent email', async ({ page, browser, baseURL }) => {
    await allure.allureId('70977');
    const athlete = newAthlete();
    const athletePage = new AthletePage(page);
    let code = '';
    let registered = false;

    try {
      code = await createCode(page);
      await registerAthlete(browser, baseURL, code, athlete);
      registered = true;

      await expectCodeUsedOnce(page, code);

      await athletePage.goto();
      await athletePage.openDetails(athlete.email);
      await expect(athletePage.teamValue, 'Athlete should be in the team of the join code').toHaveValue(TEAM);
      await expect(athletePage.emailInput).toHaveValue(athlete.email);
      await expect(athletePage.firstNameInput).toHaveValue(athlete.firstName);
      await expect(athletePage.lastNameInput).toHaveValue(athlete.lastName);
      await expect(athletePage.graduationYearInput).toHaveValue(athlete.graduationYear);
      await expect(athletePage.parentEmailValue, 'Athlete registered without a parent should have none').toHaveValue('');
    } finally {
      if (code) await new EasyJoinPage(page).goto().then(() => new EasyJoinPage(page).deleteJoinCode(code));
      if (registered) await deactivateCreatedUser(browser, baseURL, athlete.email);
    }
  });

  /**
   * 70979 Athlete по join-коду с email родителя
   * То же, что 70977, но с Parent email: [step 6.4] на email родителя приходит приглашение; [step 9] у атлета заполнен родитель
   */
  test('athlete registers by a join code with a parent email and the parent gets an invitation', async ({ page, browser, baseURL }) => {
    await allure.allureId('70979');
    const athlete = newAthlete();
    const parentEmail = tempEmail('parent');
    const athletePage = new AthletePage(page);
    let code = '';
    let registered = false;

    try {
      code = await createCode(page);
      const registeredAt = new Date();
      await registerAthlete(browser, baseURL, code, athlete, parentEmail);
      registered = true;

      const mail = await waitForEmail({ to: parentEmail, since: registeredAt, subject: WELCOME_SUBJECT });
      expect(findLink(mail, '/activate'), 'The invitation should lead to the parent account activation').toContain('token=');

      await expectCodeUsedOnce(page, code);

      await athletePage.goto();
      await athletePage.openDetails(athlete.email);
      await expect(athletePage.teamValue).toHaveValue(TEAM);
      await expect(athletePage.parentEmailValue, 'The parent email from the registration should be on the athlete').toHaveValue(parentEmail);
    } finally {
      if (code) await new EasyJoinPage(page).goto().then(() => new EasyJoinPage(page).deleteJoinCode(code));
      if (registered) await deactivateCreatedUser(browser, baseURL, athlete.email);
    }
  });

  /**
   * 71047 Athlete + existing parent
   * Предусловие: родитель уже зарегистрирован — создаётся тестом (временный, деактивируется в finally).
   * [step 4-5] В Parent email — email существующего родителя, зарегистрироваться
   * [step 6] Письма-приглашения родителю нет; [step 9] у родителя появился ещё один атлет
   */
  test('athlete registers with the email of an existing parent and no invitation is sent', async ({ page, browser, baseURL }) => {
    await allure.allureId('71047');
    const athlete = newAthlete();
    const parent = { firstName: `Parent${Date.now()}`, lastName: 'Existing', email: tempEmail('parent'), password: sharedTestPassword() };
    const parentPage = new ParentPage(page);
    let code = '';
    let parentCreated = false;
    let registered = false;

    try {
      await parentPage.goto();
      await parentPage.createParent({ ...parent, confirmPassword: parent.password, relationship: 'Mother', athleteName: PEOPLE.usersAthlete.name });
      parentCreated = true;

      code = await createCode(page);
      const registeredAt = new Date();
      await registerAthlete(browser, baseURL, code, athlete, parent.email);
      registered = true;

      // Приглашение не уходит: родитель уже есть в системе. Проверяем после того, как регистрация завершена
      const invitations = await findEmails({ to: parent.email, since: registeredAt, subject: WELCOME_SUBJECT });
      expect(invitations, 'No invitation should be sent to an existing parent').toHaveLength(0);

      await parentPage.goto();
      await parentPage.search(parent.email);
      // В списке у родителя колонка с числом атлетов: был один (созданный владельцем), стало два
      await expect(parentPage.getParentRow(parent.email).getByRole('gridcell', { name: '2', exact: true }), 'The existing parent should get the new athlete (2 athletes)').toBeVisible({ timeout: TIMEOUTS.long });
    } finally {
      if (code) await new EasyJoinPage(page).goto().then(() => new EasyJoinPage(page).deleteJoinCode(code));
      if (registered) await deactivateCreatedUser(browser, baseURL, athlete.email);
      if (parentCreated) await deactivateCreatedUser(browser, baseURL, parent.email);
    }
  });
});
