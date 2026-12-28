import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './base-page';
import { TIMEOUTS } from '../config';

/**
 * Page Object для страницы Drills (Библиотека дриллов).
 * Навигация через левое меню (Drills).
 * Поддерживает: Create, View, Edit, Delete.
 */
export class DrillPage extends BasePage {
  readonly heading: Locator;
  readonly newDrillButton: Locator;
  readonly searchInput: Locator;
  // Фильтры списка: возраст и число игроков — по одному числу; Segment и Skills — те же combobox, что в форме
  readonly ageFilterInput: Locator;
  readonly playersFilterInput: Locator;
  /** Счётчик результатов в заголовке: «(377)» — число drills с учётом поиска и фильтров */
  readonly resultCount: Locator;
  readonly cards: Locator;
  /** Содержимое страницы: на экране View значения Players, Ages, Duration и т. п. идут без отдельных ролей */
  readonly main: Locator;
  /** Фильтра Level на экране нет (кейс 71836 это проверяет) */
  readonly levelFilter: Locator;
  readonly nextPageButton: Locator;
  readonly createButton: Locator;

  // Form fields
  readonly nameInput: Locator;
  readonly descriptionInput: Locator;
  readonly segmentSelect: Locator;
  readonly durationInput: Locator;
  readonly minPlayersInput: Locator;
  readonly maxPlayersInput: Locator;
  readonly minAgeInput: Locator;
  readonly maxAgeInput: Locator;
  readonly youtubeUrlInput: Locator;
  readonly visibilitySelect: Locator;

  // Skill mapping
  readonly skillsSelect: Locator;

  // Table
  readonly tableRows: Locator;

