import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { PlanPage } from '../../pages/plan-page';
import { PLANS, TIMEOUTS } from '../../config';
import { recallEntity, rememberEntity } from '../../helpers/test-data-store';

/** План создаёт только 71641 (планы не удаляются); 72613 открывает Edit этого же плана */
const CREATE_PLAN_TEST = 'should create plan with drill notes and duration';

/**
 * 13 — Practice Plans for Coach role.
 * Coach tests run sequentially within the role.
 */
test.describe('Coach Plan Tests', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('coach');
  });

  // 71641: Create plan with drill notes and duration
  test(CREATE_PLAN_TEST, async ({ page }) => {
    await allure.allureId('71641');
    const planPage = new PlanPage(page);

    // [step 1] Зайти в Plan и нажать +
    await planPage.goto();
    await planPage.clickNewPlan();

    // [step 2] Вписать имя плана
    const planName = `Coach Plan Notes ${Date.now()}`;
    await planPage.fillPlanForm({ name: planName });

    // [step 3] Нажать + и добавить drill
    await planPage.addFirstDrill();

    // [step 4] На добавленном drill нажать 3 dots → dropdown (edit, remove)
    // [step 5] Нажать remove → drill удалился
    await planPage.removeDrill();
    // Счётчик сегментов, а не просто видимость заголовка: "Segments (1)" тоже виден, если drill не удалился
    await expect(planPage.segmentsHeading, 'Drill should be removed from the plan').toHaveText(/Segments \(0\)/, { timeout: TIMEOUTS.short });

    // [step 6] Добавить drill снова
    await planPage.addFirstDrill();

    // [step 7] На добавленном drill нажать 3 dots
    // [step 8] Выбрать edit → открылся модал с edit и notes
    await planPage.editDrill({ notes: 'Test drill notes', duration: '15' });

    // [step 9] Нажать Create (сохранить изменения drill)
    await planPage.saveDrillEdit();

    // [step 10] Сохранить план и вернуться на My Plans
    await planPage.savePlanAndReturnToMyPlans();

    // [step 10.1] Notes отображается и duration сохранены
    // [step 10.2] План создан
    await planPage.search(planName);
    await expect(planPage.searchInput).toHaveValue(planName);
    await expect(planPage.getPlanCard(planName)).toBeVisible({ timeout: TIMEOUTS.long });
    // Проверяем что duration виден на карточке ЭТОГО плана (раньше искался по всей странице)
    await expect(planPage.getPlanCard(planName)).toContainText('15 min');
    rememberEntity('coach', 'plan', { name: planName });
  });

  // 72604: Non-sysadmin roles do not see Prebuilt checkbox — часть coach (owner, athlete — в своих папках)
  test('coach does not see Prebuilt checkbox in New Plan', async ({ page }) => {
    await allure.allureId('72604');
    const planPage = new PlanPage(page);

    // [step 1] Перейти в New Plan (clickNewPlan ждёт заголовок формы)
    await planPage.goto();
    await planPage.clickNewPlan();

    // [step 1.1] exp нет чекбокса Make this a Prebuilt Plan
    await expect(planPage.prebuiltCheckbox, 'Prebuilt checkbox should not be visible for coach').toBeHidden();

    await planPage.cancelButton.click();
  });

  // 72613: Non-sysadmin roles do not see Prebuilt checkbox in Edit — часть coach (owner, athlete — в своих папках)
  test('coach does not see Prebuilt checkbox in Edit', async ({ page }) => {
    await allure.allureId('72613');
    const planName = recallEntity<{ name: string }>('coach', 'plan', CREATE_PLAN_TEST).name;
    const planPage = new PlanPage(page);

    // [step 1] Открыть Edit на собственном плане
    await planPage.goto();
    await planPage.search(planName);
    await expect(planPage.getPlanCard(planName)).toBeVisible({ timeout: TIMEOUTS.long });
    await planPage.editPlanFromCard(planName);
    await expect(planPage.editPlanHeading).toBeVisible();
    await expect(planPage.nameInput).toHaveValue(planName);

    // [step 1.1] exp нет чекбокса Make this a Prebuilt Plan
    await expect(planPage.prebuiltCheckbox, 'Prebuilt checkbox should not be visible in Edit for coach').toBeHidden();
  });

  // 72623: Coach does not see Org Plans tab
  test('coach does not see Org Plans tab', async ({ page }) => {
    await allure.allureId('72623');
    const planPage = new PlanPage(page);

    // [step 1] Перейти в Practice Plans (goto ждёт вкладку My Plans)
    await planPage.goto();

    // Положительная проверка соседней вкладки — иначе toBeHidden мог пройти до рендера вкладок
    await expect(planPage.invitedTab).toBeVisible();
    // [step 1.1] exp нет вкладки Org Plans (Org Plans только Administrator/Owner/System Administrator)
    await expect(planPage.orgPlansTab, 'Org Plans tab should be hidden for coach').toBeHidden();
  });

  // 72616: Prebuilt Plans tab visible to Coach
  test('coach sees My Plans, Invited and Prebuilt tabs but not Org Plans', async ({ page }) => {
    await allure.allureId('72616');
    const planPage = new PlanPage(page);

    // [step 1] Перейти в Practice Plans
    await planPage.goto();

    // [step 1.1] exp видны вкладки My Plans, Invited, Prebuilt Plans
    await expect(planPage.myPlansTab).toBeVisible();
    await expect(planPage.invitedTab).toBeVisible();
    await expect(planPage.prebuiltTab, 'Prebuilt tab should be visible for coach').toBeVisible();

    // [step 1.2] exp нет вкладки Org Plans
    await expect(planPage.orgPlansTab, 'Org Plans tab should be hidden for coach').toBeHidden();
  });

  // 71644: View Plan coach
  test('coach sees own plans by default and invited plans in Invited', async ({ page }) => {
    await allure.allureId('71644');
    const ownPlan = recallEntity<{ name: string }>('coach', 'plan', CREATE_PLAN_TEST).name;
    const planPage = new PlanPage(page);

    // [step 1] Зайти в Plans → exp есть My Plans, Invited, Prebuilt Plans
    await planPage.goto();
    await expect(planPage.myPlansTab).toBeVisible();
    await expect(planPage.invitedTab).toBeVisible();
    await expect(planPage.prebuiltTab, 'Prebuilt tab should be visible for coach').toBeVisible();

    // [step 2] exp по умолчанию открыта My Plans, показаны собственные планы (проверяем один план из хранилища — не весь список)
    await expect(planPage.myPlansTab, 'My Plans should be selected by default').toHaveAttribute('aria-selected', 'true');
    await planPage.search(ownPlan);
    await expect(planPage.getPlanCard(ownPlan), 'Own plan should be listed in My Plans').toBeVisible({ timeout: TIMEOUTS.long });

    // [step 3] Зайти в Invited → exp показан приглашённый план (создан tests/setup)
    await planPage.goToInvited();
    await planPage.search(PLANS.coachInvited.name);
    await expect(planPage.getPlanCard(PLANS.coachInvited.name), 'Invited plan should be listed (created by tests/setup)').toBeVisible({ timeout: TIMEOUTS.long });
  });
});

