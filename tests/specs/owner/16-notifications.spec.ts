import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { HomePage } from '../../pages/home-page';
import { PlanPage } from '../../pages/plan-page';
import { SignInPage } from '../../pages/sign-in-page';
import { CoachPage } from '../../pages/coach-page';
import { EasyJoinPage } from '../../pages/easy-join-page';
import { NotificationsPage } from '../../pages/notifications-page';
import { PEOPLE, PLANS, STAND, TIMEOUTS } from '../../config';
import { deactivateCreatedUser } from '../../helpers/deactivate-user';
import { createFamily } from '../../helpers/family';
import { waitForEmail } from '../../helpers/mailbox';
import { newMember, registerAthleteByCode, registerCoachByCode } from '../../helpers/register-by-code';

/**
 * 16 — уведомления владельца. Работает в организации пользователей (loginAs('usersOwner')): тест создаёт свой join-код
 * и неудаляемого тренера; код удаляется, тренер деактивируется в finally.
 */
const TEAM = STAND.teams.users;
const WELCOME_SUBJECT = 'Welcome to ANKOR';
const MAX_USES = 11;
const WELCOME_MAX_USES = 12; // у каждой группы с кодами свой лимит: код находится по счётчику «0 / N» при параллельном создании

test.describe('Owner Easy Join Notifications', () => {
  test.describe.configure({ mode: 'serial' });
  // Регистрация (до ~20 с) + ожидание уведомления + деактивация в finally не укладываются в 60 с по умолчанию
  test.setTimeout(TIMEOUTS.long * 8);
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersOwner');
  });

  /**
   * 71825 Invitation coach: уведомление создателю кода
   * [precondition] Owner создаёт Easy Join Code, по коду регистрируется тренер
   * [step 1] Зайти тем, кто создал код → уведомление «New member joined [Team]»,
   *   «[Coach name] joined [Team] using your Easy Join code»; deep link открывает профиль нового участника
   * TODO(71825): кейс обещает профиль на странице Athletes; для тренера приложение открывает профиль на странице Coaches
   */
  test('owner is notified that a coach joined by his Easy Join code', async ({ page, browser, baseURL }) => {
    await allure.allureId('71825');
    const coach = newMember('coach');
    const easyJoinPage = new EasyJoinPage(page);
    const notificationsPage = new NotificationsPage(page);
    const coachPage = new CoachPage(page);
    let code = '';
    let registered = false;

    try {
      await easyJoinPage.goto();
      code = await easyJoinPage.createJoinCode({ team: TEAM, maxUses: MAX_USES });
      await registerCoachByCode(browser, baseURL, code, coach);
      registered = true;

      // [step 1]
      await page.goto('/');
      const notification = await notificationsPage.openAndFind(`${coach.firstName} ${coach.lastName} joined ${TEAM} using your Easy Join code`);
      await expect(notification, 'Notification title').toContainText(`New member joined ${TEAM}`);

      // Deep link: профиль нового участника
      await notification.click();
      await expect(coachPage.detailsHeading, 'The notification should open the new coach profile').toBeVisible({ timeout: TIMEOUTS.long });
      await expect(coachPage.emailInput).toHaveValue(coach.email);
    } finally {
      try {
        if (registered) await deactivateCreatedUser(browser, baseURL, coach.email);
      } finally {
        if (code) await easyJoinPage.removeJoinCode(code);
      }
    }
  });
});

