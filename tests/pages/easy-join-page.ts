import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './base-page';
import { PAGES, TIMEOUTS } from '../config';

/**
 * Page Object для Easy Join Codes (/easy-join-codes): список join-кодов, форма New Join Code, удаление кода.
 * Код — UUID, он виден в строке под названием команды; строку кода ищем по нему (команда у кодов может совпадать).
 */
export class EasyJoinPage extends BasePage {
  readonly heading: Locator;
  readonly codesCount: Locator;
  readonly newJoinCodeButton: Locator;
  readonly searchInput: Locator;
  readonly emptyState: Locator;
  readonly rows: Locator;

  // Форма New Join Code
  readonly newJoinCodeHeading: Locator;
  readonly teamSelect: Locator;
  readonly maxUsesInput: Locator;
  readonly expiresAtInput: Locator;
  readonly createButton: Locator;
  readonly cancelButton: Locator;

  // Удаление
  readonly deleteMenuItem: Locator;
  readonly deleteDialog: Locator;

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Easy Join Codes', level: 3 });
    this.codesCount = page.getByRole('heading', { level: 6 }).filter({ hasText: /^\(\d+\)$/ });
    // На пустом списке появляется вторая такая же кнопка
    this.newJoinCodeButton = page.getByRole('button', { name: 'New join code' }).first();
    this.searchInput = page.getByRole('textbox', { name: /Search by code/ });
    this.emptyState = page.getByText('No Join Codes yet');
    // Строки данных; строка заголовков — columnheader
    this.rows = page.getByRole('row').filter({ has: page.getByRole('gridcell') });

    this.newJoinCodeHeading = page.getByRole('heading', { name: 'New Join Code', level: 3 });
    this.teamSelect = page.getByRole('combobox', { name: 'Team' });
    this.maxUsesInput = page.getByRole('spinbutton', { name: 'Max uses' });
    this.expiresAtInput = page.getByRole('textbox', { name: /^Expires at/ });
    this.createButton = page.getByRole('button', { name: 'Create' });
    this.cancelButton = page.getByRole('button', { name: 'Cancel' });

    this.deleteMenuItem = page.getByRole('menuitem', { name: 'Delete' });
    this.deleteDialog = page.getByRole('dialog');
  }

  async goto(): Promise<void> {
    await super.goto(PAGES.easyJoin);
    await expect(this.heading).toBeVisible();
    await this.waitForLoading();
  }

  /** Строка кода по самому коду (UUID) */
  getRow(code: string): Locator {
    return this.rows.filter({ hasText: code });
  }

  /** Коды, показанные в списке (UUID из текста строк) */
  private async getCodes(counter?: string): Promise<string[]> {
    const all = (await this.rows.allInnerTexts()).filter((text) => !counter || text.includes(counter));
    return all.map((text) => text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/)?.[0]).filter((code): code is string => !!code);
  }

  /** Открыть форму New Join Code и дождаться списка команд */
  async openNewJoinCodeForm(): Promise<void> {
    await this.newJoinCodeButton.click();
    await expect(this.newJoinCodeHeading).toBeVisible();
    await expect(this.teamSelect).toBeEnabled({ timeout: TIMEOUTS.long });
  }

  /** Открыть выпадающий список команд формы New Join Code */
  async openTeamOptions(): Promise<void> {
    await this.teamSelect.click();
  }

  /** Команда в списке выбора формы New Join Code (по подстроке имени) */
  getTeamOption(name: string): Locator {
    return this.page.getByRole('option', { name });
  }

  /** Заполнить форму New Join Code (поля, которые не заданы, остаются со значениями по умолчанию) */
  async fillJoinCodeForm(params: { team: string; maxUses?: number; expiresAt?: string }): Promise<void> {
    await expect(this.teamSelect).toBeEnabled({ timeout: TIMEOUTS.long });
    await this.teamSelect.click();
    await this.page.getByRole('option', { name: params.team }).click();
    if (params.maxUses !== undefined) await this.maxUsesInput.fill(String(params.maxUses));
    // Поле datetime-local: «2020-01-01T00:00»; прошедшая дата создаёт сразу просроченный код
    if (params.expiresAt) await this.expiresAtInput.fill(params.expiresAt);
  }

  /**
   * Создать код и вернуть его: новый UUID в списке — тот, которого не было до создания. Параллельные группы создают коды
   * в той же организации, поэтому новый код ищем среди строк с «0 / maxUses» — группы берут разные maxUses (03-signup: 5 и 6, 14-easy-join: 7).
   */
  async createJoinCode(params: { team: string; maxUses?: number; expiresAt?: string }): Promise<string> {
    const counter = params.maxUses === undefined ? undefined : `0 / ${params.maxUses}`;
    const before = await this.getCodes();
    await this.newJoinCodeButton.click();
    await expect(this.newJoinCodeHeading).toBeVisible();
    await this.fillJoinCodeForm(params);
    await this.createButton.click();
    await expect(this.newJoinCodeHeading).toBeHidden({ timeout: TIMEOUTS.long });
    await this.waitForLoading();
    let created = '';
    await expect
      .poll(async () => {
        const added = (await this.getCodes(counter)).filter((code) => !before.includes(code));
        created = added[0] ?? '';
        return added.length;
      }, { message: 'A new join code should appear in the list', timeout: TIMEOUTS.long })
      .toBe(1);
    return created;
  }

  /**
   * Код команды из списка по пометке в строке («Expired», «1 / 1»); null, если такого нет. Страница списка уже открыта.
   * Список грузится после перехода, поэтому ждём окончания загрузки (waitForLoading в goto)
   */
  async findCode(team: string, marker: string | RegExp): Promise<string | null> {
    // Пометку ищем в видимом тексте строки (innerText): hasText с регулярным выражением работает по textContent без пробелов между ячейками
    const texts = (await this.rows.filter({ hasText: team }).allInnerTexts()).filter((text) => (typeof marker === 'string' ? text.includes(marker) : marker.test(text)));
    return texts[0]?.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/)?.[0] ?? null;
  }

  /** Открыть список и удалить код (для уборки в finally) */
  async removeJoinCode(code: string): Promise<void> {
    await this.goto();
    await this.deleteJoinCode(code);
  }

  /** Кнопка Copy code в строке кода */
  getCopyButton(code: string): Locator {
    return this.getRow(code).getByRole('button', { name: 'Copy code' });
  }

  /** Текст буфера обмена страницы (нужны разрешения clipboard-read/clipboard-write у контекста) */
  async readClipboard(): Promise<string> {
    return this.page.evaluate(() => navigator.clipboard.readText());
  }

  /** Открыть окно подтверждения удаления из меню More actions строки (без подтверждения) */
  async openDeleteDialog(code: string): Promise<void> {
    await this.getRow(code).getByRole('button', { name: 'More actions' }).click();
    await this.deleteMenuItem.click();
    await expect(this.deleteDialog).toBeVisible();
  }

  /** Подтвердить удаление в открытом окне */
  async confirmDelete(): Promise<void> {
    await this.deleteDialog.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(this.deleteDialog).toBeHidden({ timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Удалить код через меню More actions строки */
  async deleteJoinCode(code: string): Promise<void> {
    await this.openDeleteDialog(code);
    await this.confirmDelete();
  }
}
