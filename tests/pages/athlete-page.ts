import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './base-page';
import { TIMEOUTS } from '../config';

/**
 * Page Object для страницы Athletes.
 */
export class AthletePage extends BasePage {
  readonly heading: Locator;
  readonly newAthleteButton: Locator;
  readonly searchInput: Locator;
  readonly createButton: Locator;

  // Form fields
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly graduationYearInput: Locator;
  readonly positionSelect: Locator;
  readonly emailInput: Locator;
  readonly teamSelect: Locator;
  readonly genderSelect: Locator;
  readonly passwordInput: Locator;
  readonly confirmPasswordInput: Locator;

  // Dialog elements
  readonly newAthleteHeading: Locator;
  readonly positionOptions: Locator;
  readonly teamOptions: Locator;
  readonly genderOptions: Locator;

  // Table rows
  readonly athleteRows: Locator;

  // Import athletes (CSV)
  readonly importButton: Locator;
  readonly importDialog: Locator;
  readonly chooseCsvButton: Locator;
  readonly importConfirmButton: Locator;

  // Просмотр атлета (Athlete Details)
  readonly detailsHeading: Locator;
  readonly teamValue: Locator;
  readonly parentEmailValue: Locator;
  // Блок Parents info формы создания: при заполнении email обязательны имя, фамилия и Relationship
  readonly parentFirstNameInput: Locator;
  readonly parentLastNameInput: Locator;
  readonly parentRelationshipSelect: Locator;


  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Athletes', level: 3 });
    this.newAthleteButton = page.getByRole('button', { name: /^New\s+\w+$/i }).first();
    this.searchInput = page.getByRole('textbox', { name: /search.*name|search.*email/i });
    this.createButton = page.getByRole('button', { name: 'Create' });

    // Form fields
    this.detailsHeading = page.getByRole('heading', { name: 'Athlete Details', level: 3 });
    // На странице просмотра команда — текстовое поле (в форме создания — combobox)
    this.teamValue = page.getByRole('textbox', { name: 'Team', exact: true });
    this.parentEmailValue = page.getByRole('textbox', { name: 'Parent email' });
    this.parentFirstNameInput = page.getByRole('textbox', { name: 'Parent first name' });
    this.parentLastNameInput = page.getByRole('textbox', { name: 'Parent last name' });
    this.parentRelationshipSelect = page.getByRole('combobox', { name: 'Relationship' });
    this.firstNameInput = page.getByRole('textbox', { name: 'First name', exact: true });
    this.lastNameInput = page.getByRole('textbox', { name: 'Last name', exact: true });
    this.graduationYearInput = page.getByRole('spinbutton', { name: 'Graduation year' });
    this.positionSelect = page.getByRole('combobox', { name: 'Position' });
    this.emailInput = page.getByRole('textbox', { name: 'Email', exact: true });
    this.teamSelect = page.getByRole('combobox', { name: 'Team' });
    this.genderSelect = page.getByRole('combobox', { name: 'Gender' });
    this.passwordInput = page.getByRole('textbox', { name: 'Password', exact: true });
    this.confirmPasswordInput = page.getByRole('textbox', { name: 'Confirm password' });

    // Dialog elements
    this.newAthleteHeading = page.getByRole('heading', { name: 'New Athlete', level: 3 });
    this.positionOptions = page.getByRole('option');
    this.teamOptions = page.getByRole('option');
    this.genderOptions = page.getByRole('option');

    // Table rows
    this.athleteRows = page.getByRole('row');

