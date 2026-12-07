import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './base-page';

/**
 * Page Object для страницы сброса пароля (/reset-password), на которую ведёт ссылка из письма:
 * heading "Reset Password" [h4], textbox "New password", textbox "Confirm new password", button "Update password",
 * link "Back to sign in". После сохранения форма заменяется сообщением "Password updated. You can now sign in with your new
 * password." и кнопкой "Back to sign in".
 */
export class ResetPasswordPage extends BasePage {
  readonly heading: Locator;
  readonly newPasswordInput: Locator;
  readonly confirmPasswordInput: Locator;
  readonly updateButton: Locator;
  readonly backToSignInLink: Locator;
  readonly passwordUpdatedMessage: Locator;
  readonly backToSignInButton: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByRole('heading', { name: 'Reset Password', level: 4 });
    this.newPasswordInput = page.getByRole('textbox', { name: 'New password', exact: true });
    this.confirmPasswordInput = page.getByRole('textbox', { name: 'Confirm new password', exact: true });
    this.updateButton = page.getByRole('button', { name: 'Update password' });
    this.backToSignInLink = page.getByRole('link', { name: 'Back to sign in' });
    this.backToSignInButton = page.getByRole('button', { name: 'Back to sign in' });
    this.passwordUpdatedMessage = page.getByText('Password updated. You can now sign in with your new password.');
  }

  /** Открыть ссылку из письма: Supabase проверяет токен и перенаправляет на /reset-password */
  async openLink(link: string): Promise<void> {
    await this.page.goto(link);
    await expect(this.heading).toBeVisible();
  }

  /** Задать новый пароль */
  async setNewPassword(password: string): Promise<void> {
    await this.newPasswordInput.fill(password);
    await this.confirmPasswordInput.fill(password);
    await this.updateButton.click();
  }
}
