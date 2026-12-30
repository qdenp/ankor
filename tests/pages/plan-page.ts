import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './base-page';
import { TIMEOUTS } from '../config';

/**
 * Page Object для страницы Practice Plans.
 * Навигация через левое меню (Plans).
 * Поддерживает: Create, View, Duplicate, Invite.
 */
export class PlanPage extends BasePage {
  readonly sidebarLink: Locator;
  readonly newPlanButton: Locator;
  readonly searchInput: Locator;
  /** Пустой список вкладки */
  readonly emptyState: Locator;
  /** Сообщение, когда поиск ничего не нашёл: No plans match "<текст>" */
  readonly noSearchResult: Locator;

  // Tabs
  readonly myPlansTab: Locator;
  readonly invitedTab: Locator;
  readonly prebuiltTab: Locator;
  readonly orgPlansTab: Locator;

  // Form fields
  readonly nameInput: Locator;
  // В форме плана одна кнопка Save — и при создании, и при редактировании
  readonly saveButton: Locator;
  readonly cancelButton: Locator;

  // Drill mapping
  readonly addDrillButton: Locator;
  readonly drillDurationInput: Locator;
  readonly drillNotesInput: Locator;
  readonly drillMenuButton: Locator;
  readonly editDrillOption: Locator;
  readonly removeDrillOption: Locator;

  // Dialog elements
  readonly addDrillConfirmButton: Locator;
  readonly doneButton: Locator;

  // Drill edit dialog
  readonly drillSaveButton: Locator;
  readonly drillEditSaveButton: Locator;

  // Plan detail actions (after View)
  readonly inviteUsersButton: Locator;
  readonly inviteDialogHeading: Locator;
  readonly planDetailEditButton: Locator;

  // Invite users dialog
  readonly inviteDialog: Locator;
  readonly inviteSearchInput: Locator;
  readonly inviteUserOptions: Locator;
  readonly sendInvitesButton: Locator;

  // Toast / success notification
  readonly toast: Locator;

  // Prebuilt checkbox (sysadmin only)
  readonly prebuiltCheckbox: Locator;

  // Dialog elements
  readonly newPlanHeading: Locator;
  readonly editPlanHeading: Locator;
  readonly addDrillsHeading: Locator;
  readonly segmentsHeading: Locator;

  constructor(page: Page) {
    super(page);

    this.sidebarLink = page.getByRole('link', { name: /Plans/i, exact: false });
    this.newPlanButton = page.getByRole('button', { name: /New Plan|New plan/i }).first();
    this.searchInput = page.getByRole('textbox', { name: /search/i });
    this.emptyState = page.getByText('No plans found.');
    this.noSearchResult = page.getByText(/^No plans match /);

    // Tabs
    this.myPlansTab = page.getByRole('tab', { name: 'My Plans' });
    this.invitedTab = page.getByRole('tab', { name: 'Invited' });
    this.prebuiltTab = page.getByRole('tab', { name: 'Prebuilt' });
    this.orgPlansTab = page.getByRole('tab', { name: 'Org Plans' });

    // Form fields
    this.nameInput = page.getByRole('textbox', { name: 'Plan name' });
    this.saveButton = page.getByRole('button', { name: 'Save' });
    this.cancelButton = page.getByRole('button', { name: 'Cancel' });

    // Drill mapping
    this.addDrillButton = page.getByRole('button', { name: 'Add Segment' });
    this.drillDurationInput = page.getByRole('spinbutton', { name: /duration/i });
    this.drillNotesInput = page.getByRole('textbox', { name: /notes/i });
    this.drillMenuButton = page.getByRole('button', { name: 'Segment actions' }).first();
    this.editDrillOption = page.getByRole('menuitem', { name: 'Edit' }).first();
    this.removeDrillOption = page.getByRole('menuitem', { name: 'Remove' }).first();

    // Plan detail actions (after clicking View)
    this.inviteUsersButton = page.getByRole('button', { name: 'Invite users' }).first();
    this.inviteDialogHeading = page.getByRole('heading', { name: /Invite/i });
    this.planDetailEditButton = page.getByRole('button', { name: 'Edit', exact: true });

    // Invite users dialog: поиск по имени (по email не находит), строка пользователя — кнопка с чекбоксом
    this.inviteDialog = page.getByRole('dialog', { name: 'Invite users' });
    this.inviteSearchInput = this.inviteDialog.getByRole('textbox', { name: 'Search users' });
    this.inviteUserOptions = this.inviteDialog.getByRole('list').getByRole('button');
    this.sendInvitesButton = this.inviteDialog.getByRole('button', { name: 'Send invites' });

    // Drill edit dialog
    this.drillSaveButton = page.getByRole('button', { name: /save|create/i }).first();
    this.drillEditSaveButton = page.getByRole('button', { name: 'Done' });

    // Toast / success notification
    this.toast = page.getByRole('status').or(page.getByRole('alert')).first();

    // Prebuilt checkbox (sysadmin only)
    this.prebuiltCheckbox = page.getByRole('checkbox', { name: /Prebuilt/i });

    // Dialog elements
    this.newPlanHeading = page.getByRole('heading', { name: /New Plan/i });
    this.editPlanHeading = page.getByRole('heading', { name: 'Edit Plan' });
    this.addDrillsHeading = page.getByRole('heading', { name: 'Add drills', level: 2 });
    this.addDrillConfirmButton = page.getByRole('button', { name: 'Add' }).first();
    this.doneButton = page.getByRole('button', { name: 'Done' }).first();
    this.segmentsHeading = page.getByRole('heading', { name: /Segments \(\d+\)/i });
  }

