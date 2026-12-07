import * as allure from 'allure-js-commons';
import type { Browser, Page } from '@playwright/test';
import { test, expect } from '../../fixtures';
import { ManageUsersPage } from '../../pages/manage-users-page';
import { SignInPage } from '../../pages/sign-in-page';
import { HomePage } from '../../pages/home-page';
import { CREDENTIALS, TIMEOUTS, mailAddress } from '../../config';
import { createTempCoach, newTempCoach, type TempCoach } from '../../helpers/create-temp-coach';
import { deactivateUserIfActive } from '../../helpers/deactivate-user';

/** Запрос, под который не подходит ни один пользователь: ждём пустой список, чтобы следующий поиск не принять за старую выдачу */
const NO_MATCH = 'zz-no-such-user';

/**
 * 15 — Manage Users (пункт меню Manage Users) для Owner.
 * Шесть тестов на ОДНОМ временном коуче: его создаёт beforeAll, afterAll деактивирует (пользователя нельзя удалить).
 * Тесты идут по порядку (правка меняет пароль и email для следующих); тест 72064 при запуске отдельно сам готовит предусловие.
 * Таймаут увеличен: поиск свежесозданного пользователя и применение правок на сервере занимают секунды (findUser).
 */
test.describe('Owner Manage Users Tests', () => {
  test.describe.configure({ mode: 'serial', timeout: TIMEOUTS.long * 4 });

  let user: TempCoach | undefined;
  let baseURL: string | undefined;
  // Текущие учётные данные пользователя: меняются тестами правки
  let email = '';
  let password = '';
  let fullName = '';

  test.beforeAll(async ({ browser }, testInfo) => {
    test.setTimeout(TIMEOUTS.long * 4);
    baseURL = testInfo.project.use.baseURL;
    // Данные сохраняются ДО создания: если оно упадёт после нажатия Create, afterAll всё равно деактивирует пользователя
    user = newTempCoach();
    ({ email, password, fullName } = user);
    await createTempCoach(browser, baseURL, user);
  });

  test.afterAll(async ({ browser }) => {
    test.setTimeout(TIMEOUTS.long * 4);
    if (!user) return;
    // Пользователь ищется по общей части email: после смены адреса прежний email уже не подходит
    await deactivateUserIfActive(browser, baseURL, user.emailKey);
  });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersOwner');
  });

  /** Войти пользователем в отдельном контексте браузера (сессия owner не трогается) и выполнить проверки */
  async function asUser(browser: Browser, userEmail: string, userPassword: string, check: (tab: Page, signIn: SignInPage) => Promise<void>): Promise<void> {
    const context = await browser.newContext({ baseURL });
    try {
      const tab = await context.newPage();
      const signIn = new SignInPage(tab);
      await signIn.goto();
      await signIn.login(userEmail, userPassword);
      await check(tab, signIn);
    } finally {
      await context.close();
    }
  }

  // 72061: View user
  test('should show the users table with columns, row actions and search', async ({ page }) => {
    await allure.allureId('72061');
    const usersPage = new ManageUsersPage(page);
    const coach = user!;

    // [step 1] Нажать Manage Users → exp открылась таблица с юзерами и колонками
    await usersPage.goto();
    for (const column of ['Name', 'Role', 'Phone Number', 'Grad Year', 'Action']) {
      await expect(usersPage.getColumnHeader(column), `Column ${column} should be shown`).toBeVisible();
    }

    // [step 1.1] В строке пользователя — имя, роль, телефон; в Action — Edit и меню с Deactivate
    // (имя пользователя без слова «Coach», поэтому «Coach» в строке — это роль)
    const row = await usersPage.findUser(coach.emailKey);
    await expect(row).toContainText(fullName);
    await expect(row).toContainText('Coach');
    await expect(row).toContainText(coach.phone);
    await expect(row.getByRole('button', { name: 'Edit', exact: true })).toBeVisible();
    await usersPage.openRowMenu(row);
    await expect(usersPage.deactivateMenuItem, 'Active user should be deactivatable').toBeVisible();
    await usersPage.closeRowMenu();

    // [step 2] Поиск работает: по имени и по телефону находит этого пользователя, остальные строки исчезают
    // (по роли и году выпуска однозначно найти его нельзя — в списке их делят другие пользователи; поле поиска — «name or email»).
    // Перед каждым поиском — запрос без совпадений: пустой список доказывает, что выдача обновилась, а не осталась прежней
    for (const [by, query] of [['name', fullName], ['phone', coach.phone]]) {
      await usersPage.search(NO_MATCH);
      await expect(usersPage.userRows, 'Search should hide users that do not match').toHaveCount(0, { timeout: TIMEOUTS.long });
      await usersPage.search(query);
      await expect(usersPage.userRows, `Search by ${by} should find the user`).toHaveCount(1, { timeout: TIMEOUTS.long });
      await expect(usersPage.userRows.first()).toContainText(fullName);
    }
  });

  // 72063: Пароль валидация
  // TODO(72063): тексты ошибок в интерфейсе сейчас «сырые» («String must contain at least 8 character(s)», «Invalid input»), в кейсе —
  // «Password must be at least 8 characters long.» и «Passwords do not match.» Поправятся задачей по нотификациям (решение пользователя,
  // 2026-11-24): тогда обновить ожидаемые тексты ниже, кейс не менять
  test('should validate the password length and confirmation when editing a user', async ({ page }) => {
    await allure.allureId('72063');
    const usersPage = new ManageUsersPage(page);
    const coach = user!;

    // [step 1] Manage Users > Edit
    await usersPage.openEdit(await usersPage.findUser(coach.emailKey));

    // [step 2-3] Пароль короче 8 символов → Save → exp сообщение о минимальной длине, форма не закрылась
    // Пароли — части общего пароля из .env (AGENTS §5): 6 символов, 8 символов и 9 (8 + 1)
    const short = coach.password.slice(0, 6);
    const eight = coach.password.slice(0, 8);
    await usersPage.fillEditForm({ password: short, confirmPassword: short });
    await usersPage.save();
    await expect(usersPage.getFieldError('String must contain at least 8 character(s)'), 'Short password should be rejected').toBeVisible();
    await expect(usersPage.editHeading).toBeVisible();

    // [step 4-6] Пароль 8 символов, подтверждение 9 символов → Save → exp сохранение заблокировано, ошибка у подтверждения
    const nine = eight + coach.password.slice(0, 1);
    await usersPage.fillEditForm({ password: eight, confirmPassword: nine });
    await usersPage.save();
    await expect(usersPage.getFieldError('Invalid input'), 'Mismatching confirmation should be rejected').toBeVisible();
    await expect(usersPage.editHeading).toBeVisible();

    // Ничего не сохранено: пароль прежний (72062 входит «старым паролем» из beforeAll)
    await usersPage.cancelEdit();
  });

  // 72062: Edit user
  test('should edit user data, role and password and sign in with the new data', async ({ page, browser }) => {
    await allure.allureId('72062');
    const usersPage = new ManageUsersPage(page);
    const coach = user!;
    const stamp = Date.now();
    const edited = { firstName: `Edited${stamp}`, lastName: 'Changed', phone: `777-${String(stamp).slice(-7)}` };
    const newPassword = `${password}Zz1`;

    // [step 1] Manage Users → выбрать юзера и нажать Edit → exp есть поля формы
    await usersPage.openEdit(await usersPage.findUser(coach.emailKey));
    for (const field of [usersPage.firstNameInput, usersPage.lastNameInput, usersPage.emailInput, usersPage.phoneInput, usersPage.roleSelect, usersPage.passwordInput, usersPage.confirmPasswordInput]) {
      await expect(field).toBeVisible();
    }
    // Email редактируется (кейс 74184 — смена email)
    await expect(usersPage.emailInput).toBeEditable();

    // [step 2-3] Поменять имя, фамилию, телефон, роль и пароль → Save
    await usersPage.fillEditForm({ ...edited, role: 'Admin', password: newPassword, confirmPassword: newPassword });
    await usersPage.save();
    // Пароль и имя меняются на сервере: дальше ориентируемся на новые значения
    password = newPassword;
    fullName = `${edited.firstName} ${edited.lastName}`;

    // [step 3.1] exp пользователь сохранился: в списке новые имя, роль, телефон (список перезагружается, пока сервер не отдаст новое)
    await usersPage.findUser(coach.emailKey, async (row) => {
      await expect(row).toContainText(fullName, { timeout: TIMEOUTS.short });
      await expect(row).toContainText('Admin', { timeout: TIMEOUTS.short });
      await expect(row).toContainText(edited.phone, { timeout: TIMEOUTS.short });
    });

    // [step 4] Зайти со старым паролем → exp неверный пароль
    await asUser(browser, email, coach.password, async (tab, signIn) => {
      await expect(signIn.errorAlert, 'Old password should be rejected').toHaveText('Invalid login credentials');
      await expect(tab).toHaveURL(/sign-in/);
    });

    // [step 5] Зайти новым паролем → exp юзер вошёл, роль поменялась (Admin видит Manage Users, Coach — нет)
    await asUser(browser, email, newPassword, async (tab) => {
      const home = new HomePage(tab);
      await expect(home.navHome, 'User should sign in with the new password').toBeVisible({ timeout: TIMEOUTS.long });
      await expect(new ManageUsersPage(tab).navManageUsers, 'Admin role should give access to Manage Users').toBeVisible();
    });
  });

  // 74184: Edit email
  test('should validate the email and change it so that the user signs in with the new one', async ({ page, browser }) => {
    await allure.allureId('74184');
    const usersPage = new ManageUsersPage(page);
    const coach = user!;
    const newEmail = mailAddress(`${coach.emailKey}b`);

    // [step 1-2] Manage User → Edit на пользователе
    await usersPage.openEdit(await usersPage.findUser(coach.emailKey));

    // [step 3] Невалидный email → exp валидация, форма не закрылась
    await usersPage.fillEditForm({ email: 'not-an-email' });
    await usersPage.save();
    await expect(usersPage.getFieldError('Invalid email'), 'Invalid email should be rejected').toBeVisible();
    await expect(usersPage.editHeading).toBeVisible();

    // [step 4] Email, который уже использует другой юзер → exp ошибка сохранения
    await usersPage.fillEditForm({ email: CREDENTIALS.usersOwner.email });
    await usersPage.save();
    await expect(usersPage.updateErrorToast, 'Email of another user should be rejected').toBeVisible({ timeout: TIMEOUTS.long });

    // [step 5] Валидный email → exp email изменён: пользователь находится по новому адресу, остальные данные сохранены
    await usersPage.fillEditForm({ email: newEmail });
    await usersPage.save();
    await usersPage.findUser(newEmail, (row) => expect(row, 'All other data should be kept').toContainText(fullName, { timeout: TIMEOUTS.short }));
    email = newEmail;

    // [step 6] Зайти по старому email → exp отказ
    await asUser(browser, coach.email, password, async (tab, signIn) => {
      await expect(signIn.errorAlert, 'Old email should not sign in').toHaveText('Invalid login credentials');
      await expect(tab).toHaveURL(/sign-in/);
    });

    // [step 7] Зайти по новому email → exp юзер вошёл
    await asUser(browser, newEmail, password, async (tab) => {
      await expect(new HomePage(tab).navHome, 'User should sign in with the new email').toBeVisible({ timeout: TIMEOUTS.long });
    });
  });

  // 72065: Deactivate
  test('should deactivate a user so that the user cannot sign in', async ({ page, browser }) => {
    await allure.allureId('72065');
    const usersPage = new ManageUsersPage(page);
    const coach = user!;

    // [step 1] Manage Users → exp таблица с юзерами
    const row = await usersPage.findUser(coach.emailKey, (r) => expect(r).toContainText(fullName, { timeout: TIMEOUTS.short }));

    // [step 2] Нажать Deactivate на пользователе → exp пометка (Deactivated)
    await usersPage.deactivateRow(row);
    await usersPage.findUser(coach.emailKey, (r) => expect(r, 'Deactivated user should be marked').toContainText('(Deactivated)', { timeout: TIMEOUTS.short }));

    // [step 3] Зайти деактивированным юзером → exp сообщение о деактивации
    await asUser(browser, email, password, async (tab, signIn) => {
      await expect(signIn.errorAlert).toHaveText('This account has been deactivated.');
      await expect(tab).toHaveURL(/sign-in/);
    });
  });

  // 72064: active organization membership
  test('should activate a deactivated user so that the user signs in again', async ({ page, browser }) => {
    await allure.allureId('72064');
    const usersPage = new ManageUsersPage(page);
    const coach = user!;

    // [pre] Пользователь деактивирован: в цепочке это сделал 72065, при запуске отдельно — деактивируем здесь (предусловие, не проверка)
    let row = await usersPage.findUser(coach.emailKey);
    if (!(await row.innerText()).includes('(Deactivated)')) {
      await usersPage.deactivateRow(row);
      row = await usersPage.findUser(coach.emailKey, (r) => expect(r).toContainText('(Deactivated)', { timeout: TIMEOUTS.short }));
    }

    // [step 1-2] Manage Users → More actions на деактивированном юзере → exp есть Activate (Deactivate нет)
    await usersPage.openRowMenu(row);
    await expect(usersPage.activateMenuItem).toBeVisible();
    await expect(usersPage.deactivateMenuItem).toBeHidden();
    await usersPage.closeRowMenu();

    // [step 3] Нажать Activate (с подтверждением) → exp юзер активен: пометка (Deactivated) исчезла
    await usersPage.activateRow(row);
    await usersPage.findUser(coach.emailKey, async (r) => {
      await expect(r).toContainText(fullName, { timeout: TIMEOUTS.short });
      await expect(r, 'Activated user should lose the mark').not.toContainText('(Deactivated)', { timeout: TIMEOUTS.short });
    });

    // [step 4] Зайти активированным юзером → exp юзер вошёл
    await asUser(browser, email, password, async (tab) => {
      await expect(new HomePage(tab).navHome, 'Activated user should sign in').toBeVisible({ timeout: TIMEOUTS.long });
    });
  });
});
