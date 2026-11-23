import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { PlanPage } from '../../pages/plan-page';
import { PLANS, TIMEOUTS } from '../../config';

/**
 * 13 — Practice Plans for Parent role.
 * Parent tests run sequentially within the role.
 */
test.describe('Parent Plan Tests', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('parent');
  });

  // 71643: Parent can view plans
  test('parent can view plans', async ({ page }) => {
    await allure.allureId('71643');
    const planPage = new PlanPage(page);

    // [step 1] Зайти родителем в Plans
    await planPage.goto();

    // Parent видит My Plans и Invited вкладки (но не Prebuilt и не Org Plans)
    await expect(planPage.myPlansTab).toBeVisible();
    await expect(planPage.invitedTab).toBeVisible();

    // Parent не видит Prebuilt Plans
    await expect(planPage.prebuiltTab).not.toBeVisible();
  });

  // 72622: Parent does not see Org Plans tab
  test('parent does not see Org Plans tab', async ({ page }) => {
    await allure.allureId('72622');
    const planPage = new PlanPage(page);

    // [step 1] Перейти в Practice Plans
    await planPage.goto();

    // [step 1.1] exp нет вкладки Org Plans
    await expect(planPage.orgPlansTab).not.toBeVisible();
  });

  // 72624: Parent does not see Prebuilt Plans tab
  test('parent does not see Prebuilt Plans tab', async ({ page }) => {
    await allure.allureId('72624');
    const planPage = new PlanPage(page);

    // [step 1] Перейти в Practice Plans (goto ждёт вкладку My Plans)
    await planPage.goto();

    // Положительная проверка соседней вкладки — иначе toBeHidden мог пройти до рендера вкладок
    await expect(planPage.invitedTab).toBeVisible();
    // [step 1.1] exp нет вкладки Prebuilt Plans
    await expect(planPage.prebuiltTab, 'Prebuilt tab should be hidden for parent').toBeHidden();
  });

  // 72625: Athlete sees Prebuilt Plans tab, Parent does not — часть родителя (часть атлета — athlete/13)
  test('parent does not see Prebuilt Plans tab that athlete sees', async ({ page }) => {
    await allure.allureId('72625');
    const planPage = new PlanPage(page);

    // [step 1] Перейти в Practice Plans
    await planPage.goto();

    await expect(planPage.invitedTab).toBeVisible();
    // [step 1.2] exp Родитель: нет вкладки Prebuilt Plans
    await expect(planPage.prebuiltTab, 'Prebuilt tab should be hidden for parent').toBeHidden();
  });

  // 72602: Parent cannot create plan
  test('parent cannot create plan', async ({ page }) => {
    await allure.allureId('72602');
    const planPage = new PlanPage(page);

    // [step 1] Перейти в Plans → exp нет кнопки New Plan
    await planPage.goto();
    await expect(planPage.newPlanButton, 'New Plan button should be hidden for parent').toBeHidden();

    // [step 2] Открыть /practice-plans/new напрямую → exp редирект на список планов, формы нет.
    // Регулярка с концом строки: /practice-plans/ совпало бы и с самим /practice-plans/new
    await planPage.gotoNewPlanByUrl();
    await expect(page, 'Direct access to new plan should redirect to the plans list').toHaveURL(/\/practice-plans\/?$/);
    await expect(planPage.myPlansTab).toBeVisible();
    await expect(planPage.nameInput, 'Plan form should not be shown to parent').toBeHidden();
  });

  // 72608: Parent is blocked from Edit screen
  test('parent is redirected from plan Edit screen', async ({ page }) => {
    await allure.allureId('72608');
    const planPage = new PlanPage(page);

    // [pre] План с id: родитель видит в Invited план, на который приглашён его атлет (tests/setup)
    await planPage.goto();
    await planPage.goToInvited();
    const planName = PLANS.athleteInvited.name;
    await expect(planPage.getPlanCard(planName), 'Invited plan card should be visible (created by tests/setup)').toBeVisible({ timeout: TIMEOUTS.long });

    // [step 1] Открыть /practice-plans/:id/edit напрямую
    await planPage.gotoPlanEditByUrl(planName);

    // [step 1.1] exp доступ заблокирован (редирект на список), форма редактирования не открывается
    await expect(page, 'Direct access to plan Edit should redirect to the plans list').toHaveURL(/\/practice-plans\/?$/);
    await expect(planPage.myPlansTab).toBeVisible();
    await expect(planPage.editPlanHeading, 'Edit Plan form should not be shown to parent').toBeHidden();
    await expect(planPage.nameInput).toBeHidden();
  });

  // 72632: Parent cannot duplicate a plan
  test('parent cannot duplicate a plan', async ({ page }) => {
    await allure.allureId('72632');
    const planPage = new PlanPage(page);

    // [step 1] Перейти в Practice Plans > Invited
    await planPage.goto();
    await planPage.goToInvited();

    // [step 2] exp на карточке плана нет Duplicate (сначала — что карточка есть)
    const planName = PLANS.athleteInvited.name;
    await expect(planPage.getPlanCard(planName), 'Invited plan card should be visible (created by tests/setup)').toBeVisible({ timeout: TIMEOUTS.long });
    await expect(planPage.getPlanCardDuplicateButton(planName), 'Duplicate should not be available to parent').toBeHidden();
  });
});
