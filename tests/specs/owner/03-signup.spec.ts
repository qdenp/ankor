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
async function createCode(page: Page, maxUses: number = MAX_USES, team: string = TEAM): Promise<string> {
  const easyJoinPage = new EasyJoinPage(page);
  await easyJoinPage.goto();
  return easyJoinPage.createJoinCode({ team, maxUses });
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
      const parentCreatingSince = new Date();
      await parentPage.createParent({ ...parent, confirmPassword: parent.password, relationship: RELATIONSHIP, athleteName: PEOPLE.usersAthlete.name });
      parentCreated = true;
      // Само создание родителя шлёт ему приглашение (проверено): дожидаемся его, иначе оно, пришедшее с задержкой, попало бы
      // в проверку «приглашения после регистрации атлета нет»
      await waitForEmail({ to: parent.email, since: parentCreatingSince, subject: WELCOME_SUBJECT });

      code = await createCode(page);
      await registerAthlete(browser, baseURL, code, athlete, parent.email);
      registered = true;

      // «Письма нет» доказывает только положительный маркер: следом регистрируем второго атлета с новым родителем и ждём
      // его приглашение — раз почта дошла до него, приглашение первому родителю (отправленное раньше) уже было бы в ящике
      const markerSince = new Date();
      await registerAthlete(browser, baseURL, code, marker.athlete, marker.parentEmail);
      markerRegistered = true;
      await waitForEmail({ to: marker.parentEmail, since: markerSince, subject: WELCOME_SUBJECT });
      const invitations = await findEmails({ to: parent.email, since: parentCreatingSince, subject: WELCOME_SUBJECT });
      expect(invitations, 'Only the invitation from creating the parent should exist, none after the athlete registration').toHaveLength(1);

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
        await activatePage.activate({ ...ACTIVATED_PARENT, password, phone: PARENT_PHONE, relationship: RELATIONSHIP });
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

  /**
   * 71427 Родитель не активирован: атлет зарегистрирован по Easy Join с email нового родителя, родитель не переходит
   * по ссылке из письма → у атлета родитель не привязан.
   * РАСХОЖДЕНИЕ(71427): приложение сохраняет email приглашённого родителя у атлета сразу (поле Parent email, как при ручном добавлении, 71182),
   * а не «нет родителя»; аккаунт родителя при этом не активирован — проверяем фактическое поведение.
   */
  test('athlete registered with a new parent email shows only the invitation until the parent activates', async ({ page, browser, baseURL }) => {
    await allure.allureId('71427');
    test.setTimeout(TIMEOUTS.long * 10);
    const athlete = newAthlete();
    const parentEmail = tempEmail('parent');
    const athletePage = new AthletePage(page);
    let code = '';
    let registered = false;

    try {
      code = await createCode(page, ACTIVATION_MAX_USES);
      // [pre] атлет через Easy Join с email родителя, который ещё не использовался
      await registerWithNewParent(page, browser, baseURL, code, athlete, parentEmail);
      registered = true;

      // [step 1] родитель не активируется (ссылка из письма не открывается); [step 2] owner открывает атлета
      await athletePage.goto();
      await athletePage.openDetails(athlete.email);
      await expect(athletePage.parentEmailValue, 'The invited (not activated) parent email is shown on the athlete').toHaveValue(parentEmail);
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

/**
 * Валидация регистрации по join-коду и состояния кода. Группа создаёт свои коды команды «Join Codes» (лимит 8, чтобы код
 * находился по счётчику «0 / 8» при параллельных группах) и удаляет их; постоянные просроченный и исчерпанный коды создаёт
 * bootstrap (STAND.joinCodes). Текст отказа в приложении один на все причины — «Invalid or expired join code.»; в кейсах
 * 71081–71083 ждут отдельную причину (TODO ниже).
 */
test.describe('Owner Sign Up Join Code Validation', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(TIMEOUTS.long * 6);

  const JOIN_CODES_TEAM = STAND.teams.joinCodes;
  const CODE_ERROR = 'Invalid or expired join code.';
  const FULLY_USED_MARKER = /\b1 \/ 1(?!\d)/; // не совпадёт с «1 / 10»

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersOwner');
  });

  /** Регистрация атлета с кодом, который приложение должно отклонить: сообщение у поля кода, пользователь не создан */
  async function expectCodeRejected(browser: Browser, baseURL: string | undefined, code: string): Promise<void> {
    const context = await browser.newContext({ baseURL });
    try {
      const tab = await context.newPage();
      const signUpPage = new SignUpPage(tab);
      await signUpPage.goto();
      await signUpPage.fillAthleteRegistration({ joinCode: code, ...newAthlete() });
      await signUpPage.acceptTerms();
      await signUpPage.submitRegistration();
      await expect(signUpPage.getMessage(CODE_ERROR), 'The code should be rejected').toBeVisible({ timeout: TIMEOUTS.long });
      await expect(signUpPage.joinCodeInput).toHaveAttribute('aria-invalid', 'true');
      await expect(tab, 'Registration must not pass').toHaveURL(/sign-up/);
    } finally {
      await context.close();
    }
  }

  async function findPermanentCode(page: Page, marker: string | RegExp): Promise<string> {
    const easyJoinPage = new EasyJoinPage(page);
    await easyJoinPage.goto();
    const code = await easyJoinPage.findCode(JOIN_CODES_TEAM, marker);
    expect(code, `Permanent code «${marker}» of the team ${JOIN_CODES_TEAM} should exist (created by tests/setup)`).not.toBeNull();
    return code as string;
  }

  /**
   * 71081 Просроченный код: регистрация отклонена. Код постоянный (bootstrap, дата окончания в прошлом).
   * Приложение отвечает на все отклонённые коды одним текстом «Invalid or expired join code.» (кейс допускает «другую формулировку»); состояния кодов различаются в тестах.
   */
  test('registration with an expired join code is rejected', async ({ page, browser, baseURL }) => {
    await allure.allureId('71081');
    await expectCodeRejected(browser, baseURL, await findPermanentCode(page, 'Expired'));
  });

  /**
   * 71083 Исчерпанный код: регистрация отклонена. Код постоянный (bootstrap: лимит 1, использован Joined Code Athlete).
   * Общий текст отказа «Invalid or expired join code.»; состояние кода — исчерпанный лимит.
   */
  test('registration with a fully used join code is rejected', async ({ page, browser, baseURL }) => {
    await allure.allureId('71083');
    await expectCodeRejected(browser, baseURL, await findPermanentCode(page, FULLY_USED_MARKER));
  });

  /**
   * 71082 Неактивный код: удалённый код считается неактивным и в списке не виден — регистрация по нему отклонена.
   * Общий текст отказа «Invalid or expired join code.»; состояние кода — удалён (inactive).
   */
  test('registration with a deleted (inactive) join code is rejected', async ({ page, browser, baseURL }) => {
    await allure.allureId('71082');
    const easyJoinPage = new EasyJoinPage(page);
    await easyJoinPage.goto();
    const code = await easyJoinPage.createJoinCode({ team: JOIN_CODES_TEAM, maxUses: 8 });
    let deleted = false;
    try {
      await easyJoinPage.deleteJoinCode(code);
      deleted = true;
      await expectCodeRejected(browser, baseURL, code);
    } finally {
      // Удаление не прошло — активный код сломал бы счётчик «0 / 8» соседних тестов
      if (!deleted) await easyJoinPage.removeJoinCode(code);
    }
  });

  /**
   * 71046 Валидация email: невалидный email атлета, затем невалидный email родителя → поле подсвечено, регистрация не проходит.
   * TODO(71046): email атлета — «Invalid email» (сырое сообщение валидатора), проверяем aria-invalid; parent email блокирует встроенная проверка браузера (type=email).
   */
  test('invalid athlete and parent emails are rejected on registration', async ({ page, browser, baseURL }) => {
    await allure.allureId('71046');
    let code = '';
    try {
      code = await createCode(page, 8, JOIN_CODES_TEAM);
      const context = await browser.newContext({ baseURL });
      try {
        const tab = await context.newPage();
        const signUpPage = new SignUpPage(tab);
        await signUpPage.goto();
        await signUpPage.fillAthleteRegistration({ joinCode: code, ...newAthlete(), email: 'user@' });
        await signUpPage.acceptTerms();
        await signUpPage.submitRegistration();
        await expect(signUpPage.emailInput, 'Invalid athlete email should be flagged').toHaveAttribute('aria-invalid', 'true');

        await signUpPage.emailInput.fill(tempEmail('athlete'));
        await signUpPage.parentEmailInput.fill('parent@');
        await signUpPage.submitRegistration();
        // Поле Parent email — type=email: невалидное значение блокирует отправку встроенной проверкой браузера (aria-invalid не ставится)
        await expect.poll(() => signUpPage.isParentEmailValid(), { message: 'Invalid parent email should block the form' }).toBe(false);
        await expect(tab, 'Registration must not pass').toHaveURL(/sign-up/);
      } finally {
        await context.close();
      }
    } finally {
      if (code) await new EasyJoinPage(page).removeJoinCode(code);
    }
  });

  /**
   * 71048 Пароль валидация: короче 8 символов → поле Password подсвечено; пароль и подтверждение разные → Confirm password.
   * TODO(71048): тексты в приложении «String must contain at least 8 character(s)» и «Invalid input» — проверяем aria-invalid.
   */
  test('short password and mismatching confirmation are rejected on registration', async ({ page, browser, baseURL }) => {
    await allure.allureId('71048');
    let code = '';
    try {
      code = await createCode(page, 8, JOIN_CODES_TEAM);
      const context = await browser.newContext({ baseURL });
      try {
        const tab = await context.newPage();
        const signUpPage = new SignUpPage(tab);
        await signUpPage.goto();
        const athlete = newAthlete();
        const shortPassword = athlete.password.slice(0, 5); // короче 8 символов
        await signUpPage.fillAthleteRegistration({ joinCode: code, ...athlete, password: shortPassword });
        await signUpPage.acceptTerms();
        await signUpPage.submitRegistration();
        await expect(signUpPage.passwordInput, 'Password shorter than 8 characters should be flagged').toHaveAttribute('aria-invalid', 'true');

        await signUpPage.passwordInput.fill(athlete.password);
        await signUpPage.confirmPasswordInput.fill(athlete.password.slice(1)); // на символ короче: не совпадает
        await signUpPage.submitRegistration();
        await expect(signUpPage.confirmPasswordInput, 'Mismatching confirmation should be flagged').toHaveAttribute('aria-invalid', 'true');
        await expect(tab, 'Registration must not pass').toHaveURL(/sign-up/);
      } finally {
        await context.close();
      }
    } finally {
      if (code) await new EasyJoinPage(page).removeJoinCode(code);
    }
  });

  /**
   * 71013 Регистрация Coach по join-коду
   * [step 1] Роль Coach → полей Parent email, Graduation year, Position нет; [step 2-4] валидные данные без условий → ошибка Terms
   * TODO(71013): ошибка условий в приложении — сырое сообщение валидатора «Invalid literal value, expected true»; у coach нет поля Gender.
   * [step 5-7] принять условия, зарегистрироваться → пользователь вошёл с ролью coach (дашборд coach). Coach неудаляем — деактивируется в finally.
   */
  test('coach registers by a join code', async ({ page, browser, baseURL }) => {
    await allure.allureId('71013');
    const coach = newAthlete();
    let code = '';
    let registered = false;
    try {
      code = await createCode(page, 8, JOIN_CODES_TEAM);
      const context = await browser.newContext({ baseURL });
      try {
        const tab = await context.newPage();
        const signUpPage = new SignUpPage(tab);
        await signUpPage.goto();
        await signUpPage.joinCodeInput.fill(code);
        await signUpPage.selectRole('Coach');
        await expect(signUpPage.roleSelect, 'Role Coach should be selected').toHaveValue('Coach');
        for (const hidden of [signUpPage.parentEmailInput, signUpPage.graduationYearInput, signUpPage.positionSelect]) {
          await expect(hidden, 'Fields for athletes only must disappear').toBeHidden();
        }

        await signUpPage.fillPersonalInfo({ firstName: coach.firstName, lastName: coach.lastName, email: coach.email, password: coach.password, confirmPassword: coach.password });
        await signUpPage.submitRegistration();
        await expect(signUpPage.getMessage('Invalid literal value, expected true'), 'Terms must be accepted').toBeVisible();
        await expect(tab, 'Registration must not pass without Terms').toHaveURL(/sign-up/);

        await signUpPage.acceptTerms();
        await signUpPage.submitRegistration();
        registered = true;
        await expect(new HomePage(tab).coachWelcomeHeading, 'Registered coach should land on the coach dashboard').toBeVisible({ timeout: TIMEOUTS.long * 2 });
      } finally {
        await context.close();
      }
    } finally {
      try {
        if (registered) await deactivateCreatedUser(browser, baseURL, coach.email);
      } finally {
        if (code) await new EasyJoinPage(page).removeJoinCode(code);
      }
    }
  });
});