  /** YouTube iframe на detail странице дрила */
  readonly youtubeIframe: Locator;

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Drills' }).or(
      page.getByRole('heading', { name: 'Create drill' }).or(
        page.getByRole('heading', { name: 'Edit drill' })
      )
    );
    // На пустом списке есть вторая такая же кнопка (пустое состояние) — берём первую
    this.newDrillButton = page.getByRole('button', { name: 'Create drill' }).or(
      page.getByRole('button', { name: 'New drill' })
    ).first();
    this.createButton = page.getByRole('button', { name: 'Create' }).or(
      page.getByRole('button', { name: 'Save' })
    );

    this.searchInput = page.getByRole('textbox', { name: 'Search drills' });
    this.ageFilterInput = page.getByRole('spinbutton', { name: 'Age', exact: true });
    this.playersFilterInput = page.getByRole('spinbutton', { name: 'Players', exact: true });
    this.resultCount = page.getByText(/^\(\d+\)$/);
    this.cards = page.getByRole('article');
    this.main = page.getByRole('main');
    this.levelFilter = page.getByRole('combobox', { name: 'Level' });
    this.nextPageButton = page.getByRole('button', { name: 'Go to next page' });

    // Form fields — duration/players/age are spinbuttons, not textboxes
    this.nameInput = page.getByRole('textbox', { name: 'Drill name' });
    this.descriptionInput = page.getByRole('textbox', { name: 'Description' });
    this.segmentSelect = page.getByRole('combobox', { name: 'Segment' });
    this.durationInput = page.getByRole('spinbutton', { name: 'Duration' });
    this.minPlayersInput = page.getByRole('spinbutton', { name: 'Min players' });
    this.maxPlayersInput = page.getByRole('spinbutton', { name: 'Max players' });
    this.minAgeInput = page.getByRole('spinbutton', { name: 'Min age' });
    this.maxAgeInput = page.getByRole('spinbutton', { name: 'Max age' });
    this.youtubeUrlInput = page.getByRole('textbox', { name: 'YouTube URL' });
    this.visibilitySelect = page.getByRole('combobox', { name: /visibility/i });

    // Skill mapping
    this.skillsSelect = page.getByRole('combobox', { name: 'Skills' });
    // Table
    this.tableRows = page.getByRole('row');

    // YouTube iframe — getByRole не подходит, у iframe нет доступного имени (aria-label/title)
    // CSS селектор оправдан по AGENTS.md §4: iframe без доступного имени
    this.youtubeIframe = page.locator('iframe');
  }

  /** Переход на страницу Drills через левое меню */
  async goto(): Promise<void> {
    const drillNav = this.page.getByRole('link', { name: /drills|Drills/i, exact: false });
    await drillNav.click();
    await expect(this.heading).toBeVisible();
    await this.waitForLoading();
  }

  /** Нажатие кнопки Create drill */
  async clickNewDrill(): Promise<void> {
    await this.newDrillButton.click();
    await expect(this.nameInput).toBeVisible();
  }

  /** Поиск по названию (клиентская фильтрация, Enter не нужен) */
  async search(text: string): Promise<void> {
    await this.searchInput.click();
    await this.searchInput.fill(text);
  }

  /** Выбрать сегмент в фильтре списка (после выбора список перезагружается) */
  async filterBySegment(segment: string): Promise<void> {
    await this.segmentSelect.click();
    await this.page.getByRole('option', { name: segment, exact: true }).click();
  }

  /** Выбрать навык в фильтре списка */
  async filterBySkill(skillName: string): Promise<void> {
    await this.skillsSelect.click();
    await this.page.getByRole('option', { name: skillName, exact: true }).click();
  }

  /** Название (aria-label) первой карточки списка: по нему видно, что страница сменилась */
  async getFirstCardName(): Promise<string | null> {
    return this.cards.first().getAttribute('aria-label');
  }

  /** Число drills из заголовка списка: «(377)» → 377 */
  async getResultCount(): Promise<number> {
    // Счётчик читаем, когда список уже показан: пока он грузится, в заголовке может быть 0 или прежнее число
    await expect(this.cards.first()).toBeVisible({ timeout: TIMEOUTS.long });
    const text = await this.resultCount.first().innerText();
    return Number(text.replace(/\D/g, ''));
  }

  /** Кнопка страницы пагинации по номеру (у текущей страницы название «page N», у остальных «Go to page N») */
  getPageButton(page: number): Locator {
    return this.page.getByRole('button', { name: new RegExp(`^(Go to )?page ${page}$`) });
  }

  /** Заполнение имени дрила */
  async fillName(name: string): Promise<void> {
    await this.nameInput.fill(name);
  }

  /** Заполнение описания */
  async fillDescription(description: string): Promise<void> {
    await this.descriptionInput.fill(description);
  }

  /** Выбор сегмента */
  async selectSegment(segment: string): Promise<void> {
    await this.segmentSelect.click();
    // Segment dropdown uses listbox with option elements
    const segmentOption = this.page.getByRole('option', { name: segment, exact: true }).first();
    await expect(segmentOption).toBeVisible();
    await segmentOption.click();
  }

  /** Заполнение duration */
  async fillDuration(duration: string): Promise<void> {
    await this.durationInput.fill(duration);
  }

  /** Заполнение min players */
  async fillMinPlayers(value: string): Promise<void> {
    await this.minPlayersInput.fill(value);
  }

  /** Заполнение max players */
  async fillMaxPlayers(value: string): Promise<void> {
    await this.maxPlayersInput.fill(value);
  }

  /** Заполнение min age */
  async fillMinAge(value: string): Promise<void> {
    await this.minAgeInput.fill(value);
  }

  /** Заполнение max age */
  async fillMaxAge(value: string): Promise<void> {
    await this.maxAgeInput.fill(value);
  }

  /** Заполнение YouTube URL */
  async fillYoutubeUrl(url: string): Promise<void> {
    await this.youtubeUrlInput.fill(url);
  }

  /** Добавить навык в поле Skills («Skills this drill can train»): мультивыбор, список закрывается после выбора */
  async addSkillMapping(skillName: string): Promise<void> {
    await this.skillsSelect.click();
    await this.page.getByRole('option', { name: skillName, exact: true }).click();
    await this.page.keyboard.press('Escape');
  }

  /** Нажатие кнопки Create/Save */
  async clickCreate(): Promise<void> {
    await this.createButton.click();
    // После успешного создания — детальная страница дрилла; при ошибке валидации форма остаётся (спиннера нет)
    await this.waitForLoading();
  }

  /** Карточка дрилла в списке. Список — карточки (article), не таблица; getByText находил и имя в уведомлении */
  getCard(drillName: string): Locator {
    return this.page.getByRole('article', { name: drillName, exact: true }).first();
  }

  /** Вернуться в список дриллов */
  async goToDrillsList(): Promise<void> {
    await this.page.getByRole('link', { name: 'Drills' }).click();
    await expect(this.heading).toBeVisible({ timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Открыть detail дрила */
  async openDrillDetail(drillName: string): Promise<void> {
    // Drill card — article с кнопкой "View"
    const drillCard = this.page.getByRole('article', { name: drillName, exact: false }).first();
    await expect(drillCard).toBeVisible();
    const viewButton = drillCard.getByRole('button', { name: 'View' });
    await expect(viewButton).toBeVisible();
    await viewButton.click();
    await expect(this.getDetailHeading(drillName)).toBeVisible({ timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Заголовок детальной страницы дрилла (= имя дрилла); на неё попадаем после создания и по View */
  getDetailHeading(drillName: string): Locator {
    return this.page.getByRole('heading', { name: drillName });
  }

  /** Ждать появления YouTube iframe на странице деталей дрила */
  async waitForYouTubeIframe(): Promise<void> {
    await this.youtubeIframe.waitFor({ state: 'visible', timeout: TIMEOUTS.long });
  }
}
