import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { ParentPage } from '../../pages/parent-page';
import { SignInPage } from '../../pages/sign-in-page';
import { HomePage } from '../../pages/home-page';
import { CREDENTIALS, PEOPLE, TIMEOUTS, tempEmail } from '../../config';
import { forgetEntity, recallEntity, rememberEntity } from '../../helpers/test-data-store';
import { deactivateCreatedUser } from '../../helpers/deactivate-user';
import { openSession } from '../../helpers/session';

/**
 * 07 — Parents CRUD для Owner role.
 * Owner tests run sequentially within the role.
 */
test.describe('Owner Parent Tests', () => {
  test.describe.configure({ mode: 'serial' });

  /**
   * Родитель, созданный в первом тесте. Второй тест редактирует именно его.
   * Уникальное имя нужно, потому что поиск в таблице Parents работает только по имени, не по email.
   */
  // Родителя создаёт только 71252; edit берёт его из хранилища — и из прошлого прогона (REVIEW-PLAN 3.12)
  type Parent = { firstName: string; email: string };
  // Родитель, созданный ЭТИМ прогоном: после edit деактивируется, чтобы тестовые родители не копились (3.11)
  let createdThisRunEmail: string | undefined;

  test.afterAll(async ({ browser }, testInfo) => {
    if (!createdThisRunEmail) return;
    await deactivateCreatedUser(browser, testInfo.project.use.baseURL, createdThisRunEmail);
    forgetEntity('owner', 'parent');
  });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersOwner');
  });

  /** @TC-71252 Create parent from add manual */
  test('should validate empty form, create parent and login as parent', async ({ page, browser, baseURL }) => {
    await allure.allureId('71252');
    const parentPage = new ParentPage(page);
    const timestamp = Date.now();
    const parent = {
      firstName: `TestParent${timestamp}`,
      email: tempEmail('parent', timestamp), // +temp- — маркер для чистки (AGENTS.md §9)
      // Общий пароль тестовых аккаунтов — из .env, не из кода
      password: CREDENTIALS.parent.password,
    };

    // --- Шаг 1-3: пустая форма → валидация ---
    await parentPage.goto();
    await parentPage.clickNewParent();

    // Нажать Create без заполнения → форма должна остаться открытой
    await parentPage.clickCreateInDialog();
    await expect(parentPage.newParentHeading).toBeVisible();

    // --- Шаг 4-5: заполнить и создать ---
    await parentPage.fillParentForm({
      firstName: parent.firstName,
      lastName: 'User',
      email: parent.email,
      password: parent.password,
      confirmPassword: parent.password,
    });
    await parentPage.selectRelationship('Mother');
    await parentPage.selectAthlete(PEOPLE.usersAthlete.name);
    // Create → диалог закрылся → список загрузился
    await parentPage.submitNewParent();

    // Родитель в списке (search ищет по имени, не по email)
    await parentPage.search(parent.firstName);
    await expect(parentPage.getParentRow(parent.firstName)).toBeVisible({ timeout: TIMEOUTS.long });
    rememberEntity('owner', 'parent', { firstName: parent.firstName, email: parent.email });
    createdThisRunEmail = parent.email;

    // --- Шаг 6-8: логин как созданный parent ---
    // В отдельном контексте браузера: сессия owner в основном контексте не трогается,
    // logout owner не нужен (он отзывает токен owner на сервере для всех следующих тестов).
    const parentContext = await browser.newContext({ baseURL });
    try {
      const parentTab = await parentContext.newPage();
      const signInPage = new SignInPage(parentTab);
      const parentHome = new HomePage(parentTab);

      await signInPage.goto();
      await signInPage.login(parent.email, parent.password);

      // Вошли (есть меню) и именно как parent: дашборд родителя, без карточек owner
      await expect(parentHome.navHome, 'New parent should be logged in').toBeVisible({ timeout: TIMEOUTS.long });
      await expect(parentHome.sessionSummaryHeading, 'Parent dashboard should be shown').toBeVisible({ timeout: TIMEOUTS.long });
      await expect(parentHome.totalAthletesCard, 'Owner dashboard cards should not be shown').toBeHidden();
    } finally {
      await parentContext.close();
    }
  });

  /** @TC-71256 Edit parent */
  test('should edit parent and verify changes', async ({ page }) => {
    await allure.allureId('71256');
    const parent = recallEntity<Parent>('owner', 'parent', 'should validate empty form, create parent and login as parent');
    const parentPage = new ParentPage(page);

    // --- Шаг 1-2: найти созданного parent по уникальному имени ---
    await parentPage.goto();
    await parentPage.search(parent.firstName);
    await expect(parentPage.getParentRow(parent.firstName)).toBeVisible({ timeout: TIMEOUTS.long });

    // --- Шаг 3: открыть edit ---
    await parentPage.openEditParent(parent.firstName);

    // --- Шаг 4-5: отредактировать и сохранить ---
    // Новое имя тоже уникально, иначе проверка найдёт родителей, отредактированных прошлыми прогонами
    const newFirstName = `Edited${parent.firstName}`;
    await parentPage.editParent({
      firstName: newFirstName,
      lastName: 'EditedUser',
    });

    // Сохранение прошло → heading списка виден
    await expect(parentPage.heading).toBeVisible({ timeout: TIMEOUTS.long });

    // --- Шаг 6: проверить что информация обновилась ---
    await parentPage.search(newFirstName);
    await expect(parentPage.getParentRow(newFirstName)).toBeVisible({ timeout: TIMEOUTS.long });
    // Имя изменилось — следующий прогон ищет родителя по новому имени
    rememberEntity('owner', 'parent', { ...parent, firstName: newFirstName });
  });
});

