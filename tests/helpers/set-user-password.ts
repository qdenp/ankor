import { expect, type Browser } from '@playwright/test';
import { SignInPage } from '../pages/sign-in-page';
import { ManageUsersPage } from '../pages/manage-users-page';
import { CREDENTIALS, TIMEOUTS } from '../config';

/**
 * Задать пароль пользователя через Manage Users (Edit) — вернуть постоянному аккаунту общий пароль после теста,
 * который его менял (восстановление пароля, 70943). Под owner, в отдельном контексте браузера: сессии ролей не трогаются.
 * Выполняется и когда пароль не менялся: сохранение того же пароля безвредно.
 */
export async function setUserPassword(browser: Browser, baseURL: string | undefined, emailPart: string, password: string): Promise<void> {
  const context = await browser.newContext({ baseURL });
  try {
    const tab = await context.newPage();
    const signInPage = new SignInPage(tab);
    const usersPage = new ManageUsersPage(tab);
    await signInPage.goto();
    await signInPage.login(CREDENTIALS.usersOwner.email, CREDENTIALS.usersOwner.password);
    await expect(usersPage.navHome, 'Users-organization owner should be logged in').toBeVisible({ timeout: TIMEOUTS.long });
    await usersPage.openEdit(await usersPage.findUser(emailPart));
    await usersPage.fillEditForm({ password, confirmPassword: password });
    await usersPage.save();
  } finally {
    await context.close();
  }
}
