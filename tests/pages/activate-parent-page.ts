import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './base-page';
import { TIMEOUTS } from '../config';

/**
 * Page Object для активации аккаунта родителя по ссылке из письма «Welcome to ANKOR» (/activate?token=…).
 * Поля: First name, Last name, Password, Confirm password, Phone number, Relationship to athlete, согласие с условиями.
 */
export class ActivateParentPage extends BasePage {
  readonly heading: Locator;
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly passwordInput: Locator;
  readonly confirmPasswordInput: Locator;
  readonly phoneInput: Locator;
  readonly relationshipSelect: Locator;
  readonly termsCheckbox: Locator;
  readonly activateButton: Locator;

  constructor(page: Page) {
    super(page);

    this.heading = page.getByRole('heading', { name: 'Activate parent account' });
    this.firstNameInput = page.getByRole('textbox', { name: 'First name' });
    this.lastNameInput = page.getByRole('textbox', { name: 'Last name' });
    this.passwordInput = page.getByRole('textbox', { name: 'Password', exact: true });
    this.confirmPasswordInput = page.getByRole('textbox', { name: 'Confirm password' });
    this.phoneInput = page.getByRole('textbox', { name: 'Phone number' });
    this.relationshipSelect = page.getByRole('combobox', { name: 'Relationship to athlete' });
    this.termsCheckbox = page.getByRole('checkbox', { name: /Terms of Service/ });
    this.activateButton = page.getByRole('button', { name: 'Activate account' });
  }

  /** Поля, обязательные для активации */
  get requiredFields(): Locator[] {
    return [this.firstNameInput, this.lastNameInput, this.passwordInput, this.confirmPasswordInput, this.phoneInput, this.relationshipSelect];
  }

  /** Открыть ссылку из письма */
  async open(link: string): Promise<void> {
    await this.page.goto(link);
    await expect(this.heading).toBeVisible({ timeout: TIMEOUTS.long });
  }

  async selectRelationship(relationship: string): Promise<void> {
    await this.relationshipSelect.click();
    await this.page.getByRole('option', { name: relationship, exact: true }).click();
  }
}
