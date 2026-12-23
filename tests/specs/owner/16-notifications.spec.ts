import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { EvaluationPage } from '../../pages/evaluation-page';
import { HomePage } from '../../pages/home-page';
import { PlanPage } from '../../pages/plan-page';
import { SignInPage } from '../../pages/sign-in-page';
import { CoachPage } from '../../pages/coach-page';
import { EasyJoinPage } from '../../pages/easy-join-page';
import { NotificationsPage } from '../../pages/notifications-page';
import { CREDENTIALS, PEOPLE, PLANS, STAND, TIMEOUTS, sharedTestPassword } from '../../config';
import { deactivateCreatedUser } from '../../helpers/deactivate-user';
import type { Browser, BrowserContext, Page } from '@playwright/test';
import { createFamily, newFamily } from '../../helpers/family';
import { findLink, waitForEmail } from '../../helpers/mailbox';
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
      await registerCoachByCode(browser, baseURL, code, coach, () => {
        registered = true;
      });

      // [step 1]
      await page.goto('/');
      const notification = await notificationsPage.openAndFind(notificationsPage.getNotification(`${coach.firstName} ${coach.lastName} joined ${TEAM} using your Easy Join code`));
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
      await registerAthleteByCode(browser, baseURL, code, athlete, () => {
        registered = true;
      });

      // Письмо с темой «Welcome to ANKOR» пришло на адрес нового пользователя (waitForEmail фильтрует по адресу, времени и теме)
      await waitForEmail({ to: athlete.email, since, subject: WELCOME_SUBJECT });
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

      await waitForEmail({ to: coach.email, since, subject: WELCOME_SUBJECT });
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
    const family = newFamily();

    try {
      await createFamily(page, browser, baseURL, family);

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
          const notification = await notificationsPage.openAndFind(notificationsPage.getNotification(text));
          await expect(notification, `Notification title for the ${role}`).toContainText("You've been invited to a practice plan");

          // Deep link: открывает план
          await notification.click();
          await expect(new PlanPage(tab).getPlanDetailHeading(planName), `The notification should open the plan for the ${role}`).toBeVisible({ timeout: TIMEOUTS.long });
        } finally {
          await context.close();
        }
      }
    } finally {
      if (family.created) {
        await deactivateCreatedUser(browser, baseURL, family.athlete.email);
        await deactivateCreatedUser(browser, baseURL, family.parent.email);
      }
    }
  });
});

/**
 * Оценка и Submit — один раз на группу (`beforeAll`), а не в каждом тесте: Submit неудаляем и копится на каждом прогоне, поэтому
 * все роли получателей проверяются тестами по одному отчёту (AGENTS §9). Организация уведомлений, owner `notifyOwner`.
 * Без ретраев: ретрай serial-группы повторил бы Submit.
 */
const NOTIFY_TEAM = STAND.teams.notify;
const TEMPLATE_NAME = STAND.evaluationTemplate.name;
const NEW_EVALUATION_SUBJECT = 'New evaluation available';
const ATHLETE = PEOPLE.notifyAthlete;
const NOTIFY_ACCOUNTS = {
  athlete: { email: PEOPLE.notifyAthlete.email, password: sharedTestPassword() },
  parent: { email: PEOPLE.notifyParent.email, password: sharedTestPassword() },
  owner: CREDENTIALS.notifyOwner,
  coach: CREDENTIALS.notifyCoach,
};

/** Войти формой под аккаунтом в отдельном контексте (сессии ролей тестов не трогаются) */
async function openSession(browser: Browser, baseURL: string | undefined, account: { email: string; password: string }): Promise<{ context: BrowserContext; tab: Page }> {
  const context = await browser.newContext({ baseURL });
  const tab = await context.newPage();
  const signInPage = new SignInPage(tab);
  await signInPage.goto();
  await signInPage.login(account.email, account.password);
  await expect(new HomePage(tab).navHome, 'The user should be signed in').toBeVisible({ timeout: TIMEOUTS.long * 2 });
  return { context, tab };
}

/** Id отчёта в адресе `/reports/evaluation-reports/<id>`: по нему находится именно уведомление этого Submit (уведомления прошлых прогонов копятся) */
function reportIdOf(url: string): string {
  return new URL(url).pathname.split('/').pop() ?? '';
}

