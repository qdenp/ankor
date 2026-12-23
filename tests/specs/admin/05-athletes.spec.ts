import * as allure from 'allure-js-commons';
import { test } from '../../fixtures';
import { MAIN_ORG_SCOPE, checkAthleteExistingEmail, checkAthletePasswords } from '../../helpers/manual-add-validation';

/** Валидация формы New Athlete (ничего не создаётся; проверки — tests/helpers/manual-add-validation.ts) — под Admin основной организации */
test.describe('Admin Athlete Form Validation', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('admin');
  });

  /** 71217 Add manual > email уже зарегистрирован */
  test('admin cannot add an athlete with an already registered email', async ({ page }) => {
    await allure.allureId('71217');
    await checkAthleteExistingEmail(page, MAIN_ORG_SCOPE);
  });

  /** 71218 Пароль валидация (тексты — TODO в helper) */
  test('admin cannot add an athlete with a short password or a mismatching confirmation', async ({ page }) => {
    await allure.allureId('71218');
    await checkAthletePasswords(page, MAIN_ORG_SCOPE);
  });
});
