import { expect, type Browser, type Page } from '@playwright/test';
import { ActivateParentPage } from '../pages/activate-parent-page';
import { AthletePage } from '../pages/athlete-page';
import { HomePage } from '../pages/home-page';
import { STAND, TIMEOUTS, sharedTestPassword, tempEmail } from '../config';
import { findLink, waitForEmail } from './mailbox';

const RELATIONSHIP = 'Mother';
const PARENT_PHONE = '5551234567';

/** Атлет и привязанный к нему активированный родитель, созданные тестом (временные: деактивировать в finally) */
export interface Family {
  athlete: { firstName: string; lastName: string; fullName: string; email: string; password: string };
  parent: { email: string; password: string };
}

/**
 * Owner (страница уже под usersOwner) добавляет атлета с новым родителем, родитель активирует аккаунт по ссылке из
 * письма: после этого у обоих есть пароль и они могут войти — например, чтобы увидеть свои уведомления.
 */
export async function createFamily(page: Page, browser: Browser, baseURL: string | undefined): Promise<Family> {
  const stamp = Date.now();
  const password = sharedTestPassword();
  const athlete = { firstName: `Family${stamp}`, lastName: 'Athlete', email: tempEmail('athlete', stamp), password };
  const parent = { firstName: 'Family', lastName: 'Parent', email: tempEmail('parent', stamp), password };
  const athletePage = new AthletePage(page);

  await athletePage.goto();
  const createdAt = new Date();
  await athletePage.createAthlete({
    ...athlete,
    confirmPassword: password,
    graduationYear: STAND.graduationYear,
    team: STAND.teams.users,
    gender: 'Male',
    parent: { firstName: parent.firstName, lastName: parent.lastName, email: parent.email, relationship: RELATIONSHIP },
  });

  const mail = await waitForEmail({ to: parent.email, since: createdAt, subject: 'Welcome to ANKOR' });
  const context = await browser.newContext({ baseURL });
  try {
    const tab = await context.newPage();
    const activatePage = new ActivateParentPage(tab);
    await activatePage.open(findLink(mail, '/activate'));
    await activatePage.firstNameInput.fill(parent.firstName);
    await activatePage.lastNameInput.fill(parent.lastName);
    await activatePage.passwordInput.fill(password);
    await activatePage.confirmPasswordInput.fill(password);
    await activatePage.phoneInput.fill(PARENT_PHONE);
    await activatePage.selectRelationship(RELATIONSHIP);
    await activatePage.termsCheckbox.check();
    await activatePage.activateButton.click();
    await expect(new HomePage(tab).welcomeHeading, 'Activated parent should land on Home').toBeVisible({ timeout: TIMEOUTS.long * 2 });
  } finally {
    await context.close();
  }

  return { athlete: { ...athlete, fullName: `${athlete.firstName} ${athlete.lastName}` }, parent: { email: parent.email, password } };
}