  /** Переход на страницу Plans через левое меню */
  async goto(): Promise<void> {
    await this.sidebarLink.click();
    await expect(this.myPlansTab).toBeVisible();
    await this.waitForLoading();
  }

  /** Нажатие кнопки New Plan */
  async clickNewPlan(): Promise<void> {
    await this.newPlanButton.click();
    await expect(this.newPlanHeading).toBeVisible();
  }

  /** Заполнение формы создания Plan */
  async fillPlanForm(params: { name: string }): Promise<void> {
    await this.nameInput.fill(params.name);
  }

  /** Создание Plan */
  async createPlan(params: { name: string }): Promise<void> {
    await this.clickNewPlan();
    await this.fillPlanForm(params);
    await this.saveButton.click();
    await expect(this.newPlanHeading).toBeHidden({ timeout: TIMEOUTS.long });
    // После сохранения — возврат к списку планов, он грузится заново
    await this.waitForLoading();
  }

  // Вкладки переключаются без перезагрузки: данные уже есть, спиннер обычно не появляется (замер 2026-11-23).
  // Свежий список — только после возврата из View/Edit/сохранения: там он грузится заново со спиннером

  /** Переключение на вкладку My Plans */
  async goToMyPlans(): Promise<void> {
    await this.myPlansTab.click();
    await this.waitForLoading();
  }

  /** Переключение на вкладку Invited */
  async goToInvited(): Promise<void> {
    await this.invitedTab.click();
    await this.waitForLoading();
  }

  /** Переключение на вкладку Prebuilt */
  async goToPrebuilt(): Promise<void> {
    await this.prebuiltTab.click();
    await this.waitForLoading();
  }

  /** Переключение на вкладку Org Plans */
  async goToOrgPlans(): Promise<void> {
    await this.orgPlansTab.click();
    await this.waitForLoading();
  }

  /** Добавить drill к плану */
  async addDrill(duration?: string): Promise<void> {
    await this.addDrillButton.click();
    if (duration) {
      await this.drillDurationInput.fill(duration);
    }
  }

  /** Редактировать drill */
  async editDrill(params: { notes?: string; duration?: string }): Promise<void> {
    await this.drillMenuButton.click();
    await this.editDrillOption.click();
    await expect(this.drillNotesInput).toBeVisible();
    if (params.notes) {
      await this.drillNotesInput.fill(params.notes);
    }
    if (params.duration) {
      await this.drillDurationInput.fill(params.duration);
    }
  }

  /** Сохранить изменения drill */
  async saveDrillEdit(): Promise<void> {
    await this.drillEditSaveButton.click();
    await expect(this.segmentsHeading).toBeVisible({ timeout: TIMEOUTS.short });
  }

  /** Удалить drill */
  async removeDrill(): Promise<void> {
    await this.drillMenuButton.click();
    await this.removeDrillOption.click();
  }

  /** Открыть детали плана: View на карточке — это ссылка (link), не кнопка */
  async viewPlan(name: string): Promise<void> {
    const card = this.getPlanCard(name);
    await card.getByRole('link', { name: 'View' }).click();
    await this.waitForLoading();
  }

  /** Клик по строке (карточке) плана — по названию, не по кнопкам View/Edit/Duplicate */
  async clickPlanRow(name: string): Promise<void> {
    await this.getPlanCard(name).getByText(name, { exact: true }).click();
  }

  /** Заголовок открытого плана (детали плана): имя плана */
  getPlanDetailHeading(name: string): Locator {
    return this.page.getByRole('heading', { name, exact: true });
  }

  /** Сегменты открытого плана (детали; это элементы списка, не таблица): номер, дрилл с заметками, длительность — по порядку */
  get segmentRows(): Locator {
    return this.page.getByRole('listitem').filter({ has: this.page.getByRole('button', { name: 'View video' }) });
  }

  /** Кликнуть Invite Users в деталях плана */
  async inviteUsers(): Promise<void> {
    await this.inviteUsersButton.click();
  }

  /** Пригласить пользователя в открытый план (детали плана): поиск по имени → отметить → Send invites */
  async inviteUser(userName: string): Promise<void> {
    await this.inviteUsers();
    await expect(this.inviteDialog).toBeVisible();
    await this.inviteSearchInput.fill(userName);
    // Имя в строке пользователя — отдельный абзац ("Autotest Athlete"): точное совпадение,
    // иначе подстрока совпала бы и с "Autotest Athlete2"
    // Локатор в has ищется внутри строки, поэтому строится от page, а не от диалога
    await this.inviteUserOptions.filter({ has: this.page.getByText(userName, { exact: true }) }).click();
    await expect(this.sendInvitesButton).toBeEnabled();
    await this.sendInvitesButton.click();
    await expect(this.inviteDialog).toBeHidden({ timeout: TIMEOUTS.long });
  }

