import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { PlanPage } from '../../pages/plan-page';
import { PEOPLE, PLANS, TIMEOUTS } from '../../config';
import { recallEntity, rememberEntity } from '../../helpers/test-data-store';
import { createTempCoach, newTempCoach } from '../../helpers/create-temp-coach';
import { deactivateUserIfActive } from '../../helpers/deactivate-user';
import { findLink, waitForEmail } from '../../helpers/mailbox';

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

/**
 * Неудаляемое действие: каждый прогон оставляет у owner копию «<имя> (copy)» (AGENTS §7, §9). Отдельная группа
 * с retries: 0 — ретрай общей serial-группы повторил бы Duplicate. Дублирует постоянный план стенда, а не план
 * из хранилища: группы идут на разных воркерах, и план первой группы мог бы ещё не быть создан или переименован.
 */
test.describe('Owner Plan Duplicate', () => {
  test.describe.configure({ mode: 'serial', retries: 0 });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('owner');
  });

  // 72628: Duplicate creates a copy with exact name format
  test('duplicate creates a copy named with (copy) suffix and keeps the original name', async ({ page }) => {
    await allure.allureId('72628');
    const planName = PLANS.ownerDuplicateSource.name;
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
 * 71830: письмо тому, с кем поделились планом. Приглашать нужно того, кого в план ещё не приглашали (повторное приглашение
 * письма не шлёт), а план неудаляем — поэтому приглашается свежий временный коуч, а не постоянный аккаунт.
 * Без ретраев: создаётся пользователь и уходят письма; коуч деактивируется в finally.
 */
test.describe('Owner Plan Invitation Email', () => {
  test.describe.configure({ retries: 0, timeout: TIMEOUTS.long * 4 });

  test('invitee gets an email that the plan is shared with a link to it', async ({ page, browser, baseURL, loginAs }) => {
    await allure.allureId('71830');
    const invitee = newTempCoach();

    try {
      await createTempCoach(browser, baseURL, invitee);
      await loginAs('usersOwner');
      const planPage = new PlanPage(page);
      await planPage.goto();
      await planPage.search(PLANS.usersInvited.name);
      await planPage.viewPlan(PLANS.usersInvited.name);

      const sharedAt = new Date();
      await planPage.inviteUser(invitee.fullName);

      // Письмо приглашённому: тема, кто и каким планом поделился, ссылка на план
      const mail = await waitForEmail({ to: invitee.email, since: sharedAt, subject: "You've been invited to a practice plan" });
      expect(mail.text).toContain(`${PEOPLE.usersOwner.name} shared the practice plan "${PLANS.usersInvited.name}" with you`);
      expect(findLink(mail, '/practice-plans/'), 'The link should lead to the plan on the stand').toContain(baseURL!);
    } finally {
      await deactivateUserIfActive(browser, baseURL, invitee.emailKey);
    }
  });
});

/**
 * Чтение: открывает постоянный план стенда, ничего не создаёт и не меняет (отдельно от serial-групп, на любом воркере).
 */
test.describe('Owner Plan Row Navigation', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('owner');
  });

  // 72620: Opening own plan row navigates to view screen, not edit
  test('own plan row click does not open the plan, View opens the view screen with a separate Edit button', async ({ page }) => {
    await allure.allureId('72620');
    // План, который никто не дублирует и не правит: копии «<имя> (copy)» попадали бы в тот же поиск по подстроке
    const planName = PLANS.coachInvited.name;
    const planPage = new PlanPage(page);

    // [step 1] Перейти в Practice Plans > My Plans
    await planPage.goto();
    await planPage.search(planName);
    await expect(planPage.getPlanCard(planName)).toBeVisible({ timeout: TIMEOUTS.long });

    // [step 2] Нажать на строку своего плана (не на кнопку edit)
    // РАСХОЖДЕНИЕ(72620): клик по строке плана ничего не открывает — view-экран открывает только ссылка View на карточке
    await planPage.clickPlanRow(planName);
    await expect(planPage.page, 'The row click should not leave the plans list').toHaveURL(/\/practice-plans$/);
    await expect(planPage.getPlanCard(planName), 'The list should stay in place after the row click').toBeVisible();
    await expect(planPage.getPlanDetailHeading(planName), 'The plan should not be opened by the row click').toBeHidden();
    await planPage.viewPlan(planName);

    // [step 2.1] exp открылся view-экран плана, а не форма редактирования
    await expect(planPage.getPlanDetailHeading(planName)).toBeVisible();
    await expect(planPage.editPlanHeading, 'The form of editing should not be opened').toBeHidden();

    // [step 2.2] exp кнопка edit доступна отдельно на этом экране
    await expect(planPage.planDetailEditButton).toBeVisible();
  });
});
