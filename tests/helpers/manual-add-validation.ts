import { expect, type Page } from '@playwright/test';
import { AthletePage } from '../pages/athlete-page';
import { CoachPage } from '../pages/coach-page';
import { ParentPage } from '../pages/parent-page';
import { PEOPLE, STAND, TIMEOUTS, sharedTestPassword, tempEmail } from '../config';

/**
 * Проверки валидации форм ручного добавления (New Athlete / New Coach / New Parent), общие для ролей owner, admin и coach
 * (в кейсах TestOps — «Зайти owner/admin/coach»). Ничего не создают: после каждой проверки форма остаётся открытой.
 * Кейсы называют кнопку «Next», в приложении форма одношаговая — «Create».
 */

/** Данные для проверок: команда и атлет организации, под которой зашла роль */
export type ManualAddScope = { team: string; athleteName: string; athleteEmail: string; coachEmail: string };

const SHORT_PASSWORD_LENGTH = 5; // короче 8 символов
const EIGHT_CHARS = 'Valid123';
const NINE_CHARS = 'Valid1234';

function validAthlete(team: string) {
  const password = sharedTestPassword();
  return {
    firstName: 'Validation',
    lastName: 'Athlete',
    email: tempEmail('athlete'),
    password,
    confirmPassword: password,
    graduationYear: STAND.graduationYear,
    team,
    gender: 'Male',
  };
}

function validPerson(role: 'coach' | 'parent') {
  const password = sharedTestPassword();
  return { firstName: 'Validation', lastName: role === 'coach' ? 'Coach' : 'Parent', email: tempEmail(role), password, confirmPassword: password };
}

/** 71217: email существующего пользователя. TODO: в кейсе текст не задан; в приложении «Email already registered.» */
export async function checkAthleteExistingEmail(page: Page, scope: ManualAddScope): Promise<void> {
  const athletePage = new AthletePage(page);
  await athletePage.goto();
  await athletePage.clickNewAthlete();
  await athletePage.fillAthleteForm({ ...validAthlete(scope.team), email: scope.athleteEmail });
  await athletePage.createButton.click();
  await expect(athletePage.getMessage('Email already registered.'), 'The duplicate email should be reported').toBeVisible({ timeout: TIMEOUTS.long });
  await expect(athletePage.emailInput, 'The email field should be flagged').toHaveAttribute('aria-invalid', 'true');
  await expect(athletePage.newAthleteHeading, 'The form should stay open').toBeVisible();
}

/**
 * 71218: пароль короче 8 символов; пароль и подтверждение не совпадают.
 * TODO: тексты в приложении «String must contain at least 8 character(s)» и «Invalid input» (в кейсе «Password must be at least 8 characters long.»
 * и «Passwords do not match.») — проверяем aria-invalid; тексты поправит задача по уведомлениям.
 */
export async function checkAthletePasswords(page: Page, scope: ManualAddScope): Promise<void> {
  const athletePage = new AthletePage(page);
  const athlete = validAthlete(scope.team);
  const shortPassword = athlete.password.slice(0, SHORT_PASSWORD_LENGTH);
  await athletePage.goto();
  await athletePage.clickNewAthlete();
  await athletePage.fillAthleteForm({ ...athlete, password: shortPassword, confirmPassword: shortPassword });
  await athletePage.createButton.click();
  await expect(athletePage.passwordInput, 'A password shorter than 8 characters should be flagged').toHaveAttribute('aria-invalid', 'true');
  await expect(athletePage.newAthleteHeading, 'The form should stay open').toBeVisible();

  await athletePage.passwordInput.fill(EIGHT_CHARS);
  await athletePage.confirmPasswordInput.fill(NINE_CHARS);
  await athletePage.createButton.click();
  await expect(athletePage.confirmPasswordInput, 'A mismatching confirmation should be flagged').toHaveAttribute('aria-invalid', 'true');
  await expect(athletePage.newAthleteHeading, 'The form should stay open').toBeVisible();
}

/** 71258: невалидный email родителя. TODO: в кейсе текст не задан; в приложении «Invalid email» */
export async function checkParentInvalidEmail(page: Page, scope: ManualAddScope): Promise<void> {
  const parentPage = new ParentPage(page);
  await parentPage.goto();
  await parentPage.clickNewParent();
  await parentPage.fillParentForm({ ...validPerson('parent'), email: 'not-an-email' });
  await parentPage.selectRelationship('Mother');
  await parentPage.selectAthlete(scope.athleteName);
  await parentPage.clickCreateInDialog();
  await expect(parentPage.getMessage('Invalid email'), 'The invalid email should be reported').toBeVisible();
  await expect(parentPage.emailInput, 'The email field should be flagged').toHaveAttribute('aria-invalid', 'true');
  await expect(parentPage.newParentHeading, 'The form should stay open').toBeVisible();
}

