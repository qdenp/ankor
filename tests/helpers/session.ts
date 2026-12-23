import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { HomePage } from '../pages/home-page';
import { SignInPage } from '../pages/sign-in-page';
import { TIMEOUTS } from '../config';

/**
 * Войти формой под аккаунтом в отдельном контексте браузера: сессии ролей тестов (`loginAs`) не трогаются.
 * Вызывающий закрывает `context` в finally.
 */
export async function openSession(browser: Browser, baseURL: string | undefined, account: { email: string; password: string }): Promise<{ context: BrowserContext; tab: Page }> {
  const context = await browser.newContext({ baseURL });
  const tab = await context.newPage();
  const signInPage = new SignInPage(tab);
  await signInPage.goto();
  await signInPage.login(account.email, account.password);
  await expect(new HomePage(tab).navHome, 'The user should be signed in').toBeVisible({ timeout: TIMEOUTS.long * 2 });
  return { context, tab };
}
