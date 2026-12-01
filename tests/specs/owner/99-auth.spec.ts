import { test, expect } from '../../fixtures';
import { TIMEOUTS } from '../../config';

/**
 * 99 — Выход из приложения (logout). Кнопка выхода одна для всех ролей — проверяется под отдельным Admin организации
 * (logoutAdmin): logout отзывает на сервере все сессии аккаунта, а у owner они нужны остальным тестам проекта.
 * Вход отдельно не проверяется: его проходит каждый тест через loginAs, а вход через форму — 01-signin (70936).
 * Файл остаётся последним в серии owner (AGENTS.md §8).
 */
test.describe('Owner Auth Tests', () => {
  test.describe.configure({ mode: 'serial' });

  test('should logout as admin', async ({ page, loginAs, logout }) => {
    await loginAs('logoutAdmin');
    await logout();
    await expect(page).toHaveURL(/sign-in/, { timeout: TIMEOUTS.long });
  });
});
