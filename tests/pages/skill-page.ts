import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './base-page';
import { TIMEOUTS } from '../config';

/**
 * Page Object для страницы Skills.
 */
export class SkillPage extends BasePage {
  readonly heading: Locator;
  readonly newSkillHeading: Locator;
  readonly createSkillButton: Locator;
  readonly searchInput: Locator;
  /** Счётчик результатов в заголовке: «(103)» — число skills с учётом поиска и фильтра */
  readonly resultCount: Locator;
  readonly cards: Locator;
  /** Содержимое страницы: на экране View значения без отдельных ролей */
  readonly main: Locator;
  readonly nextPageButton: Locator;

  // Form fields
  readonly nameInput: Locator;
  readonly categorySelect: Locator;
  readonly levelSelect: Locator;
  readonly descriptionInput: Locator;
  readonly videoUrlInput: Locator;

  // Dialog
  readonly createButton: Locator;

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Skills', level: 3 });
    // На пустом списке есть вторая такая же кнопка (пустое состояние) — берём первую
    this.createSkillButton = page.getByRole('button', { name: /Create.*Skill|New.*Skill/i }).first();
    this.newSkillHeading = page.getByRole('heading', { name: 'New Skill', level: 3 });
    this.searchInput = page.getByRole('textbox', { name: /search.*skill|search.*name/i });

    this.resultCount = page.getByText(/^\(\d+\)$/);
    this.cards = page.getByRole('article');
    this.main = page.getByRole('main');
    this.nextPageButton = page.getByRole('button', { name: 'Go to next page' });

    // Form fields
    this.nameInput = page.getByRole('textbox', { name: 'Skill title' });
    this.categorySelect = page.getByRole('combobox', { name: 'Category' });
    this.levelSelect = page.getByRole('combobox', { name: 'Level' });
    this.descriptionInput = page.getByRole('textbox', { name: 'Description' });
    this.videoUrlInput = page.getByRole('textbox', { name: 'YouTube URL' });

    // Dialog
    this.createButton = page.getByRole('button', { name: 'Create' });
  }

  /** Переход на страницу Skills */
  async goto(): Promise<void> {
    await super.goto('/skills');
    await expect(this.heading).toBeVisible();
  }

  /** Нажать Create Skill */
  async clickCreateSkill(): Promise<void> {
    await this.createSkillButton.click();
    await expect(this.newSkillHeading).toBeVisible();
  }

  /** Заполнение формы создания Skill */
  async fillSkillForm(params: {
    name: string;
    category: string;
    level: string;
    description?: string;
    videoUrl?: string;
  }): Promise<void> {
    await this.nameInput.fill(params.name);
    await this.categorySelect.click();
    await this.page.getByRole('option', { name: params.category }).first().click();
    await this.levelSelect.click();
    await this.page.getByRole('option', { name: params.level }).first().click();
    if (params.description) {
      await this.descriptionInput.fill(params.description);
    }
    if (params.videoUrl) {
      await this.videoUrlInput.fill(params.videoUrl);
    }
  }

  /** Создание Skill (форма уже открыта) */
  async createSkill(params: {
    name: string;
    category: string;
    level: string;
    description?: string;
    videoUrl?: string;
  }): Promise<void> {
    await this.fillSkillForm(params);
    await this.createButton.click();
    // Ждем исчезновения спиннеров загрузки после создания
    await this.waitForLoading();
    await expect(this.heading).toBeVisible({ timeout: TIMEOUTS.long });
  }

  /** Поиск по имени (клиентская фильтрация, Enter не нужен) */
  async search(text: string): Promise<void> {
    await this.searchInput.click();
    await this.searchInput.fill(text);
  }

  /** Проверка что skill появился в списке (skills — articles, не rows) */
  async waitForSkillVisible(skillName: string): Promise<void> {
    await expect(this.getSkillCard(skillName)).toBeVisible({ timeout: TIMEOUTS.long });
  }

  /** Выбрать категорию в фильтре списка (после выбора список перезагружается) */
  async filterByCategory(category: string): Promise<void> {
    await this.categorySelect.click();
    await this.page.getByRole('option', { name: category, exact: true }).click();
  }

  /** Название (aria-label) первой карточки списка: по нему видно, что страница сменилась */
  async getFirstCardName(): Promise<string | null> {
    return this.cards.first().getAttribute('aria-label');
  }

  /** Число skills из заголовка списка: «(103)» → 103 */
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

  /** Открыть просмотр skill: View на его карточке */
  async openDetail(name: string): Promise<void> {
    await this.getSkillCard(name).getByRole('button', { name: 'View' }).click();
    await expect(this.page.getByRole('heading', { name })).toBeVisible({ timeout: TIMEOUTS.long });
  }

  /** Получить локатор skill карточки */
  getSkillCard(name: string): Locator {
    return this.page.getByRole('article', { name, includeHidden: false });
  }
}
