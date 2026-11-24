import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './base-page';
import { TIMEOUTS } from '../config';

/**
 * Page Object для страницы Organization Profile.
 * Поддерживает: View, Edit (Owner, SysAdmin), List (SysAdmin).
 * Навигация через левое меню (Organization Profile / Organizations).
 */
export class OrganizationPage extends BasePage {
  readonly sidebarOrgLink: Locator;
  readonly orgListLink: Locator;
  readonly editButton: Locator;
  readonly nameInput: Locator;
  readonly saveButton: Locator;
  readonly cancelButton: Locator;
  readonly searchInput: Locator;
  readonly orgRows: Locator;
  readonly firstDataRow: Locator;
  /** Строки данных таблицы организаций (без строки заголовков) */
  readonly orgDataRows: Locator;
  /** Заголовок списка организаций у SysAdmin */
  readonly manageHeading: Locator;
  /** Пункт Edit в меню действий строки организации */
  readonly rowEditMenuItem: Locator;

  constructor(page: Page) {
    super(page);

    // Sidebar links
    this.sidebarOrgLink = page.getByRole('link', { name: 'Organization Profile' });
    this.orgListLink = page.getByRole('link', { name: 'Organizations' }).first();

    // Form elements - multiple fallback strategies
    this.editButton = page.getByRole('button', { name: 'Edit' }).first();
    this.nameInput = page.getByLabel('Organization name').or(page.getByRole('textbox', { name: 'Organization name' })).or(page.locator('input[name="name"]').first());
    this.saveButton = page.getByRole('button', { name: 'Save' }).first();
    this.cancelButton = page.getByRole('button', { name: 'Cancel' }).first();

    // Search & list
    this.searchInput = page.getByRole('textbox', { name: /search/i });
    // MUI DataGrid rows
    this.orgRows = page.getByRole('row');
    this.firstDataRow = page.locator('[role="row"][data-rowindex="0"]').first();
    this.orgDataRows = page.getByRole('rowgroup').getByRole('row');
    this.manageHeading = page.getByRole('heading', { name: 'Manage organizations' });
    this.rowEditMenuItem = page.getByRole('menuitem', { name: 'Edit' });
  }

  /** Ячейка колонки строки; CSS по data-field — у ячеек DataGrid имя по значению, а не по столбцу */
  getOrgCell(
    row: Locator,
    field: 'name' | 'sport_name' | 'owner' | 'teams_count' | 'athletes_count' | 'coaches_count',
  ): Locator {
    return row.locator(`[role="gridcell"][data-field="${field}"]`);
  }

  /** Переход на страницу Organization Profile через левое меню */
  async goto(): Promise<void> {
    // Use direct URL for reliability
    await this.page.goto('/settings/organization', { waitUntil: 'domcontentloaded' });
    await this.waitForLoading();
    // Wait for edit button to be visible (profile view has edit button)
    await expect(this.editButton).toBeVisible({ timeout: TIMEOUTS.long });
  }

  /** Переход на список организаций (SysAdmin) */
  async gotoOrganizationsList(): Promise<void> {
    await this.page.goto('/settings/organization', { waitUntil: 'domcontentloaded' });
    await this.waitForLoading();
  }

  /**
   * Сделать организацию текущей (SysAdmin): Manage organizations → строка по email админа → Open.
   * Выбор хранится в браузере (в свежем браузере снова основная организация), поэтому возвращать его не нужно.
   * Возвращает название открытой организации — по нему тест проверяет сайдбар (currentOrganization).
   */
  async openOrganization(adminEmail: string): Promise<string> {
    await this.gotoOrganizationsList();
    return this.openOrganizationInList(adminEmail);
  }

  /** Плашка текущей организации в сайдбаре → Manage organizations */
  async openManageOrganizationsFromSidebar(): Promise<void> {
    await this.currentOrganization.click();
    await expect(this.page).toHaveURL(/\/settings\/organization$/, { timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Open у организации в уже открытом списке Manage organizations (строка — по email админа); возвращает название организации */
  async openOrganizationInList(adminEmail: string): Promise<string> {
    await this.search(adminEmail);
    const row = this.getOrgRowByEmail(adminEmail);
    await expect(row).toBeVisible({ timeout: TIMEOUTS.long });
    const orgName = await this.getOrgNameFromRow(row);
    await row.getByRole('button', { name: 'Open', exact: true }).click();
    // Без ожидания Home следующий переход обгоняет применение выбора организации
    await expect(this.page).toHaveURL(/\/$/, { timeout: TIMEOUTS.long });
    await this.waitForLoading();
    return orgName;
  }

  /** Открыть меню действий строки организации; ждёт пункт Edit (rowEditMenuItem) */
  async openRowMenu(row: Locator): Promise<void> {
    await row.getByRole('button', { name: 'More actions' }).click();
    await expect(this.rowEditMenuItem).toBeVisible();
  }

  /** Закрыть меню действий строки без выбора пункта */
  async closeRowMenu(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await expect(this.rowEditMenuItem).toBeHidden();
  }

  /** Нажать Edit */
  async clickEdit(): Promise<void> {
    await expect(this.editButton).toBeVisible({ timeout: TIMEOUTS.long * 2 });
    await this.editButton.click();
    await expect(this.nameInput).toBeVisible();
  }

  /** Заполнить форму организации */
  async fillOrgForm(params: { name: string }): Promise<void> {
    await expect(this.nameInput).toBeVisible();
    await this.nameInput.fill(params.name);
  }

  /** Сохранить изменения */
  async save(): Promise<void> {
    await this.saveButton.click();
    // Ждем исчезновения спиннеров загрузки после сохранения
    await this.waitForLoading();
  }

  /** Отменить редактирование */
  async cancel(): Promise<void> {
    await this.cancelButton.click();
  }

  /** Wait for DataGrid first data row to be visible (after navigation or search) */
  async waitForDataGridLoaded(): Promise<void> {
    await expect(this.firstDataRow).toBeVisible({ timeout: TIMEOUTS.long });
  }

  /** Поиск по имени (клиентская фильтрация, Enter не нужен) */
  async search(text: string): Promise<void> {
    await this.searchInput.click();
    await this.searchInput.fill(text);
  }

  /** Получить строку организации по имени (robust search for MUI DataGrid) */
  getOrgRow(name: string): Locator {
    // Use DataGrid row with name column matching - use first cell text for exact match
    const nameCell = this.page.locator('[role="gridcell"][data-field="name"]').filter({ hasText: name }).first();
    return nameCell.locator('..'); // parent row
  }

  /** Получить строку организации по email (для надёжной идентификации) */
  getOrgRowByEmail(email: string): Locator {
    // Email находится в колонке Admin, ищем по тексту во всей строке
    return this.page.locator('[role="row"]').filter({ hasText: email }).first();
  }

  /** Получить имя организации из строки таблицы */
  async getOrgNameFromRow(row: Locator): Promise<string> {
    const nameCell = row.locator('[role="gridcell"][data-field="name"]');
    return (await nameCell.textContent()) ?? '';
  }

  /** Кликнуть Edit на строке DataGrid (через More actions menu) */
  async clickEditOnRow(row: Locator): Promise<void> {
    const moreActions = row.getByRole('button', { name: 'More actions' });
    await expect(moreActions).toBeVisible();
    await moreActions.click();
    await this.page.getByRole('menuitem', { name: 'Edit' }).click();
  }

  /** Проверка что страница загружена (heading visible) */
  async expectPageLoaded(): Promise<void> {
    await expect(this.page.locator('h1, h2, h3').first()).toBeVisible();
  }
}
