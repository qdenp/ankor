import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './base-page';
import { PAGES, TIMEOUTS } from '../config';

/**
 * Page Object для страницы регистрации (Sign Up, /sign-up).
 * Реальная структура (одна форма, без шагов):
 * - heading "Create account"
 * - Join code, Role (combobox), Email, Phone number, Parent email, Gender (combobox),
 *   First name, Last name, Graduation year, Position (combobox), Password, Confirm password
 * - checkbox "I agree to the Terms of Service and Privacy Policy"
 * - button "Create account", link "Sign in"
 *
 * Поля находятся по подписям: плейсхолдеры здесь — примеры значений ("Jose", "••••••••").
 * Подписи начинаются с названия поля ("Email *"), поэтому регулярки с ^:
 * /^Email/ не совпадает с "Parent email", /^Password/ — с "Confirm password" и "Show password".
 */
export class SignUpPage extends BasePage {
  readonly heading: Locator;
  readonly submitButton: Locator;
  readonly signInLink: Locator;

  // Fields
  readonly joinCodeInput: Locator;
  readonly roleSelect: Locator;
  readonly emailInput: Locator;
  readonly phoneInput: Locator;
  readonly parentEmailInput: Locator;
  readonly genderSelect: Locator;
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly graduationYearInput: Locator;
  readonly positionSelect: Locator;
  readonly passwordInput: Locator;
  readonly confirmPasswordInput: Locator;

  // Terms & Conditions
  readonly termsCheckbox: Locator;
  readonly termsLink: Locator;

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Create account' });
    this.submitButton = page.getByRole('button', { name: 'Create account', exact: true });
    this.signInLink = page.getByRole('link', { name: 'Sign in', exact: true });

    this.joinCodeInput = page.getByRole('textbox', { name: /^Join code/ });
    this.roleSelect = page.getByRole('combobox', { name: /^Role/ });
    this.emailInput = page.getByRole('textbox', { name: /^Email/ });
    this.phoneInput = page.getByRole('textbox', { name: /^Phone number/ });
    this.parentEmailInput = page.getByRole('textbox', { name: /^Parent email/ });
    this.genderSelect = page.getByRole('combobox', { name: /^Gender/ });
    this.firstNameInput = page.getByRole('textbox', { name: /^First name/ });
    this.lastNameInput = page.getByRole('textbox', { name: /^Last name/ });
    this.graduationYearInput = page.getByRole('spinbutton', { name: /^Graduation year/ });
    this.positionSelect = page.getByRole('combobox', { name: /^Position/ });
    // У полей пароля нет роли textbox — ищем по подписи
    this.passwordInput = page.getByLabel(/^Password/);
    this.confirmPasswordInput = page.getByLabel(/^Confirm password/);

    this.termsCheckbox = page.getByRole('checkbox', { name: /Terms of Service/ });
    this.termsLink = page.getByRole('link', { name: 'Terms of Service' });
  }

  /** Проходит ли значение Parent email встроенную проверку браузера (поле type=email) */
  async isParentEmailValid(): Promise<boolean> {
    return this.parentEmailInput.evaluate((input) => (input as HTMLInputElement).validity.valid);
  }

  /** Сообщение формы по тексту (ошибка поля, ответ сервера) */
  getMessage(text: string): Locator {
    return this.page.getByText(text, { exact: true });
  }

  /** Переход на страницу регистрации */
  async goto(): Promise<void> {
    await this.page.goto(PAGES.signUp);
    await this.page.waitForLoadState('networkidle');
  }

  /** Выбор роли в выпадающем списке Role */
  async selectRole(roleName: string): Promise<void> {
    await this.roleSelect.click();
    await this.page.getByRole('option', { name: roleName, exact: true }).click();
  }

  /** Выбор пола в выпадающем списке Gender */
  async selectGender(gender: string): Promise<void> {
    await this.genderSelect.click();
    // exact: подстрока 'Male' совпала бы и с 'Female'
    await this.page.getByRole('option', { name: gender, exact: true }).click();
  }

  /** Выбор позиции: список позиций подгружается после ввода кода, первый пункт — заглушка «Select position» */
  async selectPosition(position: string): Promise<void> {
    await expect(this.positionSelect).toBeEnabled({ timeout: TIMEOUTS.long });
    await this.positionSelect.click();
    await this.page.getByRole('option', { name: position, exact: true }).click();
  }

  /** Поля, обязательные для атлета (Parent email и Phone number необязательны) */
  get requiredFields(): Locator[] {
    return [
      this.joinCodeInput, this.emailInput, this.genderSelect, this.firstNameInput, this.lastNameInput,
      this.graduationYearInput, this.positionSelect, this.passwordInput, this.confirmPasswordInput,
    ];
  }

  /** Заполнить форму регистрации атлета по join-коду (роль Athlete стоит по умолчанию); без условий и отправки */
  async fillAthleteRegistration(params: {
    joinCode: string;
    firstName: string;
    lastName: string;
    email: string;
    gender: string;
    graduationYear: string;
    position: string;
    password: string;
    parentEmail?: string;
  }): Promise<void> {
    await this.joinCodeInput.fill(params.joinCode);
    await this.fillPersonalInfo({ ...params, confirmPassword: params.password });
    await this.graduationYearInput.fill(params.graduationYear);
    await this.selectGender(params.gender);
    await this.selectPosition(params.position);
  }

  /** Заполнение персональных данных */
  async fillPersonalInfo(params: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    confirmPassword: string;
    parentEmail?: string;
  }): Promise<void> {
    await this.firstNameInput.fill(params.firstName);
    await this.lastNameInput.fill(params.lastName);
    await this.emailInput.fill(params.email);
    await this.passwordInput.fill(params.password);
    await this.confirmPasswordInput.fill(params.confirmPassword);

    if (params.parentEmail) {
      await this.parentEmailInput.fill(params.parentEmail);
    }
  }

  /** Принятие условий использования */
  async acceptTerms(): Promise<void> {
    await this.termsCheckbox.check();
  }

  /** Отправка формы регистрации (создаёт пользователя — пользователей нельзя удалить, только деактивировать) */
  async submitRegistration(): Promise<void> {
    await this.submitButton.click();
  }

  /** Переход на страницу входа */
  async goToSignIn(): Promise<void> {
    await this.signInLink.click();
  }
}
