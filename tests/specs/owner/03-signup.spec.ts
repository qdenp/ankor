import * as allure from 'allure-js-commons';
import type { Browser, Page } from '@playwright/test';
import { test, expect } from '../../fixtures';
import { EasyJoinPage } from '../../pages/easy-join-page';
import { SignUpPage } from '../../pages/sign-up-page';
import { SignInPage } from '../../pages/sign-in-page';
import { ActivateParentPage } from '../../pages/activate-parent-page';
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
const ACTIVATION_MAX_USES = 6; // у второй группы свой лимит, чтобы код находился по счётчику «0 / N» при параллельном создании
const TEAM = STAND.teams.users;
const WELCOME_SUBJECT = 'Welcome to ANKOR';
// Данные родителей, которых создают тесты этого файла (временные: email — tempEmail)
const RELATIONSHIP = 'Mother';
const PARENT_PHONE = '5551234567';
const EXISTING_PARENT_LAST_NAME = 'Existing';
const ACTIVATED_PARENT = { firstName: 'Activated', lastName: 'Parent' };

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
async function createCode(page: Page, maxUses: number = MAX_USES): Promise<string> {
  const easyJoinPage = new EasyJoinPage(page);
  await easyJoinPage.goto();
  return easyJoinPage.createJoinCode({ team: TEAM, maxUses });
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
  test.describe.configure({ mode: 'serial' });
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
      try {
        if (registered) await deactivateCreatedUser(browser, baseURL, athlete.email);
      } finally {
        if (code) await new EasyJoinPage(page).removeJoinCode(code);
      }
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
      try {
        if (registered) await deactivateCreatedUser(browser, baseURL, athlete.email);
        if (registered) await deactivateCreatedUser(browser, baseURL, parentEmail);
      } finally {
        if (code) await new EasyJoinPage(page).removeJoinCode(code);
      }
    }
  });

  /**
   * 71047 Athlete + existing parent
   * Предусловие: родитель уже зарегистрирован — создаётся тестом (временный, деактивируется в finally).
   * [step 4-5] В Parent email — email существующего родителя, зарегистрироваться
   * [step 6] Письма-приглашения родителю нет; [step 9] у атлета указан этот родитель
   */
  test('athlete registers with the email of an existing parent and no invitation is sent', async ({ page, browser, baseURL }) => {
    await allure.allureId('71047');
    const athlete = newAthlete();
    const parent = { firstName: `Parent${Date.now()}`, lastName: EXISTING_PARENT_LAST_NAME, email: tempEmail('parent'), password: sharedTestPassword() };
    const parentPage = new ParentPage(page);
    const markerStamp = `marker-${Date.now()}`;
    const marker = { athlete: { ...newAthlete(), email: tempEmail('athlete', markerStamp), firstName: `Marker${Date.now()}` }, parentEmail: tempEmail('parent', markerStamp) };
    let code = '';
    let parentCreated = false;
    let registered = false;
    let markerRegistered = false;

    try {
      await parentPage.goto();
      await parentPage.createParent({ ...parent, confirmPassword: parent.password, relationship: RELATIONSHIP, athleteName: PEOPLE.usersAthlete.name });
      parentCreated = true;

      code = await createCode(page);
      const registeredAt = new Date();
      await registerAthlete(browser, baseURL, code, athlete, parent.email);
      registered = true;

      // «Письма нет» доказывает только положительный маркер: следом регистрируем второго атлета с новым родителем и ждём
      // его приглашение — раз почта дошла до него, приглашение первому родителю (отправленное раньше) уже было бы в ящике
      const markerSince = new Date();
      await registerAthlete(browser, baseURL, code, marker.athlete, marker.parentEmail);
      markerRegistered = true;
      await waitForEmail({ to: marker.parentEmail, since: markerSince, subject: WELCOME_SUBJECT });
      const invitations = await findEmails({ to: parent.email, since: registeredAt, subject: WELCOME_SUBJECT });
      expect(invitations, 'No invitation should be sent to an existing parent').toHaveLength(0);

      // Атлет привязан к существующему родителю: у атлета тот же email родителя (колонка с числом атлетов в списке родителей обновляется нестабильно)
      const athletePage = new AthletePage(page);
      await athletePage.goto();
      await athletePage.openDetails(athlete.email);
      await expect(athletePage.parentEmailValue, 'The athlete should be linked to the existing parent').toHaveValue(parent.email);
    } finally {
      try {
        if (registered) await deactivateCreatedUser(browser, baseURL, athlete.email);
        if (markerRegistered) await deactivateCreatedUser(browser, baseURL, marker.athlete.email);
        if (markerRegistered) await deactivateCreatedUser(browser, baseURL, marker.parentEmail);
        if (parentCreated) await deactivateCreatedUser(browser, baseURL, parent.email);
      } finally {
        if (code) await new EasyJoinPage(page).removeJoinCode(code);
      }
    }
  });
});

