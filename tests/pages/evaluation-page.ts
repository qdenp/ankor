import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './base-page';
import { STAND, TIMEOUTS } from '../config';

/**
 * Page Object для страницы Evaluations и Evaluation Reports.
 * Навигация через левое меню (Evaluations, Evaluation Reports).
 * Поддерживает: Create, View, Edit, Reports.
 */
export class EvaluationPage extends BasePage {
  readonly heading: Locator;
  readonly newEvaluationButton: Locator;
  readonly submitButton: Locator;
  readonly saveAsDraftButton: Locator;
  readonly editButton: Locator;

  // Sidebar links
  readonly sidebarLink: Locator;
  readonly sidebarReportLink: Locator;

  // Form fields
  readonly scorecardTemplateSelect: Locator;
  readonly filterByTeamSelect: Locator;
  readonly filterByPositionSelect: Locator;
  readonly athletesToEvaluateChip: Locator;
  readonly addSkillButton: Locator;

  // Subskills popup
  readonly subskillsPopup: Locator;
  readonly subskillsPopupTitle: Locator;
  readonly doneButton: Locator;
  readonly saveSubskillsButton: Locator;
  readonly subskillCheckboxes: Locator;
  readonly subskillRatingButtons: Locator;

  // Category rating fields (динамические)
  readonly categoryRatingInputs: Locator;
  readonly categoryRatingCells: Locator;
  readonly ratingInput: Locator;
  /** Предупреждение о недопустимом рейтинге: "Values should be whole numbers from 1 to 5." */
  readonly ratingRangeAlert: Locator;
  readonly belowThreeLimitAlert: Locator;

  // Report: блок "Recommended drills" — персонализированный workout (дриллы с Play / View)
  readonly recommendedDrillsHeading: Locator;
  readonly recommendedDrillViewButtons: Locator;
  readonly noRecommendedDrillsText: Locator;

  // Table
  readonly tableRows: Locator;

  // Create button (visible/hidden check)
  readonly createButton: Locator;

  // List navigation and row deletion
  readonly backLink: Locator;
  readonly paginationSummary: Locator;
  readonly deleteMenuItem: Locator;
  readonly deleteDialog: Locator;
  readonly confirmDeleteButton: Locator;

  // View / Edit evaluation screens
  readonly viewEvaluationHeading: Locator;
  readonly editEvaluationHeading: Locator;
  readonly scorecardHeading: Locator;
  readonly teamHeading: Locator;
  readonly athletesEvaluatedHeading: Locator;
  readonly editEvaluationButton: Locator;
  readonly editMenuItem: Locator;