    // Import athletes (CSV)
    this.importButton = page.getByRole('button', { name: 'Import athletes' });
    this.importDialog = page.getByRole('dialog', { name: 'Import athletes' });
    this.chooseCsvButton = this.importDialog.getByRole('button', { name: 'Choose CSV file' });
    this.importConfirmButton = this.importDialog.getByRole('button', { name: 'Import', exact: true });
  }

  /**
   * Импорт атлетов из CSV (колонки — как в «Download CSV template»). Атлет с уже существующим email добавляется
   * в текущую организацию (членство в нескольких организациях); заполненные parent_* привязывают родителя.
   * Отклонённые строки окно показывает сообщением «N athlete(s) couldn't be added» со ссылкой Download на CSV
   * с причинами — тогда метод скачивает его и падает с его содержимым (иначе причину не узнать).
   */
  async importAthletesCsv(fileName: string, csv: string): Promise<void> {
    await this.importButton.click();
    await expect(this.importDialog).toBeVisible();
    const [chooser] = await Promise.all([this.page.waitForEvent('filechooser'), this.chooseCsvButton.click()]);
    await chooser.setFiles({ name: fileName, mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') });
    await expect(this.importConfirmButton).toBeEnabled();
    await this.importConfirmButton.click();
    // Итог: окно закрылось (всё импортировано) или осталось с сообщением об отклонённых строках. Ждём, пока состояние
    // станет одним из двух (пока идёт импорт, окно открыто без сообщения), и только потом выбираем ветку
    const rejected = this.importDialog.getByText(/couldn.t be added/i);
    await expect
      .poll(async () => ((await rejected.isVisible()) ? 'rejected' : (await this.importDialog.isVisible()) ? 'running' : 'done'), {
        message: 'Import should finish',
        timeout: TIMEOUTS.long * 2,
      })
      .not.toBe('running');
    if (await rejected.isVisible()) {
      const [download] = await Promise.all([this.page.waitForEvent('download'), this.importDialog.getByText('Download', { exact: true }).click()]);
      const failedRows = await new Promise<string>((resolve, reject) => {
        download.createReadStream().then((stream) => {
          let text = '';
          stream.on('data', (chunk) => (text += chunk.toString()));
          stream.on('end', () => resolve(text));
          stream.on('error', reject);
        }, reject);
      });
      throw new Error(`Athletes import rejected rows:\n${failedRows}`);
    }
    await this.waitForLoading();
  }

  /** Переход на страницу Athletes */
  async goto(): Promise<void> {
    await super.goto('/athletes');
    await expect(this.heading).toBeVisible();
  }

  /** Нажатие кнопки New Athlete */
  async clickNewAthlete(): Promise<void> {
    await this.newAthleteButton.click();
    await expect(this.newAthleteHeading).toBeVisible();
  }

  /** Выбор команды в форме Athlete */
  async selectTeam(team: string): Promise<void> {
    await this.teamSelect.click();
    await this.page.getByRole('option', { name: team }).click();
  }

  /** Выбор пола в форме Athlete */
  async selectGender(gender: string): Promise<void> {
    await this.genderSelect.click();
    // exact: подстрока 'Male' совпала бы и с 'Female'
    await this.page.getByRole('option', { name: gender, exact: true }).click();
  }

  /** Заполнение формы создания Athlete */
  async fillAthleteForm(params: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    confirmPassword: string;
    graduationYear: string;
    team: string;
    gender: string;
    parent?: { firstName: string; lastName: string; email: string; relationship: string };
  }): Promise<void> {
    await this.firstNameInput.fill(params.firstName);
    await this.lastNameInput.fill(params.lastName);
    await this.graduationYearInput.fill(params.graduationYear);
    await this.positionSelect.click();
    await this.positionOptions.first().click();
    await this.emailInput.fill(params.email);
    await this.selectTeam(params.team);
    await this.selectGender(params.gender);
    await this.passwordInput.fill(params.password);
    await this.confirmPasswordInput.fill(params.confirmPassword);
    // Родитель необязателен: несуществующий email создаёт приглашение, существующий привязывается
    if (params.parent) await this.fillParentInfo(params.parent);
  }

  /** Блок Parents info формы создания: имя, фамилия, email и Relationship (обязательны, как только указан email) */
  async fillParentInfo(parent: { firstName: string; lastName: string; email: string; relationship: string }): Promise<void> {
    await this.parentFirstNameInput.fill(parent.firstName);
    await this.parentLastNameInput.fill(parent.lastName);
    await this.parentEmailValue.fill(parent.email);
    await this.parentRelationshipSelect.click();
    await this.page.getByRole('option', { name: parent.relationship, exact: true }).click();
  }

  /** Создание Athlete */
  async createAthlete(params: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    confirmPassword: string;
    graduationYear: string;
    team: string;
    gender: string;
    parent?: { firstName: string; lastName: string; email: string; relationship: string };
  }): Promise<void> {
    await this.clickNewAthlete();
    await this.fillAthleteForm(params);
    await this.createButton.click();
    // Сохранение атлета бывает дольше 10 с (форма в состоянии «Saving…»)
    await expect(this.newAthleteHeading).toBeHidden({ timeout: TIMEOUTS.long });
    // Ждём загрузки страницы списка после создания
    await this.waitForLoading();
  }

  /** Поиск по email (клиентская фильтрация, Enter не нужен) */
  async search(text: string): Promise<void> {
    await this.searchInput.click();
    await this.searchInput.fill(text);
  }

  /** Открыть просмотр атлета: поиск по email → View в его строке */
  async openDetails(email: string): Promise<void> {
    await this.search(email);
    await this.getAthleteRow(email).getByRole('button', { name: 'View' }).click();
    await expect(this.detailsHeading).toBeVisible({ timeout: TIMEOUTS.long });
    await this.waitForLoading();
  }

  /** Проверка существования Athlete по email */
  async isAthleteExists(email: string): Promise<boolean> {
    return await this.athleteRows.filter({ hasText: email }).first().isVisible({ timeout: TIMEOUTS.short });
  }

  /** Получить локатор строки атлета в таблице */
  getAthleteRow(email: string): Locator {
    return this.athleteRows.filter({ hasText: email }).first();
  }
}