  /** Edit на карточке конкретного плана — ссылка или кнопка (кнопки карточек ищутся только внутри карточки по имени плана) */
  getPlanCardEditLink(name: string): Locator {
    const card = this.getPlanCard(name);
    return card.getByRole('link', { name: 'Edit' }).or(card.getByRole('button', { name: 'Edit' }));
  }

  /** Кликнуть Edit в деталях плана */
  async editPlanFromDetail(): Promise<void> {
    await this.planDetailEditButton.click();
    await this.waitForLoading();
  }

  /** Кликнуть Edit на карточке плана */
  async editPlanFromCard(name: string): Promise<void> {
    const card = this.getPlanCard(name);
    await card.getByRole('link', { name: 'Edit' }).click();
    await this.waitForLoading();
  }

  /** Переименовать свой план через Edit → Save (приложение возвращает на список планов) */
  async renamePlan(name: string, newName: string): Promise<void> {
    await this.editPlanFromCard(name);
    await expect(this.editPlanHeading).toBeVisible();
    await this.nameInput.fill(newName);
    await this.saveButton.click();
    await expect(this.editPlanHeading).toBeHidden({ timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Duplicate на карточке конкретного плана */
  getPlanCardDuplicateButton(name: string): Locator {
    return this.getCardDuplicateButton(this.getPlanCard(name));
  }

  /** Duplicate на уже найденной карточке (например, getPlanCardByPath) */
  getCardDuplicateButton(card: Locator): Locator {
    return card.getByRole('button', { name: 'Duplicate' });
  }

  /**
   * Duplicate на карточке: копия «<имя> (copy)» сохраняется сразу, приложение открывает её Edit.
   * Возвращает путь копии `/practice-plans/<id>`: копии разных прогонов называются одинаково, различает их только id
   */
  async duplicatePlanFromCard(name: string): Promise<string> {
    await this.getPlanCardDuplicateButton(name).click();
    await expect(this.page).toHaveURL(/\/practice-plans\/[^/]+\/edit$/, { timeout: TIMEOUTS.long });
    await expect(this.editPlanHeading).toBeVisible();
    await this.waitForLoading();
    return new URL(this.page.url()).pathname.replace(/\/edit$/, '');
  }

  /**
   * Карточка плана по пути `/practice-plans/<id>` (ссылка View). CSS: у всех ссылок View одно доступное имя,
   * а по имени плана не отличить одноимённые копии
   */
  getPlanCardByPath(planPath: string): Locator {
    return this.page.getByRole('article').filter({ has: this.page.locator(`a[href="${planPath}"]`) });
  }

  /** Открыть форму нового плана напрямую по адресу (проверка прав: без кнопки New Plan) */
  async gotoNewPlanByUrl(): Promise<void> {
    await this.page.goto('/practice-plans/new');
    await this.waitForLoading();
  }

  /** Открыть /practice-plans/<id>/edit напрямую: id берётся из ссылки View на карточке */
  async gotoPlanEditByUrl(name: string): Promise<void> {
    const viewLink = this.getPlanCard(name).getByRole('link', { name: 'View' });
    await expect(viewLink, `View link of "${name}" should lead to the plan`).toHaveAttribute('href', /^\/practice-plans\/[^/]+$/);
    const href = await viewLink.getAttribute('href');
    await this.page.goto(`${href}/edit`);
    await this.waitForLoading();
  }

  /**
   * Карточка плана по точному имени (AGENTS §4): без exact «X» совпадало бы и с «X (copy)».
   * first(): одноимённые планы бывают (копии Prebuilt-плана от разных прогонов)
   */
  getPlanCard(name: string): Locator {
    return this.page.getByRole('article', { name, exact: true }).first();
  }

  /** Добавить первый drill к плану (открыть диалог, добавить первый доступный, закрыть) */
  async addFirstDrill(): Promise<void> {
    await this.addDrillButton.click();
    await expect(this.addDrillsHeading).toBeVisible();
    await this.addDrillConfirmButton.click();
    await this.doneButton.click();
    await expect(this.segmentsHeading).toBeVisible({ timeout: TIMEOUTS.short });
  }

  /** Сохранить план и вернуться на My Plans */
  async savePlanAndReturnToMyPlans(): Promise<void> {
    await this.saveButton.click();
    await expect(this.newPlanHeading).toBeHidden({ timeout: TIMEOUTS.long });
    // После сохранения — возврат к списку планов, он грузится заново
    await this.waitForLoading();
    await this.goToMyPlans();
    await expect(this.myPlansTab).toBeVisible();
  }

  /** Поиск по имени (клиентская фильтрация, Enter не нужен) */
  async search(text: string): Promise<void> {
    await this.searchInput.click();
    await this.searchInput.fill(text);
  }
}
