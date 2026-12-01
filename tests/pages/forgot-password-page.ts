import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './base-page';

/**
 * Page Object для запроса восстановления пароля (/forgot-password):
 * heading "Reset password", textbox "Email address", buttons "Cancel" / "Send link".
 * После отправки — alert "Success: If an account exists for that email, a reset link has been sent."
 * Supabase пускает повторный запрос на тот же адрес не раньше чем через 20 секунд (alert "Error: … after 20 seconds").
 */
export class ForgotPasswordPage extends BasePage {
  readonly heading: Locator;
  readonly emailInput: Locator;
  readonly sendLinkButton: Locator;
  readonly alert: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByRole('heading', { name: 'Reset password', level: 1 });
    this.emailInput = page.getByRole('textbox', { name: 'Email address' });
    this.sendLinkButton = page.getByRole('button', { name: 'Send link' });
    this.alert = page.getByRole('alert');
  }

  /** Запросить ссылку восстановления для адреса (форма уже открыта) */
  async requestLink(email: string): Promise<void> {
    await expect(this.heading).toBeVisible();
    await this.emailInput.fill(email);
    await this.sendLinkButton.click();
  }
}
