import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { AthletePage } from '../../pages/athlete-page';
import { EasyJoinPage } from '../../pages/easy-join-page';
import { NotificationsPage } from '../../pages/notifications-page';
import { STAND, TIMEOUTS } from '../../config';
import { deactivateCreatedUser } from '../../helpers/deactivate-user';
import { newMember, registerAthleteByCode } from '../../helpers/register-by-code';

/**
 * 16 — уведомления тренера. Работает в организации пользователей (loginAs('usersCoach')): тест создаёт свой join-код
 * и неудаляемого атлета; код удаляется, атлет деактивируется в finally.
 */
const TEAM = STAND.teams.users;
const MAX_USES = 10; // у каждой группы с кодами свой лимит: код находится по счётчику «0 / N» при параллельном создании

test.describe('Coach Easy Join Notifications', () => {
  test.describe.configure({ mode: 'serial' });
  // Регистрация (до ~20 с) + ожидание уведомления + деактивация в finally не укладываются в 60 с по умолчанию
  test.setTimeout(TIMEOUTS.long * 8);
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersCoach');
  });

  /**
   * 71824 Invitation athlete: уведомление создателю кода
   * [precondition] Coach создаёт Easy Join Code, по коду регистрируется атлет
   * [step 1] Зайти тем, кто создал код → уведомление «New member joined [Team]»,
   *   «[Athlete name] joined [Team] using your Easy Join code»; deep link открывает профиль нового участника
   */
  test('coach is notified that an athlete joined by his Easy Join code', async ({ page, browser, baseURL }) => {
    await allure.allureId('71824');
    const athlete = newMember('athlete');
    const easyJoinPage = new EasyJoinPage(page);
    const notificationsPage = new NotificationsPage(page);
    const athletePage = new AthletePage(page);
    let code = '';
    let registered = false;

    try {
      await easyJoinPage.goto();
      code = await easyJoinPage.createJoinCode({ team: TEAM, maxUses: MAX_USES });
      await registerAthleteByCode(browser, baseURL, code, athlete, () => {
        registered = true;
      });

      // [step 1]
      await page.goto('/');
      const notification = await notificationsPage.openAndFind(notificationsPage.getNotification(`${athlete.firstName} ${athlete.lastName} joined ${TEAM} using your Easy Join code`));
      await expect(notification, 'Notification title').toContainText(`New member joined ${TEAM}`);

      // Deep link: профиль нового участника
      await notification.click();
      await expect(athletePage.detailsHeading, 'The notification should open the new athlete profile').toBeVisible({ timeout: TIMEOUTS.long });
      await expect(athletePage.emailInput).toHaveValue(athlete.email);
    } finally {
      try {
        if (registered) await deactivateCreatedUser(browser, baseURL, athlete.email);
      } finally {
        if (code) await easyJoinPage.removeJoinCode(code);
      }
    }
  });
});