/** Регистрация атлета с новым email родителя и ссылка активации из письма «Welcome to ANKOR» */
async function registerWithNewParent(
  page: Page,
  browser: Browser,
  baseURL: string | undefined,
  code: string,
  athlete: ReturnType<typeof newAthlete>,
  parentEmail: string,
): Promise<string> {
  const registeredAt = new Date();
  await registerAthlete(browser, baseURL, code, athlete, parentEmail);
  const mail = await waitForEmail({ to: parentEmail, since: registeredAt, subject: WELCOME_SUBJECT });
  return findLink(mail, '/activate');
}

test.describe('Owner Parent Activation from Sign Up', () => {
  test.describe.configure({ mode: 'serial' });
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersOwner');
  });

  /**
   * 70980 Активация родителя по ссылке из письма
   * [step 1] Открыть ссылку → форма Activate parent account; [step 2] заполнить и активировать → родитель на Home
   * [step 3] Повторный вход родителя по email и паролю → дашборд родителя
   */
  test('parent activates the account by the invitation link and signs in', async ({ page, browser, baseURL }) => {
    await allure.allureId('70980');
    test.setTimeout(TIMEOUTS.long * 10);
    const athlete = newAthlete();
    const parentEmail = tempEmail('parent');
    const password = sharedTestPassword();
    let code = '';
    let registered = false;
    let activated = false;

    try {
      code = await createCode(page, ACTIVATION_MAX_USES);
      const link = await registerWithNewParent(page, browser, baseURL, code, athlete, parentEmail);
      registered = true;

      const context = await browser.newContext({ baseURL });
      try {
        const tab = await context.newPage();
        const activatePage = new ActivateParentPage(tab);
        await activatePage.open(link);
        await activatePage.firstNameInput.fill(ACTIVATED_PARENT.firstName);
        await activatePage.lastNameInput.fill(ACTIVATED_PARENT.lastName);
        await activatePage.passwordInput.fill(password);
        await activatePage.confirmPasswordInput.fill(password);
        await activatePage.phoneInput.fill(PARENT_PHONE);
        await activatePage.selectRelationship(RELATIONSHIP);
        await activatePage.termsCheckbox.check();
        await activatePage.activateButton.click();
        activated = true;
        await expect(new HomePage(tab).welcomeHeading, 'Activated parent should land on Home').toBeVisible({ timeout: TIMEOUTS.long * 2 });
      } finally {
        await context.close();
      }

      // Повторный вход активированного родителя в чистом контексте
      const signInContext = await browser.newContext({ baseURL });
      try {
        const tab = await signInContext.newPage();
        const signInPage = new SignInPage(tab);
        await signInPage.goto();
        await signInPage.login(parentEmail, password);
        await expect(new HomePage(tab).welcomeHeading, 'Parent should sign in with the new password').toBeVisible({ timeout: TIMEOUTS.long * 2 });
      } finally {
        await signInContext.close();
      }
    } finally {
      try {
        if (registered) await deactivateCreatedUser(browser, baseURL, athlete.email);
        if (registered) await deactivateCreatedUser(browser, baseURL, parentEmail);
      } finally {
        if (code) await new EasyJoinPage(page).removeJoinCode(code);
      }
    }
  });

  /**
   * 71426 Валидация формы активации родителя
   * Пустая форма → ошибки у всех обязательных полей; короткий пароль и несовпадение паролей — поле невалидно.
   * TODO(71426): тексты валидации в приложении «сырые» (Zod: "String must contain at least 8 character(s)", "Invalid input"),
   * отличаются от текстов кейса — проверяем aria-invalid; тексты — задача по уведомлениям.
   */
  test('parent activation form validates required fields and passwords', async ({ page, browser, baseURL }) => {
    await allure.allureId('71426');
    test.setTimeout(TIMEOUTS.long * 8);
    const athlete = newAthlete();
    const parentEmail = tempEmail('parent');
    let code = '';
    let registered = false;

    try {
      code = await createCode(page, ACTIVATION_MAX_USES);
      const link = await registerWithNewParent(page, browser, baseURL, code, athlete, parentEmail);
      registered = true;

      const context = await browser.newContext({ baseURL });
      try {
        const tab = await context.newPage();
        const activatePage = new ActivateParentPage(tab);
        await activatePage.open(link);

        await activatePage.activateButton.click();
        for (const field of activatePage.requiredFields) await expect(field).toHaveAttribute('aria-invalid', 'true');

        await activatePage.passwordInput.fill('1');
        await activatePage.confirmPasswordInput.fill('2');
        await activatePage.activateButton.click();
        await expect(activatePage.passwordInput, 'Password shorter than 8 characters is invalid').toHaveAttribute('aria-invalid', 'true');
        await expect(activatePage.confirmPasswordInput, 'Mismatching confirmation is invalid').toHaveAttribute('aria-invalid', 'true');
        await expect(activatePage.heading, 'Activation must not pass with invalid data').toBeVisible();
      } finally {
        await context.close();
      }
    } finally {
      try {
        if (registered) await deactivateCreatedUser(browser, baseURL, athlete.email);
        if (registered) await deactivateCreatedUser(browser, baseURL, parentEmail);
      } finally {
        if (code) await new EasyJoinPage(page).removeJoinCode(code);
      }
    }
  });
});