test.describe('Owner Welcome Email', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(TIMEOUTS.long * 8);
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersOwner');
  });

  /**
   * 71828 Welcome email (регистрация): пользователь зарегистрировался по join-коду → на его почту приходит «Welcome to ANKOR»
   */
  test('athlete gets a welcome email after registering by a join code', async ({ page, browser, baseURL }) => {
    await allure.allureId('71828');
    const athlete = newMember('athlete');
    const easyJoinPage = new EasyJoinPage(page);
    let code = '';
    let registered = false;

    try {
      await easyJoinPage.goto();
      code = await easyJoinPage.createJoinCode({ team: TEAM, maxUses: WELCOME_MAX_USES });
      const since = new Date();
      await registerAthleteByCode(browser, baseURL, code, athlete);
      registered = true;

      const welcome = await waitForEmail({ to: athlete.email, since, subject: WELCOME_SUBJECT });
      expect(welcome.subject).toBe(WELCOME_SUBJECT);
    } finally {
      try {
        if (registered) await deactivateCreatedUser(browser, baseURL, athlete.email);
      } finally {
        if (code) await easyJoinPage.removeJoinCode(code);
      }
    }
  });

  /**
   * 71828 Welcome email (ручное добавление): owner добавляет пользователя вручную → на его почту приходит «Welcome to ANKOR»
   */
  test('coach gets a welcome email after being added manually', async ({ page, browser, baseURL }) => {
    await allure.allureId('71828');
    const coach = newMember('coach');
    const coachPage = new CoachPage(page);
    let created = false;

    try {
      await coachPage.goto();
      const since = new Date();
      await coachPage.createCoach({ firstName: coach.firstName, lastName: coach.lastName, email: coach.email, password: coach.password, confirmPassword: coach.password });
      created = true;

      const welcome = await waitForEmail({ to: coach.email, since, subject: WELCOME_SUBJECT });
      expect(welcome.subject).toBe(WELCOME_SUBJECT);
    } finally {
      if (created) await deactivateCreatedUser(browser, baseURL, coach.email);
    }
  });
});

test.describe('Owner Plan Invitation Notifications', () => {
  test.describe.configure({ mode: 'serial', retries: 0 });
  // Создание атлета и родителя + активация + приглашение + два входа не укладываются в 60 с по умолчанию
  test.setTimeout(TIMEOUTS.long * 14);
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersOwner');
  });

  /**
   * 71827 Shared practice plans: уведомление атлету и его родителю
   * [precondition] Owner приглашает в план атлета, к которому привязан родитель (свежие: повторное приглашение уведомления не шлёт)
   * [step 1] Зайти атлетом → уведомление «You've been invited to a practice plan»,
   *   «[Owner name] shared the practice plan [Plan name] with you»; deep link открывает план
   * [step 2] Зайти родителем → такое же уведомление
   */
  test('athlete and his parent are notified that a plan was shared with the athlete', async ({ page, browser, baseURL }) => {
    await allure.allureId('71827');
    const planName = PLANS.usersInvited.name;
    const planPage = new PlanPage(page);
    let family: Awaited<ReturnType<typeof createFamily>> | undefined;

    try {
      family = await createFamily(page, browser, baseURL);

      await planPage.goto();
      await planPage.search(planName);
      await planPage.viewPlan(planName);
      await planPage.inviteUser(family.athlete.fullName);

      const text = `${PEOPLE.usersOwner.name} shared the practice plan "${planName}" with you`;
      for (const [role, account] of [['athlete', { email: family.athlete.email, password: family.athlete.password }], ['parent', family.parent]] as const) {
        const context = await browser.newContext({ baseURL });
        try {
          const tab = await context.newPage();
          const signInPage = new SignInPage(tab);
          await signInPage.goto();
          await signInPage.login(account.email, account.password);
          await expect(new HomePage(tab).navHome, `The ${role} should be signed in`).toBeVisible({ timeout: TIMEOUTS.long * 2 });
          const notificationsPage = new NotificationsPage(tab);
          const notification = await notificationsPage.openAndFind(text);
          await expect(notification, `Notification title for the ${role}`).toContainText("You've been invited to a practice plan");

          // Deep link: открывает план
          await notification.click();
          await expect(new PlanPage(tab).getPlanDetailHeading(planName), `The notification should open the plan for the ${role}`).toBeVisible({ timeout: TIMEOUTS.long });
        } finally {
          await context.close();
        }
      }
    } finally {
      if (family) {
        await deactivateCreatedUser(browser, baseURL, family.athlete.email);
        await deactivateCreatedUser(browser, baseURL, family.parent.email);
      }
    }
  });
});
