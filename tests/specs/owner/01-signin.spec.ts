import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { SignInPage } from '../../pages/sign-in-page';
import { HomePage } from '../../pages/home-page';
import { ForgotPasswordPage } from '../../pages/forgot-password-page';
import { ResetPasswordPage } from '../../pages/reset-password-page';
import { findLink, waitForEmail } from '../../helpers/mailbox';
import { setUserPassword } from '../../helpers/set-user-password';
import { CREDENTIALS, PAGES, PEOPLE, TIMEOUTS, sharedTestPassword } from '../../config';

/**
 * 01 — Тесты страницы входа (Sign In)
 */

// Браузер каждого теста и так чистый: storageState в конфиге не задан; loginAs вызывает только тест 70937,
// которому нужна активная сессия.
test.describe('Sign In', () => {
  test('should login successfully with valid credentials', async ({ page }) => {
    await allure.allureId('70936');
    const credentials = CREDENTIALS.owner;
    const signInPage = new SignInPage(page);

    await signInPage.goto();
    await signInPage.login(credentials.email, credentials.password);

    // После успешного логина должны перенаправить на дашборд/организации
    await expect(page).not.toHaveURL(/sign-in/);
  });

  /** Неверный пароль: существующий email + неверный пароль → ошибка, вход не выполнен */
  test('should show error with wrong password for existing user', async ({ page }) => {
    await allure.allureId('70941');
    const signInPage = new SignInPage(page);
    await signInPage.goto();

    await signInPage.login(CREDENTIALS.owner.email, 'WrongPassword123!');

    await expect(signInPage.errorAlert).toHaveText('Invalid login credentials', { timeout: TIMEOUTS.long });
    await expect(page).toHaveURL(/sign-in/);
  });

  /**
   * Пустые поля: ошибка под пустым Email, затем под пустым Password.
   * Приложение показывает «Invalid email» и «String must contain at least 1 character(s)» вместо
   * текстов кейса — тест ожидаемо падает (test.fail), пока не исправят
   * https://github.com/coachklipstein-ui/ankor-training-fe/issues/315; после исправления Playwright
   * сообщит о неожиданном PASS — тогда убрать test.fail.
   * Пока дефект есть, тест падает на тексте под Email, и половина про Password не выполняется.
   * Ошибка привязана к полю через aria-describedby — проверяем описание самого поля.
   */
  test('should show required errors for empty email and empty password', async ({ page }) => {
    await allure.allureId('70939');
    test.fail(true, 'Required-field texts differ from the case until ankor-training-fe#315 is fixed');
    const signInPage = new SignInPage(page);
    await signInPage.goto();

    await signInPage.login('', 'Password123!');
    await expect(signInPage.emailInput).toHaveAttribute('aria-invalid', 'true');
    await expect(signInPage.emailInput).toHaveAccessibleDescription('Email is required.');

    await signInPage.login('user@example.com', '');
    await expect(signInPage.passwordInput).toHaveAttribute('aria-invalid', 'true');
    await expect(signInPage.passwordInput).toHaveAccessibleDescription('Password is required.');
  });

  /**
   * Невалидный формат email: форма не отправляется. Запрос входа уходит сразу по клику,
   * поэтому к появлению ошибки под полем он был бы уже посчитан.
   */
  test('should block sign in with invalid email format', async ({ page }) => {
    await allure.allureId('70940');
    const signInPage = new SignInPage(page);
    await signInPage.goto();

    await signInPage.login('user@', 'Password123!');

    await expect(signInPage.emailInput).toHaveAttribute('aria-invalid', 'true');
    await expect(signInPage.emailInput).toHaveAccessibleDescription('Invalid email');
    expect(signInPage.authRequestCount, 'Sign in request should not be sent').toBe(0);
  });

  /** Несуществующий email → та же ошибка, что и при неверном пароле; вход не выполнен */
  test('should show error for non-existent email', async ({ page }) => {
    await allure.allureId('70942');
    const signInPage = new SignInPage(page);
    await signInPage.goto();

    await signInPage.login(`nonexistent-${Date.now()}@aexsoft.com`, 'Password123!');

    await expect(signInPage.errorAlert).toHaveText('Invalid login credentials', { timeout: TIMEOUTS.long });
    await expect(page).toHaveURL(/sign-in/);
  });

  /** Защищённая страница без сессии → Sign In; после входа — Home (а не запрошенная страница) */
  test('should redirect unauthenticated user to sign in and then to home', async ({ page }) => {
    await allure.allureId('70938');
    const signInPage = new SignInPage(page);
    const homePage = new HomePage(page);

    await page.goto(PAGES.athletes);
    await expect(page, 'Protected page should redirect to sign in').toHaveURL(/sign-in/);
    await expect(signInPage.welcomeHeading).toBeVisible();

    await signInPage.login(CREDENTIALS.owner.email, CREDENTIALS.owner.password);

    await expect(homePage.welcomeHeading).toBeVisible({ timeout: TIMEOUTS.long });
    await expect(page).toHaveURL(PAGES.home);
  });

  /**
   * Уже авторизованный пользователь на /sign-in → Home, формы входа нет.
   * loginAs здесь нужен: предусловие кейса — активная сессия (logout нет, сессию не отзывает).
   */
  test('should redirect authenticated user from sign in to home', async ({ page, loginAs }) => {
    await allure.allureId('70937');
    const signInPage = new SignInPage(page);
    const homePage = new HomePage(page);
    await loginAs('owner');

    await page.goto(PAGES.signIn);

    await expect(page).toHaveURL(PAGES.home, { timeout: TIMEOUTS.long });
    await expect(homePage.welcomeHeading).toBeVisible();
    await expect(signInPage.emailInput).toBeHidden();
  });

  /**
   * Forgot password: запрос ссылки, письмо Supabase, смена пароля по ссылке, вход со старым и новым паролем.
   * Аккаунт — постоянный `forgotPasswordUser`: тест меняет ему пароль, а finally возвращает общий через Manage Users
   * (иначе bootstrap и следующий прогон не войдут). Без ретраев: Supabase пускает повторный запрос письма на тот же адрес
   * не раньше чем через 20 с, и ретрай упал бы на этом, а не на причине сбоя.
   */
  test.describe('Forgot password', () => {
    test.describe.configure({ retries: 0, timeout: TIMEOUTS.long * 8 });

    test('should reset the password by the emailed link and sign in with the new one', async ({ page, browser, baseURL }) => {
      await allure.allureId('70943');
      const user = PEOPLE.forgotPasswordUser;
      const newPassword = `${sharedTestPassword()}Zz1`;
      const signInPage = new SignInPage(page);
      const forgotPage = new ForgotPasswordPage(page);
      const resetPage = new ResetPasswordPage(page);

      try {
        // [step 1] Sign In → Forgot password → открылась форма заполнения email
        await signInPage.goto();
        await signInPage.goToForgotPassword();
        await expect(forgotPage.heading).toBeVisible();

        // [step 2] Ввести email существующего пользователя → уведомление об отправке
        const requestedAt = new Date();
        await forgotPage.requestLink(user.email);
        // Лимит писем Supabase — не дефект приложения: тест помечается пропущенным с причиной, а не упавшим
        const result = await forgotPage.waitForRequestResult();
        test.skip(result === 'rate-limited', 'Supabase email rate limit: the reset link was not sent, so the rest of the case cannot be checked now');
        await expect(forgotPage.alert).toContainText('If an account exists for that email, a reset link has been sent.');

        // [step 3] Проверить почту → есть письмо о смене пароля со ссылкой
        const mail = await waitForEmail({ to: user.email, since: requestedAt, subject: 'Reset your password' });
        const link = findLink(mail, '/auth/v1/verify');

        // [step 4] Перейти по ссылке и ввести новый пароль → успешно
        await resetPage.openLink(link);
        await resetPage.setNewPassword(newPassword);
        await expect(resetPage.passwordUpdatedMessage).toBeVisible({ timeout: TIMEOUTS.long });

        // [step 5-6] Перейти на логин и ввести старый пароль → ошибка. Ссылка из письма уже вошла в приложение: «Back to sign in»
        // ведёт на главную, поэтому сначала выход (аккаунт отдельный — его выход никому не мешает)
        await resetPage.backToSignInLink.click();
        await expect(new HomePage(page).navHome, 'The reset link signs the user in').toBeVisible({ timeout: TIMEOUTS.long });
        await new HomePage(page).logout();
        await expect(signInPage.welcomeHeading).toBeVisible({ timeout: TIMEOUTS.long });
        await signInPage.login(user.email, sharedTestPassword());
        await expect(signInPage.errorAlert).toHaveText('Invalid login credentials', { timeout: TIMEOUTS.long });

        // [step 7] Ввести новый пароль → успешный вход
        await signInPage.login(user.email, newPassword);
        await expect(signInPage.navHome, 'User should sign in with the new password').toBeVisible({ timeout: TIMEOUTS.long });
      } finally {
        await setUserPassword(browser, baseURL, user.key, sharedTestPassword());
      }
    });
  });

  /**
   * Успешная регистрация организации Lacrosse — пока проверяется только переход на /org-signup.
   * TODO(70897): не хватает шагов кейса — заполнить форму организации (вид спорта Lacrosse) и данные
   * админа, завершить регистрацию, проверить вход в новую организацию. Каждая регистрация создаёт
   * организацию и пользователя, которых нельзя удалить, — нужен уникальный email на прогон.
   */
  test('should navigate to create organization', async ({ page }) => {
    await allure.allureId('70897');
    test.skip(true, 'TODO(70897): covers only navigation; the organization registration itself is not implemented yet');
    const signInPage = new SignInPage(page);
    await signInPage.goto();
    await signInPage.goToCreateOrg();

    // Проверяем, что перенаправило на страницу создания организации
    await expect(page).toHaveURL(/org-signup/i);
  });
});
