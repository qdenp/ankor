import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './base-page';
import { TIMEOUTS } from '../config';

/**
 * Page Object для Manage Users (/settings/users, ссылка "Manage Users" в меню owner).
 * Реальная структура:
 * - heading "Manage users", textbox "Search by name or email..." (поиск на сервере, по имени и email)
 * - grid: NAME / ROLE / PHONE NUMBER / GRAD YEAR / ACTION; email в строке не показывается
 * - у строки кнопки "Edit" и "More actions" → menuitem "Deactivate"
 *   → dialog "Deactivate <имя>?" ("They will lose access until you activate them again.") → "Deactivate"
 * - деактивированный остаётся в списке, к имени добавляется "(Deactivated)"
 * - пагинация по 10: "Go to next page"
 *
 * Деактивация — только под owner: owner видит пользователей только своей организации.
 */
export class ManageUsersPage extends BasePage {
  readonly heading: Locator;
  readonly searchInput: Locator;
  readonly userRows: Locator;
  readonly activeUserRows: Locator;
  readonly deactivateMenuItem: Locator;
  readonly deactivateDialog: Locator;
  readonly confirmDeactivateButton: Locator;
  readonly nextPageButton: Locator;
  readonly activateMenuItem: Locator;
  readonly activateDialog: Locator;
  readonly confirmActivateButton: Locator;
  readonly navManageUsers: Locator;

  // Форма Edit user (/settings/users/<id>/edit): после Save остаётся на форме
  readonly editHeading: Locator;
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly emailInput: Locator;
  readonly phoneInput: Locator;
  readonly roleSelect: Locator;
  readonly passwordInput: Locator;
  readonly confirmPasswordInput: Locator;
  readonly saveButton: Locator;
  readonly cancelButton: Locator;
  /** Уведомление при отказе сервера (например, email уже занят) */
  readonly updateErrorToast: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByRole('heading', { name: 'Manage users', level: 3 });
    this.searchInput = page.getByRole('textbox', { name: 'Search by name or email...' });
    // Строки пользователей — без строки заголовка таблицы
    this.userRows = page
      .getByRole('main')
      .getByRole('grid')
      .getByRole('row')
      .filter({ hasNot: page.getByRole('columnheader') });
    this.activeUserRows = this.userRows.filter({ hasNotText: '(Deactivated)' });
    this.deactivateMenuItem = page.getByRole('menuitem', { name: 'Deactivate' });
    this.deactivateDialog = page.getByRole('dialog', { name: /^Deactivate / });
    this.confirmDeactivateButton = this.deactivateDialog.getByRole('button', { name: 'Deactivate' });
    this.nextPageButton = page.getByRole('button', { name: 'Go to next page' });
    this.activateMenuItem = page.getByRole('menuitem', { name: 'Activate' });
    this.activateDialog = page.getByRole('dialog', { name: /^Activate / });
    this.confirmActivateButton = this.activateDialog.getByRole('button', { name: 'Activate' });
    this.navManageUsers = page.getByRole('link', { name: 'Manage Users', exact: true });

