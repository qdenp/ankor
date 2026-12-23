import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { CoachPage } from '../../pages/coach-page';
import { EasyJoinPage } from '../../pages/easy-join-page';
import { NotificationsPage } from '../../pages/notifications-page';
import { STAND, TIMEOUTS } from '../../config';
import { deactivateCreatedUser } from '../../helpers/deactivate-user';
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
