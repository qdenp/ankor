import * as allure from 'allure-js-commons';
import { test } from '../../fixtures';
import { MAIN_ORG_SCOPE, checkParentInvalidEmail, checkParentPasswords } from '../../helpers/manual-add-validation';

/** Валидация формы New Parent (ничего не создаётся; проверки — tests/helpers/manual-add-validation.ts) — под Admin основной организации */
test.describe('Admin Parent Form Validation', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('admin');
  });

  /** 71258 Parent check email */
  test('admin cannot add a parent with an invalid email', async ({ page }) => {
    await allure.allureId('71258');
    await checkParentInvalidEmail(page, MAIN_ORG_SCOPE);
  });

  /** 71255 Пароль валидация (тексты — TODO в helper) */
  test('admin cannot add a parent with a short password or a mismatching confirmation', async ({ page }) => {
    await allure.allureId('71255');
    await checkParentPasswords(page, MAIN_ORG_SCOPE);
  });
});