    this.editHeading = page.getByRole('heading', { name: 'Edit User', level: 3 });
    this.firstNameInput = page.getByRole('textbox', { name: 'First name' });
    this.lastNameInput = page.getByRole('textbox', { name: 'Last name' });
    this.emailInput = page.getByRole('textbox', { name: 'Email' });
    this.phoneInput = page.getByRole('textbox', { name: 'Phone' });
    this.roleSelect = page.getByRole('combobox', { name: 'Role' });
    this.passwordInput = page.getByRole('textbox', { name: 'Password', exact: true });
    this.confirmPasswordInput = page.getByRole('textbox', { name: 'Confirm password' });
    this.saveButton = page.getByRole('button', { name: 'Save' });
    this.cancelButton = page.getByRole('button', { name: 'Cancel' });
    this.updateErrorToast = page.getByText('Error updating user');
  }

  /** Заголовок колонки таблицы (Name, Role, Phone Number, Grad Year, Action) */
  getColumnHeader(name: string): Locator {
    return this.page.getByRole('columnheader', { name, exact: true });
  }

  /** Подпись ошибки под полем формы (по точному тексту) */
  getFieldError(text: string): Locator {
    return this.page.getByText(text, { exact: true });
  }

  /** Ячейка роли в строке пользователя: точное совпадение, иначе «Owner» нашлось бы и в имени «Logout Admin» */
  getRoleCell(row: Locator, role: string): Locator {
    return row.getByRole('gridcell', { name: role, exact: true });
  }

  async goto(): Promise<void> {
    await this.page.goto('/settings/users');
    await expect(this.heading).toBeVisible({ timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Поиск на сервере: после ввода список перезагружается */
  async search(text: string): Promise<void> {
    await this.searchInput.fill(text);
    await this.waitForLoading();
  }

  /** Деактивировать пользователя в строке: More actions → Deactivate → подтвердить */
  async deactivateRow(row: Locator): Promise<void> {
    await row.getByRole('button', { name: 'More actions' }).click();
    await this.deactivateMenuItem.click();
    await this.confirmDeactivateButton.click();
    await expect(this.deactivateDialog).toBeHidden({ timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /**
   * Найти пользователя по email (или общей части email): свежесозданный пользователь появляется в серверном поиске
   * не сразу, а страница запоминает пустой результат запроса до перезагрузки — поэтому каждая попытка открывает список заново.
   * Возвращает строку найденного пользователя (активного или деактивированного).
   * check — проверка содержимого строки (например, новое имя после Save): выполняется внутри тех же повторов, так что
   * устаревший ответ сервера после сохранения или деактивации лечится перезагрузкой, а не падением.
   */
  async findUser(emailPart: string, check?: (row: Locator) => Promise<void>): Promise<Locator> {
    await expect(async () => {
      await this.goto();
      await this.search(emailPart);
      await expect(this.userRows, `Exactly one user should match ${emailPart}`).toHaveCount(1, { timeout: TIMEOUTS.short });
      if (check) await check(this.userRows.first());
    }).toPass({ timeout: TIMEOUTS.long * 2, intervals: [1000, 2000, 3000] });
    return this.userRows.first();
  }

  /** Открыть форму Edit пользователя из строки */
  async openEdit(row: Locator): Promise<void> {
    await row.getByRole('button', { name: 'Edit', exact: true }).click();
    await expect(this.editHeading).toBeVisible({ timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Выбрать роль в форме Edit (Owner / Admin / Coach) */
  async selectRole(role: string): Promise<void> {
    await this.roleSelect.click();
    await this.selectOption(role);
  }

  /** Выйти из формы Edit без сохранения (Cancel): ждёт закрытия формы и списка */
  async cancelEdit(): Promise<void> {
    await this.cancelButton.click();
    await expect(this.editHeading).toBeHidden({ timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Заполнить форму Edit: только переданные поля; пароль вводится вместе с подтверждением */
  async fillEditForm(params: { firstName?: string; lastName?: string; email?: string; phone?: string; role?: string; password?: string; confirmPassword?: string }): Promise<void> {
    if (params.firstName !== undefined) await this.firstNameInput.fill(params.firstName);
    if (params.lastName !== undefined) await this.lastNameInput.fill(params.lastName);
    if (params.email !== undefined) await this.emailInput.fill(params.email);
    if (params.phone !== undefined) await this.phoneInput.fill(params.phone);
    if (params.role !== undefined) await this.selectRole(params.role);
    if (params.password !== undefined) await this.passwordInput.fill(params.password);
    if (params.confirmPassword !== undefined) await this.confirmPasswordInput.fill(params.confirmPassword);
  }

  /** Нажать Save: форма остаётся открытой (результат — в списке, ошибки — под полями или в уведомлении) */
  async save(): Promise<void> {
    await this.saveButton.click();
    await this.waitForLoading();
  }

  /** Открыть меню действий строки: ждёт пункт Activate или Deactivate */
  async openRowMenu(row: Locator): Promise<void> {
    await row.getByRole('button', { name: 'More actions' }).click();
    await expect(this.deactivateMenuItem.or(this.activateMenuItem)).toBeVisible();
  }

  /** Закрыть меню действий строки без выбора пункта */
  async closeRowMenu(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await expect(this.deactivateMenuItem.or(this.activateMenuItem)).toBeHidden();
  }

  /** Активировать деактивированного пользователя: More actions → Activate → подтвердить в диалоге */
  async activateRow(row: Locator): Promise<void> {
    await row.getByRole('button', { name: 'More actions' }).click();
    await this.activateMenuItem.click();
    await this.confirmActivateButton.click();
    await expect(this.activateDialog).toBeHidden({ timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Деактивировать одного пользователя по точному email (email уникален: поиск находит ровно его) */
  async deactivateUserByEmail(email: string): Promise<void> {
    await this.search(email);
    await expect(this.activeUserRows, `Exactly one active user should match ${email}`).toHaveCount(1, { timeout: TIMEOUTS.long });
    await this.deactivateRow(this.activeUserRows.first());
  }
}