/**
 * Валидация формы New Parent и родитель с двумя атлетами. Кейсы называют кнопку «Next», в приложении «Create».
 */
test.describe('Owner Parent Form Validation', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersOwner');
  });

  const validParent = () => ({
    firstName: 'Validation',
    lastName: 'Parent',
    email: tempEmail('parent'),
    password: CREDENTIALS.parent.password,
    confirmPassword: CREDENTIALS.parent.password,
  });

  /**
   * 71258 Parent check email: невалидный email → поле подсвечено, родитель не создан.
   * TODO(71258): в кейсе текст не задан; в приложении «Invalid email» — проверяем его.
   */
  test('owner cannot add a parent with an invalid email', async ({ page }) => {
    await allure.allureId('71258');
    const parentPage = new ParentPage(page);

    // [step 1-2] Parents → New parent; валидные данные
    await parentPage.goto();
    await parentPage.clickNewParent();
    await parentPage.fillParentForm({ ...validParent(), email: 'not-an-email' });
    await parentPage.selectRelationship('Mother');
    await parentPage.selectAthlete(PEOPLE.usersAthlete.name);

    // [step 3] невалидный email → валидация
    await parentPage.clickCreateInDialog();
    await expect(parentPage.getMessage('Invalid email'), 'The invalid email should be reported').toBeVisible();
    await expect(parentPage.emailInput, 'The email field should be flagged').toHaveAttribute('aria-invalid', 'true');
    await expect(parentPage.newParentHeading, 'The form should stay open').toBeVisible();
  });

  /**
   * 71255 Пароль: короче 8 символов; пароль и подтверждение не совпадают.
   * TODO(71255): тексты в приложении «String must contain at least 8 character(s)» и «Invalid input» (в кейсе «Password must be at least 8 characters long.» и
   * «Passwords do not match.») — проверяем aria-invalid; тексты поправит задача по уведомлениям.
   */
  test('owner cannot add a parent with a short password or a mismatching confirmation', async ({ page }) => {
    await allure.allureId('71255');
    const parentPage = new ParentPage(page);

    // [step 1-2] New parent; все поля верные, кроме пароля короче 8 символов
    const shortPassword = CREDENTIALS.parent.password.slice(0, 5); // короче 8 символов
    await parentPage.goto();
    await parentPage.clickNewParent();
    await parentPage.fillParentForm({ ...validParent(), password: shortPassword, confirmPassword: shortPassword });
    await parentPage.selectRelationship('Mother');
    await parentPage.selectAthlete(PEOPLE.usersAthlete.name);

    // [step 3] Create → поле Password подсвечено
    await parentPage.clickCreateInDialog();
    await expect(parentPage.passwordInput, 'A password shorter than 8 characters should be flagged').toHaveAttribute('aria-invalid', 'true');
    await expect(parentPage.newParentHeading, 'The form should stay open').toBeVisible();

    // [step 4-6] пароль 8 символов, подтверждение 9 → Confirm password подсвечено
    await parentPage.passwordInput.fill('Valid123');
    await parentPage.confirmPasswordInput.fill('Valid1234');
    await parentPage.clickCreateInDialog();
    await expect(parentPage.confirmPasswordInput, 'A mismatching confirmation should be flagged').toHaveAttribute('aria-invalid', 'true');
    await expect(parentPage.newParentHeading, 'The form should stay open').toBeVisible();
  });

  /** 71254 Родитель с двумя атлетами: обязательные поля, создание, родитель у обоих атлетов, вход родителем */
  test('owner creates a parent with two athletes who both get the parent', async ({ page, browser, baseURL }) => {
    await allure.allureId('71254');
    test.setTimeout(TIMEOUTS.long * 8);
    const parentPage = new ParentPage(page);
    const parent = validParent();
    let created = false;

    try {
      // [step 1-3] Parents → New parent, Create без данных → обязательные поля подсвечены
      await parentPage.goto();
      await parentPage.clickNewParent();
      await parentPage.clickCreateInDialog();
      for (const field of [parentPage.firstNameInput, parentPage.lastNameInput, parentPage.emailInput, parentPage.passwordInput, parentPage.confirmPasswordInput]) {
        await expect(field, 'A required field should be flagged').toHaveAttribute('aria-invalid', 'true');
      }
      await expect(parentPage.relationshipSelect, 'Relationship is required').toHaveAttribute('aria-invalid', 'true');
      await expect(parentPage.athleteSelect, 'At least one athlete is required').toHaveAttribute('aria-invalid', 'true');

      // [step 4-6] заполнить, выбрать двух атлетов, сохранить
      await parentPage.fillParentForm(parent);
      await parentPage.selectRelationship('Mother');
      await parentPage.selectAthlete(PEOPLE.usersSiblingOne.name);
      await parentPage.selectAthlete(PEOPLE.usersSiblingTwo.name);
      created = true;
      await parentPage.submitNewParent();
      await parentPage.search(parent.firstName);
      await expect(parentPage.getParentRow(parent.firstName), 'Parent should be registered').toBeVisible({ timeout: TIMEOUTS.long });

      // [step 6.2, 7] вход родителем: роль и права родителя; Session Summary на каждого привязанного атлета —
      // два блока значат, что родитель появился у обоих (на странице атлета виден только первый родитель, а деактивированные от прошлых прогонов остаются привязанными)
      const { context, tab } = await openSession(browser, baseURL, { email: parent.email, password: parent.password });
      try {
        const parentHome = new HomePage(tab);
        // дашборд родителя показывает Session Summary на каждого атлета: два блока — оба атлета видны родителю
        await expect(parentHome.sessionSummaryHeading, 'Parent dashboard should show both athletes').toHaveCount(2, { timeout: TIMEOUTS.long });
        await expect(parentHome.totalAthletesCard, 'Owner dashboard cards should not be shown').toBeHidden();
      } finally {
        await context.close();
      }
    } finally {
      if (created) await deactivateCreatedUser(browser, baseURL, parent.email);
    }
  });
});