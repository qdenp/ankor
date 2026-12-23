import * as allure from 'allure-js-commons';
import { test } from '../../fixtures';
import { MAIN_ORG_SCOPE, checkCoachExistingEmail, checkCoachPasswords } from '../../helpers/manual-add-validation';

/** Валидация формы New Coach (ничего не создаётся; проверки — tests/helpers/manual-add-validation.ts) — под Admin основной организации */
test.describe('Admin Coach Form Validation', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('admin');
  });

  /** 72059 Add manual > email уже зарегистрирован */
  test('admin cannot add a coach with an already registered email', async ({ page }) => {
    await allure.allureId('72059');
    await checkCoachExistingEmail(page, MAIN_ORG_SCOPE);
  });

  /** 72060 Пароль валидация (тексты — TODO в helper) */
  test('admin cannot add a coach with a short password or a mismatching confirmation', async ({ page }) => {
    await allure.allureId('72060');
    await checkCoachPasswords(page);
  });
});
