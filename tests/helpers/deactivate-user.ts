import { expect, type Browser } from '@playwright/test';
import { SignInPage } from '../pages/sign-in-page';
import { ManageUsersPage } from '../pages/manage-users-page';
import { CREDENTIALS, TIMEOUTS } from '../config';

/**
 * Деактивировать пользователя, созданного тестом (удалить пользователя на стенде нельзя), чтобы тестовые
 * пользователи не копились в списках Parents / Coaches. Для afterAll тестов создания (REVIEW-PLAN 3.11).
 *
 * Под owner — он видит только свою организацию — и в отдельном контексте браузера: сессии роли не трогаются.
 * baseURL в afterAll недоступен как фикстура — передавать testInfo.project.use.baseURL.
 */
export async function deactivateCreatedUser(browser: Browser, baseURL: string | undefined, email: string): Promise<void> {
  const context = await browser.newContext({ baseURL });
  try {
    const tab = await context.newPage();
    const signInPage = new SignInPage(tab);
    const usersPage = new ManageUsersPage(tab);
    await signInPage.goto();
    await signInPage.login(CREDENTIALS.usersOwner.email, CREDENTIALS.usersOwner.password);
    await expect(usersPage.navHome, 'Users-organization owner should be logged in').toBeVisible({ timeout: TIMEOUTS.long });
    await usersPage.goto();
    await usersPage.deactivateUserByEmail(email);
  } finally {
    await context.close();
  }
}

/**
 * Деактивировать пользователя, если он ещё активен: тесты Manage Users сами деактивируют и активируют его,
 * поэтому после падения теста состояние заранее неизвестно. Пользователь ищется по общей части email
 * (она совпадает до и после смены адреса). Под owner, в отдельном контексте браузера.
 * Известное ограничение: если тест упал сразу после Activate, а сервер ещё не применил его, список покажет прежнее
 * «(Deactivated)» и деактивация будет пропущена — пользователь останется активным до следующей чистки (deactivate-test-users).
 * Если пользователь не создан (beforeAll упал до нажатия Create), findUser ждёт и падает с понятным сообщением.
 */
export async function deactivateUserIfActive(browser: Browser, baseURL: string | undefined, emailPart: string): Promise<void> {
  const context = await browser.newContext({ baseURL });
  try {
    const tab = await context.newPage();
    const signInPage = new SignInPage(tab);
    const usersPage = new ManageUsersPage(tab);
    await signInPage.goto();
    await signInPage.login(CREDENTIALS.usersOwner.email, CREDENTIALS.usersOwner.password);
    await expect(usersPage.navHome, 'Users-organization owner should be logged in').toBeVisible({ timeout: TIMEOUTS.long });
    const row = await usersPage.findUser(emailPart);
    // Строка найдена и не меняется: текст читается один раз, чтобы решить, нужна ли деактивация
    if (!(await row.innerText()).includes('(Deactivated)')) {
      await usersPage.deactivateRow(row);
    }
  } finally {
    await context.close();
  }
}
