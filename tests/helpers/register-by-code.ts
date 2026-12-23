import { expect, type Browser } from '@playwright/test';
import { HomePage } from '../pages/home-page';
import { SignUpPage } from '../pages/sign-up-page';
import { STAND, TIMEOUTS, sharedTestPassword, tempEmail } from '../config';

/** Данные нового пользователя, регистрируемого по join-коду: email временный (маркер `+temp-`, AGENTS §9) */
export function newMember(role: 'athlete' | 'coach') {
  const stamp = Date.now();
  return {
    firstName: `Notify${stamp}`,
    lastName: role === 'athlete' ? 'Athlete' : 'Coach',
    email: tempEmail(role, stamp),
    password: sharedTestPassword(),
  };
}

export type NewMember = ReturnType<typeof newMember>;

/** Зарегистрировать атлета по коду в отдельном контексте без входа; `onSubmitted` вызывается сразу после отправки формы; возвращает после закрытия контекста */
export async function registerAthleteByCode(browser: Browser, baseURL: string | undefined, code: string, athlete: NewMember, onSubmitted?: () => void): Promise<void> {
  const context = await browser.newContext({ baseURL });
  try {
    const tab = await context.newPage();
    const signUpPage = new SignUpPage(tab);
    await signUpPage.goto();
    await signUpPage.fillAthleteRegistration({
      joinCode: code,
      firstName: athlete.firstName,
      lastName: athlete.lastName,
      email: athlete.email,
      password: athlete.password,
      gender: 'Male',
      graduationYear: STAND.graduationYear,
      position: STAND.position,
    });
    await signUpPage.acceptTerms();
    await signUpPage.submitRegistration();
    onSubmitted?.(); // пользователь уже создаётся на сервере: дальше его надо деактивировать, даже если проверка ниже упадёт
    await expect(new HomePage(tab).todayWorkoutHeading, 'Registered athlete should land on the athlete dashboard').toBeVisible({ timeout: TIMEOUTS.long * 2 });
  } finally {
    await context.close();
  }
}

/** Зарегистрировать тренера по коду в отдельном контексте без входа */
export async function registerCoachByCode(browser: Browser, baseURL: string | undefined, code: string, coach: NewMember, onSubmitted?: () => void): Promise<void> {
  const context = await browser.newContext({ baseURL });
  try {
    const tab = await context.newPage();
    const signUpPage = new SignUpPage(tab);
    await signUpPage.goto();
    await signUpPage.joinCodeInput.fill(code);
    await signUpPage.selectRole('Coach');
    await signUpPage.fillPersonalInfo({ firstName: coach.firstName, lastName: coach.lastName, email: coach.email, password: coach.password, confirmPassword: coach.password });
    await signUpPage.acceptTerms();
    await signUpPage.submitRegistration();
    onSubmitted?.();
    await expect(new HomePage(tab).coachWelcomeHeading, 'Registered coach should land on the coach dashboard').toBeVisible({ timeout: TIMEOUTS.long * 2 });
  } finally {
    await context.close();
  }
}