/**
 * Неудаляемое действие: каждый прогон оставляет у coach копию «<имя> (copy)» (AGENTS §7, §9). Отдельная группа
 * с retries: 0 — ретрай общей serial-группы повторил бы Duplicate.
 */
test.describe('Coach Plan Duplicate', () => {
  test.describe.configure({ mode: 'serial', retries: 0 });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('coach');
  });

  // 72628: Duplicate creates a copy with exact name format
  test('duplicate creates a copy named with (copy) suffix and keeps the original name', async ({ page }) => {
    await allure.allureId('72628');
    const planName = PLANS.coachDuplicateSource.name;
    // Поиск идёт по подстроке: копии «<имя> (copy)» прошлых прогонов (неудаляемые, их список растёт) вытеснили бы
    // исходный план с первой страницы. Поэтому на время теста исходный план получает уникальное имя, а копия — «<уникальное> (copy)»;
    // постоянное имя возвращается в finally, и по нему находится только исходный план
    const uniqueName = `${planName} ${Date.now()}`;
    const planPage = new PlanPage(page);
    let renamed = false;

    try {
      // [step 1] Перейти в Practice Plans > My Plans
      await planPage.goto();
      await planPage.search(planName);
      await expect(planPage.getPlanCard(planName)).toBeVisible({ timeout: TIMEOUTS.long });
      await planPage.renamePlan(planName, uniqueName);
      renamed = true;
      await planPage.search(uniqueName);
      await expect(planPage.getPlanCard(uniqueName)).toBeVisible({ timeout: TIMEOUTS.long });

      // [step 2] Нажать Duplicate на плане → exp создана копия «<имя> (copy)» (приложение открывает её Edit)
      const copyPath = await planPage.duplicatePlanFromCard(uniqueName);
      await expect(planPage.nameInput).toHaveValue(`${uniqueName} (copy)`);

      // [step 3] Проверить оригинальный план → exp копия в списке, имя оригинала не изменилось
      await planPage.goto();
      await planPage.search(uniqueName);
      await expect(planPage.getPlanCardByPath(copyPath), 'New copy should be in My Plans').toBeVisible({ timeout: TIMEOUTS.long });
      await expect(planPage.getPlanCard(uniqueName), 'Original plan should keep its name').toBeVisible();
    } finally {
      if (renamed) {
        await planPage.goto();
        await planPage.search(uniqueName);
        await expect(planPage.getPlanCard(uniqueName)).toBeVisible({ timeout: TIMEOUTS.long });
        await planPage.renamePlan(uniqueName, planName);
      }
    }
  });
});

/**
 * Чтение: ничего не создаёт и не меняет, идёт на любом воркере отдельно от serial-группы.
 */
test.describe('Coach Plan Search', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('coach');
  });

  // 72618: Search by plan name filters only the active tab
  test('search by plan name filters only the active tab', async ({ page }) => {
    await allure.allureId('72618');
    const ownPlan = PLANS.coachSearchPlan.name;
    const invitedPlan = PLANS.coachInvited.name;
    const planPage = new PlanPage(page);

    // [step 1] Открыть Practice Plans, остаться на My Plans
    await planPage.goto();
    await expect(planPage.myPlansTab).toHaveAttribute('aria-selected', 'true');

    // [step 2] Ввести имя плана, который есть только на Invited → exp план не найден на My Plans
    await planPage.search(invitedPlan);
    await expect(planPage.noSearchResult, 'The plan of the other tab should not be found').toBeVisible({ timeout: TIMEOUTS.long });
    await expect(planPage.getPlanCard(invitedPlan)).toBeHidden();

    // [step 3] Ввести имя плана с My Plans → exp план найден
    await planPage.search(ownPlan);
    await expect(planPage.getPlanCard(ownPlan)).toBeVisible({ timeout: TIMEOUTS.long });

    // [step 4] Перейти на вкладку Invited
    await planPage.goToInvited();

    // [step 5] Ввести имя плана с Invited → exp план найден
    await planPage.search(invitedPlan);
    await expect(planPage.getPlanCard(invitedPlan)).toBeVisible({ timeout: TIMEOUTS.long });
  });
});