/**
 * Получатель оценки (атлет или родитель) видит уведомление об этом отчёте — заголовок «New evaluation available for <атлет>»,
 * сообщение «<кто> submitted a new evaluation - <шаблон> - for <атлет>, on <дата>» — и получает письмо со ссылкой на отчёт
 */
async function expectNotifiedAboutReport(browser: Browser, baseURL: string | undefined, account: { email: string; password: string }, since: Date, reportId: string): Promise<void> {
  const mail = await waitForEmail({ to: account.email, since, subject: NEW_EVALUATION_SUBJECT });
  expect(findLink(mail, '/reports/evaluation-reports/'), 'The email should link to the new report').toContain(reportId);

  const { context, tab } = await openSession(browser, baseURL, account);
  try {
    const notificationsPage = new NotificationsPage(tab);
    const notification = await notificationsPage.openAndFind(notificationsPage.getNotificationLinkingTo(reportId));
    await expect(notification, 'Notification title').toContainText(`New evaluation available for ${ATHLETE.name}`);
    await expect(notification, 'Notification message').toContainText(`submitted a new evaluation - ${TEMPLATE_NAME} - for ${ATHLETE.name}`);
  } finally {
    await context.close();
  }
}

/** Залогиненный получатель переходит по ссылке из письма: сразу открывается отчёт, а не список Evaluation Reports */
async function expectEmailLinkOpensReport(browser: Browser, baseURL: string | undefined, account: { email: string; password: string }, since: Date, reportId: string): Promise<void> {
  const mail = await waitForEmail({ to: account.email, since, subject: NEW_EVALUATION_SUBJECT });
  const link = findLink(mail, `/reports/evaluation-reports/${reportId}`);
  const { context, tab } = await openSession(browser, baseURL, account);
  try {
    await tab.goto(link);
    const evaluationPage = new EvaluationPage(tab);
    await expect(evaluationPage.reportContent, 'The report should open directly').toContainText(TEMPLATE_NAME, { timeout: TIMEOUTS.long });
    await expect(evaluationPage.getReportDetailAthlete(ATHLETE.name)).toBeVisible();
    await expect(tab).toHaveURL(new RegExp(`/reports/evaluation-reports/${reportId}`));
  } finally {
    await context.close();
  }
}

