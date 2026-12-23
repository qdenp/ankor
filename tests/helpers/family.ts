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
  parent: { firstName: string; lastName: string; email: string; password: string };
  /** true, как только атлет создан: с этого момента тест должен деактивировать обоих, даже если дальше всё упало */
  created: boolean;
}

/** Данные новой семьи; email временные (маркер `+temp-`) */
export function newFamily(): Family {
  const stamp = Date.now();
  const password = sharedTestPassword();
  const firstName = `Family${stamp}`;
  return {
    athlete: { firstName, lastName: 'Athlete', fullName: `${firstName} Athlete`, email: tempEmail('athlete', stamp), password },
    parent: { firstName: 'Family', lastName: 'Parent', email: tempEmail('parent', stamp), password },
    created: false,
  };
}

/**
 * Owner (страница уже под usersOwner) добавляет атлета с новым родителем, родитель активирует аккаунт по ссылке из
 * письма: после этого у обоих есть пароль и они могут войти — например, чтобы увидеть свои уведомления.
 */
export async function createFamily(page: Page, browser: Browser, baseURL: string | undefined, family: Family): Promise<void> {
  const { athlete, parent } = family;
  const athletePage = new AthletePage(page);

  await athletePage.goto();
  const createdAt = new Date();
  await athletePage.createAthlete({
    firstName: athlete.firstName,
    lastName: athlete.lastName,
    email: athlete.email,
    password: athlete.password,
    confirmPassword: athlete.password,
    graduationYear: STAND.graduationYear,
    team: STAND.teams.users,
    gender: 'Male',
    parent: { firstName: parent.firstName, lastName: parent.lastName, email: parent.email, relationship: RELATIONSHIP },
  });
  family.created = true;

  const mail = await waitForEmail({ to: parent.email, since: createdAt, subject: 'Welcome to ANKOR' });
  const context = await browser.newContext({ baseURL });
  try {
    const tab = await context.newPage();
    const activatePage = new ActivateParentPage(tab);
    await activatePage.open(findLink(mail, '/activate'));
    await activatePage.activate({ firstName: parent.firstName, lastName: parent.lastName, password: parent.password, phone: PARENT_PHONE, relationship: RELATIONSHIP });
    await expect(new HomePage(tab).welcomeHeading, 'Activated parent should land on Home').toBeVisible({ timeout: TIMEOUTS.long * 2 });
  } finally {
    await context.close();
  }
}
