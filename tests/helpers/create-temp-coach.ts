import { expect, type Browser } from '@playwright/test';
import { SignInPage } from '../pages/sign-in-page';
import { CoachPage } from '../pages/coach-page';
import { CREDENTIALS, TIMEOUTS, tempEmail } from '../config';

/** Временный коуч для тестов Manage Users: email с маркером +temp- (AGENTS §9), уникальные имя и телефон */
export type TempCoach = {
  /** Общая часть email до и после смены адреса: поиск по ней находит пользователя при любом из двух адресов */
  emailKey: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string;
  password: string;
};

/**
 * Данные временного коуча — без обращения к стенду. Вызывать ДО createTempCoach и сохранять сразу: если создание
 * упадёт после нажатия Create, afterAll всё равно найдёт и деактивирует созданного пользователя.
 * Имя без слова «Coach»: проверка роли в таблице не должна проходить по имени.
 */
export function newTempCoach(): TempCoach {
  const stamp = Date.now();
  return {
    emailKey: `temp-coach-${stamp}`,
    firstName: `Manage${stamp}`,
    lastName: 'Users',
    fullName: `Manage${stamp} Users`,
    email: tempEmail('coach', stamp),
    phone: `555-${String(stamp).slice(-7)}`,
    // Общий пароль тестовых аккаунтов — из .env, не из кода (AGENTS §5)
    password: CREDENTIALS.coach.password,
  };
}

/**
 * Создать коуча формой «New coach» под owner в отдельном контексте браузера (сессии ролей не трогаются).
 * Пользователя нельзя удалить — тест, который его создал, деактивирует его в afterAll (deactivate-user.ts).
 * baseURL в beforeAll недоступен как фикстура — передавать testInfo.project.use.baseURL.
 */
export async function createTempCoach(browser: Browser, baseURL: string | undefined, coach: TempCoach): Promise<void> {
  const context = await browser.newContext({ baseURL });
  try {
    const tab = await context.newPage();
    const signInPage = new SignInPage(tab);
    const coachPage = new CoachPage(tab);
    await signInPage.goto();
    await signInPage.login(CREDENTIALS.usersOwner.email, CREDENTIALS.usersOwner.password);
    await expect(coachPage.navHome, 'Users-organization owner should be logged in').toBeVisible({ timeout: TIMEOUTS.long });
    await coachPage.goto();
    await coachPage.clickNewCoach();
    await coachPage.fillCoachForm({
      firstName: coach.firstName,
      lastName: coach.lastName,
      email: coach.email,
      password: coach.password,
      confirmPassword: coach.password,
    });
    await coachPage.phoneInput.fill(coach.phone);
    await coachPage.createButton.click();
    await expect(coachPage.newCoachHeading, 'New coach form should close after creating').toBeHidden({ timeout: TIMEOUTS.long });
    await coachPage.waitForLoading();
  } finally {
    await context.close();
  }
}