  // Evaluation Reports
  readonly reportsHeading: Locator;
  readonly viewReportButtons: Locator;
  readonly reportContent: Locator;
  /** Карточки отчётов на текущей странице списка ("Athlete: <имя>" в каждой) */
  readonly reportCards: Locator;
  /** Кнопки номеров страниц пагинации: текущая — "page N", остальные — "Go to page N" */
  readonly reportPageButtons: Locator;
  readonly reportNextPageButton: Locator;
  private readonly reportsPagination: Locator;

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'New evaluation' }).or(
      page.getByRole('heading', { name: 'Evaluations', level: 3 })
    );
    // На пустом списке есть вторая кнопка «Create evaluation» (пустое состояние) — обе открывают форму
    this.newEvaluationButton = page.getByRole('button', { name: 'Create evaluation' }).first();
    this.submitButton = page.getByRole('button', { name: 'Submit' });
    this.saveAsDraftButton = page.getByRole('button', { name: 'Save as draft' });
    this.editButton = page.getByRole('button', { name: 'Edit' });

    // Sidebar links
    this.sidebarLink = page.getByRole('link', { name: 'Evaluations' });
    this.sidebarReportLink = page.getByRole('link', { name: 'Evaluation Reports' });

    // Form fields
    this.scorecardTemplateSelect = page.getByRole('combobox', { name: 'Scorecard template' });
    this.filterByTeamSelect = page.getByRole('combobox', { name: 'Filter by team' });
    this.filterByPositionSelect = page.getByRole('combobox', { name: 'Filter by position' });
    // Любой атлет выбранной команды: в команде их несколько («Autotest Athlete», «Evaluated Athlete»), поэтому .first()
    this.athletesToEvaluateChip = page.getByRole('button', { name: /athlete/i }).first();
    this.addSkillButton = page.getByRole('button', { name: 'Add focus skill' }).or(
      page.getByRole('button', { name: 'Add +' })
    );

    // Subskills popup
    this.subskillsPopup = page.getByRole('dialog', { name: `Rate subskills for ${STAND.evaluationTemplate.category}` }).or(
      page.getByRole('dialog', { name: 'Select 1-3 skills' }).or(
        page.getByRole('dialog', { name: /Rate subskills/i })
      )
    );
    this.subskillsPopupTitle = page.getByRole('heading', { name: `Rate subskills for ${STAND.evaluationTemplate.category}` }).or(
      page.getByRole('heading', { name: 'Select 1-3 skills' }).or(
        page.getByRole('heading', { name: /Rate subskills/i })
      )
    );
    this.doneButton = page.getByRole('button', { name: 'Done' }).or(
      page.getByRole('button', { name: 'Save' })
    );
    this.saveSubskillsButton = page.getByRole('button', { name: 'Save' });
    this.subskillCheckboxes = page.getByRole('checkbox');
    this.subskillRatingButtons = page.getByRole('button', { name: /^(1|2|3|4|5)$/ });

    // Category rating inputs (динамические)
    this.categoryRatingInputs = page.getByRole('textbox', { name: /^(1|2|3|4|5)$/ }).first();
    this.categoryRatingCells = page.getByRole('gridcell').filter({ hasText: '—' });
    this.ratingInput = page.locator('input[type="number"]').first();
    this.ratingRangeAlert = page.getByRole('alert').filter({ hasText: /from 1 to 5/ });
    // Появляется при сохранении, если ниже 3 оценено больше пяти категорий: "You can only give 5 ratings below 3."
    this.belowThreeLimitAlert = page.getByRole('alert').filter({ hasText: /only give 5 ratings below 3/ });

    // Table
    this.tableRows = page.getByRole('row');

    // Create button (visible/hidden check)
    this.createButton = page.getByRole('button', { name: /Create|New/i });

    // List navigation and row deletion
    this.backLink = page.getByRole('link', { name: 'Back' });
    // "1-10 of 72 evaluations"; при ≤10 записях (одна страница) подписи нет
    this.paginationSummary = page.getByText(/of \d+ evaluations/);
    this.deleteMenuItem = page.getByRole('menuitem', { name: 'Delete' });
    // Диалог подтверждения: "Delete Autotest Team Evaluated? This action cannot be undone." [Cancel] [Delete]
    this.deleteDialog = page.getByRole('dialog');
    this.confirmDeleteButton = this.deleteDialog.getByRole('button', { name: 'Delete', exact: true });

    // View / Edit evaluation screens
    this.viewEvaluationHeading = page.getByRole('heading', { name: 'View Evaluation', level: 3 });
    this.editEvaluationHeading = page.getByRole('heading', { name: 'Edit evaluation' });
    this.scorecardHeading = page.getByRole('heading', { name: 'Scorecard', exact: true });
    this.teamHeading = page.getByRole('heading', { name: 'Team', exact: true });
    this.athletesEvaluatedHeading = page.getByRole('heading', { name: 'Athletes evaluated' });
    this.editEvaluationButton = page.getByRole('button', { name: 'Edit Evaluation' });
    this.editMenuItem = page.getByRole('menuitem', { name: 'Edit' });

    // Evaluation Reports: карточки по 12 на страницу с кнопкой "View Report", новые — первыми; счётчик «(N)» —
    // всего отчётов, доступных роли. Поиска и фильтров нет. У coach свой адрес (/reports/coach-evaluation-reports) —
    // переходить через меню.
    this.reportsHeading = page.getByRole('heading', { name: 'Evaluation Reports', level: 3 });
    this.viewReportButtons = page.getByRole('button', { name: 'View Report' });
    this.reportCards = page.getByRole('article');
    this.reportsPagination = page.getByRole('navigation', { name: 'pagination navigation' });
    this.reportPageButtons = this.reportsPagination.getByRole('button', { name: /^(Go to )?page \d+$/ });
    this.reportNextPageButton = this.reportsPagination.getByRole('button', { name: 'Go to next page' });
    // Детали отчёта: шаблон, атлет, дата, категории и подскиллы с оценками ("Skill1 4.0")
    this.reportContent = page.getByRole('main');
    // В отчёте кнопки View есть только у рекомендованных дриллов; без дриллов — текст-заглушка
    this.recommendedDrillsHeading = page.getByRole('heading', { name: 'Recommended drills' });
    this.recommendedDrillViewButtons = this.reportContent.getByRole('button', { name: 'View', exact: true });
    this.noRecommendedDrillsText = page.getByText('No recommended drills for the selected focus skills.');
  }

  /** Переход на страницу Evaluations через левое меню */
  async goto(): Promise<void> {
    await this.sidebarLink.click();
    await expect(this.newEvaluationButton).toBeVisible();
    await this.waitForLoading();
  }

  /** Нажатие кнопки New Evaluation */
  async clickNewEvaluation(): Promise<void> {
    await this.newEvaluationButton.click();
    await expect(this.scorecardTemplateSelect).toBeVisible();
  }

  /** Выбор Score Card Template */
  async selectScorecardTemplate(templateName: string): Promise<void> {
    await this.scorecardTemplateSelect.click();
    await expect(this.page.getByRole('option', { name: templateName })).toBeVisible({ timeout: TIMEOUTS.long });
    await this.page.getByRole('option', { name: templateName }).click();
    await expect(this.filterByTeamSelect).toBeVisible();
  }

  /** Выбор команды в Filter by team */
  async selectTeam(teamName: string): Promise<void> {
    await this.filterByTeamSelect.click();
    // Dropdown подгружается пару секунд
    await expect(this.page.getByRole('option', { name: teamName })).toBeVisible({ timeout: TIMEOUTS.long });
    await this.page.getByRole('option', { name: teamName }).click();

    // Атлеты автоматически выбираются после загрузки команды
    // Просто ждём появления атлетов в секции "Athletes to evaluate"
    await expect(this.athletesToEvaluateChip).toBeVisible({ timeout: TIMEOUTS.long });
  }

  /** Добавление скилла через popup (скиллы выбираются кликом на текст) */
  async addSkill(skillName: string): Promise<void> {
    // Ждём появления кнопки Add +
    await expect(this.addSkillButton).toBeVisible({ timeout: TIMEOUTS.long });
    await this.addSkillButton.click();
    await expect(this.subskillsPopupTitle).toBeVisible();

    // Найти и выбрать скилл — кликаем на текст навыка
    const skillText = this.page.getByRole('button', { name: skillName, exact: true });
    await expect(skillText).toBeVisible();
    await skillText.click();

    // Сохранить
    await this.doneButton.click();
    await expect(this.subskillsPopup).toBeHidden();
  }

  /** Выставление оценки для скилла в popup */
  async setSubskillRating(skillName: string, rating: number): Promise<void> {
    // Rating buttons найдены для всех скиллов — берём первый найденный
    const ratingButton = this.page.getByRole('button', { name: String(rating) }).first();
    await expect(ratingButton).toBeVisible();
    await ratingButton.click();
  }

  /** Сохранение оценок в popup */
  async saveSubskillRatings(): Promise<void> {
    await this.saveSubskillsButton.click();
    await expect(this.subskillsPopup).toBeHidden();
  }

  /** Клик на rating-ячейку категории ("—") и ввод оценки */
  async rateCategory(rating: number): Promise<void> {
    const cell = this.categoryRatingCells.first();
    await expect(cell).toBeVisible();
    await cell.click();
    // Ждём появления input
    const input = this.ratingInput;
    await expect(input).toBeVisible();
    await input.fill(String(rating));
    await this.page.keyboard.press('Tab');
  }

  /**
   * Оценить категорию по названию. Оценка ниже 3 раскрывает окно подскиллов: ставим им ту же оценку и сохраняем
   * (в шаблоне STAND.evaluationTemplateSix у категории один навык)
   */
  async rateCategoryByName(category: string, rating: number): Promise<void> {
    const cell = this.getCategoryRatingCell(category);
    await expect(cell).toBeVisible();
    await cell.click();
    await expect(this.ratingInput).toBeVisible();
    await this.ratingInput.fill(String(rating));
    await this.page.keyboard.press('Tab');
    if (rating < 3) {
      await expect(this.subskillsPopupTitle).toBeVisible({ timeout: TIMEOUTS.long });
      await this.setSubskillRating(category, rating);
      await this.saveSubskillRatings();
    }
    await expect(cell).toHaveText(String(rating));
  }

  /** Изменение существующей оценки в rating-ячейке (когда уже есть значение) */
  async updateCategoryRating(rating: number): Promise<void> {
    // Клик на ячейку с текущей оценкой (не на "—")
    const ratingCell = this.page.getByRole('gridcell').filter({ hasText: /^\d+$/ }).first();
    await expect(ratingCell).toBeVisible();
    await ratingCell.click();
    // Ждём появления input
    const input = this.ratingInput;
    await expect(input).toBeVisible();
    await input.fill(String(rating));
    await this.page.keyboard.press('Tab');
  }

  /** Подождать пока кнопка Submit станет enabled */
  async waitForSubmitEnabled(): Promise<void> {
    await expect(this.submitButton).toBeEnabled({ timeout: TIMEOUTS.long });
  }

  /** Rating ячейка с "—" для ввода оценки */
  /**
   * Ячейка рейтинга категории (первый атлет). В отличие от getRatingCell (первая ячейка с "—"),
   * не перескакивает на другую ячейку, когда в этой появится значение
   */
  getCategoryRatingCell(category: string): Locator {
    return this.page.getByRole('row').filter({ hasText: category }).getByRole('gridcell').nth(1);
  }

  getRatingCell(): Locator {
    return this.page.getByRole('gridcell').filter({ hasText: '—' }).first();
  }

  /** Number input для ввода оценки */
  getRatingInput(): Locator {
    return this.ratingInput;
  }

  /** Ввести значение в открытое поле оценки и подтвердить Enter (для проверки валидации, напр. «6») */
  async typeRatingAndConfirm(value: string): Promise<void> {
    await this.ratingInput.fill(value);
    await this.page.keyboard.press('Enter');
  }

  /** Переход на страницу Evaluation Reports */
  async gotoReports(): Promise<void> {
    await this.sidebarReportLink.click();
    await expect(this.reportsHeading).toBeVisible();
    await this.waitForLoading();
  }

  /** Карточки отчётов этого атлета на текущей странице */
  getReportCardsOfAthlete(athleteName: string): Locator {
    return this.reportCards.filter({ hasText: `Athlete: ${athleteName}` });
  }

  /** Карточки отчётов НЕ этих атлетов на текущей странице (для проверки «чужих нет») */
  getReportCardsNotOfAthletes(athleteNames: readonly string[]): Locator {
    return athleteNames.reduce((cards, name) => cards.filter({ hasNotText: `Athlete: ${name}` }), this.reportCards);
  }

  /** Имя атлета на странице отчёта (точно — строка карточки списка «Athlete: <имя>» под него не подходит) */
  getReportDetailAthlete(athleteName: string): Locator {
    return this.reportContent.getByText(athleteName, { exact: true });
  }

  /**
   * Перейти на последнюю страницу списка отчётов (самые старые). Пока отчётов меньше одной страницы, пагинации нет:
   * последняя страница — текущая. Карточки и пагинация рисуются вместе, поэтому после появления карточек кнопок страниц
   * можно не ждать
   */
  async goToLastReportsPage(): Promise<void> {
    await expect(this.reportCards.first()).toBeVisible({ timeout: TIMEOUTS.long });
    if ((await this.reportPageButtons.count()) === 0) return;
    const last = this.reportPageButtons.last();
    const lastNumber = (await last.innerText()).trim();
    await last.click();
    await this.waitForReportsPage(lastNumber);
  }

  /**
   * Открыть самый новый отчёт атлета: листает страницы, пока не найдёт его карточку.
   * Нужен, когда отчёты атлета уезжают с первой страницы (у Second Athlete один отчёт, а Evaluated Athlete
   * получает два новых каждый прогон).
   */
  async openReportOfAthlete(athleteName: string): Promise<void> {
    const cards = this.getReportCardsOfAthlete(athleteName);
    for (let pageNumber = 1; ; pageNumber++) {
      await expect(this.reportCards.first()).toBeVisible({ timeout: TIMEOUTS.long });
      if (await cards.first().isVisible()) break;
      await expect(this.reportNextPageButton, `No report of "${athleteName}" on any page`).toBeEnabled();
      await this.reportNextPageButton.click();
      await this.waitForReportsPage(String(pageNumber + 1));
    }
    await cards.first().getByRole('button', { name: 'View Report' }).click();
    await expect(this.page).toHaveURL(/\/reports\/[a-z-]*evaluation-reports\/.+/, { timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Дождаться, что открыта страница N списка отчётов (карточки соседних страниц бывают одинаковыми по тексту) */
  private async waitForReportsPage(pageNumber: string): Promise<void> {
    const current = this.reportsPagination.getByRole('button', { name: `page ${pageNumber}`, exact: true });
    await expect(current).toHaveAttribute('aria-current', 'page', { timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Открыть самый новый отчёт (первый в списке) */
  async openNewestReport(): Promise<void> {
    await this.viewReportButtons.first().click();
    await expect(this.page).toHaveURL(/\/reports\/evaluation-reports\/.+/, { timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Строка категории в сетке оценок (создание, просмотр, редактирование): "Category1 4" */
  getCategoryRow(categoryName: string): Locator {
    return this.tableRows.filter({ hasText: categoryName });
  }

  /** Самый новый черновик (In Progress) команды: список общий для организации, черновики соседних групп (другие команды) не берём */
  getNewestDraft(team: string): Locator {
    return this.tableRows.filter({ hasText: 'In Progress' }).filter({ hasText: team }).first();
  }

  /** Открыть просмотр самого нового черновика команды из списка */
  async openNewestDraftView(team: string): Promise<void> {
    await this.getNewestDraft(team).getByRole('button', { name: 'View' }).click();
    await expect(this.viewEvaluationHeading).toBeVisible({ timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Открыть редактирование самого нового черновика команды через More actions → Edit */
  async openNewestDraftEdit(team: string): Promise<void> {
    await this.getNewestDraft(team).getByRole('button', { name: 'More actions' }).click();
    await this.editMenuItem.click();
    await expect(this.editEvaluationHeading).toBeVisible({ timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Открыть меню действий (⋮) самого нового черновика команды — в нём Edit и Delete */
  async openNewestDraftMenu(team: string): Promise<void> {
    await this.getNewestDraft(team).getByRole('button', { name: 'More actions' }).click();
  }

  /** Закрыть открытое меню действий без выбора пункта */
  async closeMenu(): Promise<void> {
    await this.page.keyboard.press('Escape');
  }

  /** Открыть отчёт по адресу (например, сохранённому другим тестом серии) */
  async openReport(url: string): Promise<void> {
    await this.page.goto(url);
    await this.waitForLoading();
  }

  /** Проверить что evaluation report существует в таблице */
  async verifyReportExists(templateName: string): Promise<void> {
    // Report row should contain the template name
    const reportRow = this.page.getByRole('row', { name: templateName });
    await expect(reportRow).toBeVisible({ timeout: TIMEOUTS.long });
  }

  /** Создание оценки */
  async createEvaluation(params: {
    templateName: string;
    teamName: string;
    skillName: string;
  }): Promise<void> {
    await this.clickNewEvaluation();
    await this.selectScorecardTemplate(params.templateName);
    await this.selectTeam(params.teamName);
    await this.addSkill(params.skillName);
    await this.submit();
  }

  /**
   * Отправить оценку (Submit) и дождаться списка.
   * ВНИМАНИЕ: Submit создаёт Evaluation Report, который в интерфейсе удалить нельзя —
   * вызывать только в тестах, которым нужна именно отправленная оценка/отчёт.
   */
  async submit(): Promise<void> {
    await this.submitButton.click();
    // Ждём именно список (/evaluations), а не любой адрес с "/evaluations": форма открыта на
    // /evaluations/create или /evaluations/<id>/edit, и /\/evaluations/ совпадал до отправки
    await expect(this.page).toHaveURL(/\/evaluations\/?(\?.*)?$/, { timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Сохранить оценку как черновик (In Progress) и дождаться списка. Черновик удаляется — см. deleteDraftsCreatedSince */
  async saveAsDraft(): Promise<void> {
    await this.saveAsDraftButton.click();
    // Сохранение — несколько запросов подряд (создание + сетка оценок), до ~10 с: ждём как submit()
    await expect(this.page.getByRole('heading', { name: 'Evaluations', level: 3 })).toBeVisible({ timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Вернуться со страницы оценки в список (ссылка Back) */
  async backToList(): Promise<void> {
    await this.backLink.click();
    await expect(this.newEvaluationButton).toBeVisible({ timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /**
   * Сколько оценок в списке (данные уже загружены).
   * Берётся из подписи "1-10 of N evaluations"; при ≤10 записях подписи нет — тогда считаем строки данных.
   */
  async countEvaluations(): Promise<number> {
    if (await this.paginationSummary.count()) {
      const match = (await this.paginationSummary.first().innerText()).match(/of (\d+) evaluations/);
      return match ? Number(match[1]) : 0;
    }
    return Math.max(0, (await this.tableRows.count()) - 1); // минус строка заголовка
  }

  /**
   * Cleanup: удалить черновики (In Progress) команды `team`, созданные начиная с `since` (точность колонки CREATED — минута).
   * Чужие (другой команды) и более старые записи не трогает: команда у каждой группы тестов своя, так что параллельная
   * группа не теряет свои черновики. Отправленные оценки в этом списке не видны (они в Evaluation Reports).
   * Новые записи — в начале списка, поэтому достаточно первой страницы.
   */
  async deleteDraftsCreatedSince(since: Date, team: string): Promise<void> {
    // Запас в 1 минуту: CREATED ставит сервер, `since` — машина с тестами; часы могут расходиться
    const fromMinute = new Date(since.getTime() - 60_000);
    fromMinute.setSeconds(0, 0);
    await this.goto();

    const drafts = this.tableRows.filter({ hasText: 'In Progress' }).filter({ hasText: team });
    for (let attempt = 0; attempt < 20; attempt++) {
      const texts = await drafts.allInnerTexts();
      const index = texts.findIndex((text) => {
        const created = EvaluationPage.parseCreated(text);
        return created !== null && created >= fromMinute;
      });
      if (index < 0) return;

      const before = await this.countEvaluations();
      await drafts.nth(index).getByRole('button', { name: 'More actions' }).click();
      await this.deleteMenuItem.click();
      await this.confirmDeleteButton.click();
      await expect(this.deleteDialog).toBeHidden();
      await this.waitForLoading();
      await expect.poll(() => this.countEvaluations(), { timeout: TIMEOUTS.long }).toBe(before - 1);
    }
    throw new Error('deleteDraftsCreatedSince: more than 20 drafts created by one test — check the test');
  }

  /** Дата из колонки CREATED строки: "Nov 09, 2026 at 11:48pm" (часовой пояс браузера = системный) */
  private static parseCreated(rowText: string): Date | null {
    const m = rowText.match(/([A-Z][a-z]{2}) (\d{1,2}), (\d{4}) at (\d{1,2}):(\d{2})(am|pm)/);
    if (!m) return null;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    let hours = Number(m[4]) % 12;
    if (m[6] === 'pm') hours += 12;
    return new Date(Number(m[3]), months.indexOf(m[1]), Number(m[2]), hours, Number(m[5]));
  }
}