/** 71255: пароль короче 8 символов; пароль и подтверждение не совпадают (тексты — как в checkAthletePasswords) */
export async function checkParentPasswords(page: Page, scope: ManualAddScope): Promise<void> {
  const parentPage = new ParentPage(page);
  const parent = validPerson('parent');
  const shortPassword = parent.password.slice(0, SHORT_PASSWORD_LENGTH);
  await parentPage.goto();
  await parentPage.clickNewParent();
  await parentPage.fillParentForm({ ...parent, password: shortPassword, confirmPassword: shortPassword });
  await parentPage.selectRelationship('Mother');
  await parentPage.selectAthlete(scope.athleteName);
  await parentPage.clickCreateInDialog();
  await expect(parentPage.passwordInput, 'A password shorter than 8 characters should be flagged').toHaveAttribute('aria-invalid', 'true');
  await expect(parentPage.newParentHeading, 'The form should stay open').toBeVisible();

  await parentPage.passwordInput.fill(EIGHT_CHARS);
  await parentPage.confirmPasswordInput.fill(NINE_CHARS);
  await parentPage.clickCreateInDialog();
  await expect(parentPage.confirmPasswordInput, 'A mismatching confirmation should be flagged').toHaveAttribute('aria-invalid', 'true');
  await expect(parentPage.newParentHeading, 'The form should stay open').toBeVisible();
}

/** 72059: email существующего коуча. TODO: в кейсе текст не задан; в приложении ответ сервера «Coach already exists» */
export async function checkCoachExistingEmail(page: Page, scope: ManualAddScope): Promise<void> {
  const coachPage = new CoachPage(page);
  await coachPage.goto();
  await coachPage.clickNewCoach();
  await coachPage.fillCoachForm({ ...validPerson('coach'), email: scope.coachEmail });
  await coachPage.createButton.click();
  await expect(coachPage.getMessage('Coach already exists'), 'The duplicate email should be reported').toBeVisible({ timeout: TIMEOUTS.long });
  await expect(coachPage.newCoachHeading, 'The form should stay open').toBeVisible();
}

/** 72060: пароль короче 8 символов; пароль и подтверждение не совпадают (тексты — как в checkAthletePasswords) */
export async function checkCoachPasswords(page: Page): Promise<void> {
  const coachPage = new CoachPage(page);
  const coach = validPerson('coach');
  const shortPassword = coach.password.slice(0, SHORT_PASSWORD_LENGTH);
  await coachPage.goto();
  await coachPage.clickNewCoach();
  await coachPage.fillCoachForm({ ...coach, password: shortPassword, confirmPassword: shortPassword });
  await coachPage.createButton.click();
  await expect(coachPage.passwordInput, 'A password shorter than 8 characters should be flagged').toHaveAttribute('aria-invalid', 'true');
  await expect(coachPage.newCoachHeading, 'The form should stay open').toBeVisible();

  await coachPage.passwordInput.fill(EIGHT_CHARS);
  await coachPage.confirmPasswordInput.fill(NINE_CHARS);
  await coachPage.createButton.click();
  await expect(coachPage.confirmPasswordInput, 'A mismatching confirmation should be flagged').toHaveAttribute('aria-invalid', 'true');
  await expect(coachPage.newCoachHeading, 'The form should stay open').toBeVisible();
}

/** Организация пользователей: так проверяют owner и coach (под ними тесты, создающие пользователей) */
export const USERS_ORG_SCOPE: ManualAddScope = { team: STAND.teams.users, athleteName: PEOPLE.usersAthlete.name, athleteEmail: PEOPLE.usersAthlete.email, coachEmail: PEOPLE.usersCoach.email };

/** Основная организация: так проверяет admin (формы ничего не создают, поэтому организацию пользователей не занимаем) */
export const MAIN_ORG_SCOPE: ManualAddScope = { team: STAND.teams.main, athleteName: PEOPLE.athlete.name, athleteEmail: PEOPLE.athlete.email, coachEmail: PEOPLE.coach.email };