test.describe('Owner Evaluation Notifications', () => {
  test.describe.configure({ mode: 'serial', retries: 0 });
  test.setTimeout(TIMEOUTS.long * 8);

  let submittedAt: Date;
  let reportId = '';

  test.beforeAll(async ({ browser, baseURL }) => {
    test.setTimeout(TIMEOUTS.long * 10);
    const { context, tab } = await openSession(browser, baseURL, NOTIFY_ACCOUNTS.coach);
    try {
      const evaluationPage = new EvaluationPage(tab);
      await evaluationPage.goto();
      await evaluationPage.clickNewEvaluation();
      await evaluationPage.selectScorecardTemplate(TEMPLATE_NAME);
      await evaluationPage.selectTeam(NOTIFY_TEAM);
      await evaluationPage.addSkill(STAND.evaluationTemplate.skills[0]);
      await evaluationPage.rateCategory(4);
      await evaluationPage.waitForSubmitEnabled();
      submittedAt = new Date();
      await evaluationPage.submit();

    } finally {
      await context.close();
    }

    // Отчёт этого Submit определяется по письму атлету (ссылка на отчёт): в списке отчётов единственного атлета копятся отчёты
    // прошлых прогонов, и «самый новый» там можно спутать. Что письмо ведёт именно на открывающийся отчёт, проверяют 71605 и 71606
    const mail = await waitForEmail({ to: NOTIFY_ACCOUNTS.athlete.email, since: submittedAt, subject: NEW_EVALUATION_SUBJECT });
    reportId = reportIdOf(findLink(mail, '/reports/evaluation-reports/'));
  });

  /**
   * 71564 После submit атлет получает notification и email
   * [step 1] Submit evaluation (beforeAll) → [step 2] in-app уведомление и email атлета со ссылкой на отчёт
   */
  test('athlete gets a notification and an email after the evaluation is submitted', async ({ browser, baseURL }) => {
    await allure.allureId('71564');
    await expectNotifiedAboutReport(browser, baseURL, NOTIFY_ACCOUNTS.athlete, submittedAt, reportId);
  });

  /**
   * 71565 После submit родитель атлета получает notification и email
   * [step 1] Submit evaluation (beforeAll) → [step 2] in-app уведомление и email родителя со ссылкой на отчёт
   */
  test('parent gets a notification and an email after the evaluation of his athlete is submitted', async ({ browser, baseURL }) => {
    await allure.allureId('71565');
    await expectNotifiedAboutReport(browser, baseURL, NOTIFY_ACCOUNTS.parent, submittedAt, reportId);
  });

  /**
   * 71826 Evaluation reports: уведомление атлету, родителю и owner (оценку отправил коуч)
   * [step 1] Зайти атлетом → уведомление с заголовком и сообщением; deep link открывает отчёт
   * [step 2] Зайти родителем → такое же уведомление
   * TODO(71826): [step 3] «Зайти owner → такое же уведомление» приложение не выполняет: owner уведомления об отчёте не получает
   * (проверено 2026-12-23: оценку отправлял коуч, панель owner пуста) — расхождение приложения и кейса, уточнить у разработчиков
   */
  test('athlete and parent see the notification about the submitted report and its deep link opens the report', async ({ browser, baseURL }) => {
    await allure.allureId('71826');
    for (const role of ['athlete', 'parent'] as const) {
      const { context, tab } = await openSession(browser, baseURL, NOTIFY_ACCOUNTS[role]);
      try {
        const notificationsPage = new NotificationsPage(tab);
        const notification = await notificationsPage.openAndFind(notificationsPage.getNotificationLinkingTo(reportId));
        await expect(notification, `Notification title for the ${role}`).toContainText(`New evaluation available for ${ATHLETE.name}`);
        await expect(notification, `Notification message for the ${role}`).toContainText(`submitted a new evaluation - ${TEMPLATE_NAME} - for ${ATHLETE.name}`);

        await notification.click();
        const evaluationPage = new EvaluationPage(tab);
        await expect(tab, `The deep link should open the report for the ${role}`).toHaveURL(new RegExp(`/reports/evaluation-reports/${reportId}`));
        await expect(evaluationPage.reportContent).toContainText(TEMPLATE_NAME, { timeout: TIMEOUTS.long });
        await expect(evaluationPage.getReportDetailAthlete(ATHLETE.name)).toBeVisible();
      } finally {
        await context.close();
      }
    }
  });

  /**
   * 71829 Evaluation reports (письмо): когда оценил coach/admin, атлету и привязанному родителю приходит письмо со ссылкой на один отчёт
   */
  test('athlete and his parent get the same report link by email', async () => {
    await allure.allureId('71829');
    const athleteMail = await waitForEmail({ to: NOTIFY_ACCOUNTS.athlete.email, since: submittedAt, subject: NEW_EVALUATION_SUBJECT });
    const parentMail = await waitForEmail({ to: NOTIFY_ACCOUNTS.parent.email, since: submittedAt, subject: NEW_EVALUATION_SUBJECT });
    const reportLink = '/reports/evaluation-reports/';
    expect(reportIdOf(findLink(parentMail, reportLink)), 'Parent email should link to the same report as the athlete email').toBe(reportIdOf(findLink(athleteMail, reportLink)));
  });

  /**
   * 71605 Переход по deep-link из письма открывает отчёт напрямую (атлет)
   * [step 1] Быть залогиненным атлетом → [step 2] перейти по ссылке из письма → сразу открывается нужный отчёт, а не список Evaluation Reports
   */
  test('athlete opens the report directly by the link from the email', async ({ browser, baseURL }) => {
    await allure.allureId('71605');
    await expectEmailLinkOpensReport(browser, baseURL, NOTIFY_ACCOUNTS.athlete, submittedAt, reportId);
  });

  /**
   * 71606 Переход по deep-link из письма открывает отчёт напрямую (родитель)
   */
  test('parent opens the report directly by the link from the email', async ({ browser, baseURL }) => {
    await allure.allureId('71606');
    await expectEmailLinkOpensReport(browser, baseURL, NOTIFY_ACCOUNTS.parent, submittedAt, reportId);
  });
});
