import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './base-page';
import { TIMEOUTS } from '../config';

/**
 * Уведомления: колокольчик в шапке с числом непрочитанных и панель «Notifications» (отдельной страницы нет —
 * адрес /notifications ведёт на Home). Панель показывает до 50 последних уведомлений, новые первыми;
 * каждое — ссылка (deep link) на запись, о которой оно.
 */
export class NotificationsPage extends BasePage {
  readonly bellButton: Locator;
  readonly panelHeading: Locator;
  readonly markAllAsReadLink: Locator;
  readonly emptyState: Locator;

  constructor(page: Page) {
    super(page);
    this.bellButton = page.getByRole('button', { name: 'Notifications' });
    this.panelHeading = page.getByRole('heading', { name: 'Notifications' });
    this.markAllAsReadLink = page.getByText('Mark all as read');
    this.emptyState = page.getByText('No notifications yet');
  }

  /** Уведомление в панели по тексту (заголовок или сообщение; подстрока без учёта регистра) */
  getNotification(text: string): Locator {
    return this.page.getByRole('menuitem').filter({ hasText: text });
  }

  /** Уведомление, чей deep link ведёт на адрес с этой частью пути (у каждого отчёта, плана, профиля свой адрес — так находится именно «своё» уведомление) */
  getNotificationLinkingTo(pathPart: string): Locator {
    return this.page.locator(`[role="menuitem"][href*="${pathPart}"]`);
  }

  /** Открыть панель уведомлений кликом по колокольчику */
  async open(): Promise<void> {
    await expect(this.bellButton).toBeVisible({ timeout: TIMEOUTS.long });
    await this.bellButton.click();
    await expect(this.panelHeading).toBeVisible();
  }

  /** Открыть панель и дождаться уведомления: оно приходит не мгновенно, панель обновляется при открытии страницы */
  async openAndFind(notification: Locator): Promise<Locator> {
    await expect(async () => {
      await this.page.reload();
      await this.waitForLoading();
      await this.open();
      await expect(notification).toBeVisible({ timeout: TIMEOUTS.short });
    }).toPass({ timeout: TIMEOUTS.long * 2 });
    return notification;
  }
}
