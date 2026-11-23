import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { PlanPage } from '../../pages/plan-page';
import { TIMEOUTS } from '../../config';
import { recallEntity, rememberEntity } from '../../helpers/test-data-store';

/** План создаёт только 72600 (планы не удаляются); 72613 открывает Edit этого же плана */
const CREATE_PLAN_TEST = 'should create plan and see in My Plans';

/**
 * 13 — Practice Plans (пункт меню Practice Plans).
 * Owner tests run sequentially within the role.
 */
test.describe('Owner Plan Tests', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('owner');
  });

  // 72600: Create Plan as Administrator / Owner
  test(CREATE_PLAN_TEST, async ({ page }) => {
    await allure.allureId('72600');
    const planPage = new PlanPage(page);

    await planPage.goto();
    await planPage.goToMyPlans();

    const planName = `Test Plan ${Date.now()}`;
    await planPage.clickNewPlan();
    await planPage.fillPlanForm({ name: planName });

    // Добавляем drill через PO метод
    await planPage.addFirstDrill();

    // Сохраняем план и возвращаемся на My Plans через PO метод
    await planPage.savePlanAndReturnToMyPlans();

    // Проверяем, что план создан и отображается — используем поиск
    await planPage.search(planName);
    await expect(planPage.searchInput).toHaveValue(planName);
    await expect(planPage.getPlanCard(planName)).toBeVisible({ timeout: TIMEOUTS.long });
    rememberEntity('owner', 'plan', { name: planName });
  });

  // 71645: View Plan Owner / Admin
  test('should see all plan tabs as owner', async ({ page }) => {
    await allure.allureId('71645');
    const planPage = new PlanPage(page);

    await planPage.goto();

    // Проверяем вкладки
    await expect(planPage.myPlansTab).toBeVisible();
    await expect(planPage.invitedTab).toBeVisible();
    await expect(planPage.prebuiltTab).toBeVisible();
    await expect(planPage.orgPlansTab).toBeVisible();
  });

  // 72604: Non-sysadmin roles do not see Prebuilt checkbox — часть owner (coach, athlete — в своих папках)
  test('owner does not see Prebuilt checkbox in New Plan', async ({ page }) => {
    await allure.allureId('72604');
    const planPage = new PlanPage(page);

    await planPage.goto();
    await planPage.clickNewPlan();

    // Проверяем, что чекбокса Prebuilt нет
    await expect(planPage.prebuiltCheckbox, 'Prebuilt checkbox should not be visible for non-sysadmin').not.toBeVisible();

    await planPage.cancelButton.click();
  });

  // 72613: Non-sysadmin roles do not see Prebuilt checkbox in Edit — часть owner (coach, athlete — в своих папках)
  test('owner does not see Prebuilt checkbox in Edit', async ({ page }) => {
    await allure.allureId('72613');
    const planName = recallEntity<{ name: string }>('owner', 'plan', CREATE_PLAN_TEST).name;
    const planPage = new PlanPage(page);

    // [step 1] Открыть Edit на собственном плане
    await planPage.goto();
    await planPage.search(planName);
    await expect(planPage.getPlanCard(planName)).toBeVisible({ timeout: TIMEOUTS.long });
    await planPage.editPlanFromCard(planName);
    await expect(planPage.editPlanHeading).toBeVisible();
    await expect(planPage.nameInput).toHaveValue(planName);

    // [step 1.1] exp нет чекбокса Make this a Prebuilt Plan
    await expect(planPage.prebuiltCheckbox, 'Prebuilt checkbox should not be visible in Edit for non-sysadmin').toBeHidden();
  });
});
