import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { PlanPage } from '../../pages/plan-page';
import { CREDENTIALS, PEOPLE, PLANS, STAND, TIMEOUTS, sharedTestPassword, tempEmail } from '../../config';
import { AthletePage } from '../../pages/athlete-page';
import { deactivateCreatedUser } from '../../helpers/deactivate-user';
import { findLink, waitForEmail } from '../../helpers/mailbox';
import { openSession } from '../../helpers/session';
import { recallEntity, rememberEntity } from '../../helpers/test-data-store';

/**
 * Свой план атлета — копия «Prebuilt Base Plan (copy)» из 72631 (планы не удаляются); 72613 открывает Edit любой
 * такой копии. Хранилище даёт понятную ошибку, если 72631 ещё ни разу не запускался
 */
const DUPLICATE_PLAN_TEST = 'athlete cannot duplicate invited plan but can duplicate Prebuilt plan';

/**
 * 13 — Practice Plans for Athlete role.
 * Athlete tests run sequentially within the role.
 */
test.describe('Athlete Plan Tests', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('athlete');
  });

  // 72609: Athlete cannot edit invited plan
  test('athlete cannot edit invited plan', async ({ page }) => {
    await allure.allureId('72609');
    const planPage = new PlanPage(page);

    // [step 1] Зайти атлетом, перейти в Plan > Invited
    await planPage.goto();
    await planPage.goToInvited();

    // [step 2] План, на который атлет только приглашён (не владелец), есть на вкладке и без Edit.
    // Сначала — что карточка есть: на пустой вкладке проверка «нет Edit» проходила впустую (REVIEW-PLAN 2.4)
    const invitedPlan = planPage.getPlanCard(PLANS.athleteInvited.name);
    await expect(invitedPlan, 'Invited plan card should be visible (created by tests/setup)').toBeVisible({ timeout: TIMEOUTS.long });
    await expect(planPage.getPlanCardEditLink(PLANS.athleteInvited.name), 'Edit link should not be visible on invited plan card').toBeHidden();
  });

  // 72622: Athlete does not see Org Plans tab
  test('athlete does not see Org Plans tab', async ({ page }) => {
    await allure.allureId('72622');
    const planPage = new PlanPage(page);

    // [step 1] Перейти в Practice Plans
    await planPage.goto();

    // [step 1.1] exp нет вкладки Org Plans
    await expect(planPage.orgPlansTab).not.toBeVisible();
  });

  // 72625: Athlete sees Prebuilt Plans tab, Parent does not — часть атлета (часть родителя — parent/13)
  test('athlete sees Prebuilt Plans tab', async ({ page }) => {
    await allure.allureId('72625');
    const planPage = new PlanPage(page);

    // [step 1] Перейти в Practice Plans
    await planPage.goto();

    // [step 1.1] exp Атлет: есть вкладка Prebuilt Plans (добавлена намеренно, 2026-11)
    await expect(planPage.prebuiltTab, 'Prebuilt tab should be visible for athlete').toBeVisible();
  });

  // 72604: Non-sysadmin roles do not see Prebuilt checkbox — часть athlete (owner, coach — в своих папках)
  test('athlete does not see Prebuilt checkbox in New Plan', async ({ page }) => {
    await allure.allureId('72604');
    const planPage = new PlanPage(page);

    // [step 1] Перейти в New Plan (clickNewPlan ждёт заголовок формы)
    await planPage.goto();
    await planPage.clickNewPlan();

    // [step 1.1] exp нет чекбокса Make this a Prebuilt Plan
    await expect(planPage.prebuiltCheckbox, 'Prebuilt checkbox should not be visible for athlete').toBeHidden();

    await planPage.cancelButton.click();
  });
});

/**
 * Неудаляемое действие: каждый прогон создаёт у атлета копию Prebuilt-плана «<имя> (copy)» (согласовано
 * с пользователем 2026-11-23). Отдельная группа с retries: 0 — ретрай общей serial-группы повторил бы Duplicate (AGENTS §7).
 */
test.describe('Athlete Plan Duplicate', () => {
  test.describe.configure({ mode: 'serial', retries: 0 });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('athlete');
  });

  // 72631: Athlete cannot duplicate a plan (кроме Prebuilt)
  test(DUPLICATE_PLAN_TEST, async ({ page }) => {
    await allure.allureId('72631');
    const planPage = new PlanPage(page);

    // [step 1] Перейти в Practice Plans > Invited (свой план атлета появляется только на шаге 4 — его My Plans проверяется там)
    await planPage.goto();
    await planPage.goToInvited();

    // [step 2] exp на карточке плана нет Duplicate (сначала — что карточка есть)
    const invitedPlan = PLANS.athleteInvited.name;
    await expect(planPage.getPlanCard(invitedPlan), 'Invited plan card should be visible (created by tests/setup)').toBeVisible({ timeout: TIMEOUTS.long });
    await expect(planPage.getPlanCardDuplicateButton(invitedPlan), 'Duplicate should not be available on invited plan').toBeHidden();

    // [step 3] Перейти в Prebuilt план → exp есть Duplicate. Постоянный план из tests/setup:
    // первый план вкладки мог оказаться планом sysadmin/13, с которого параллельно снимают Prebuilt (72614)
    const prebuiltPlan = PLANS.prebuilt.name;
    await planPage.goToPrebuilt();
    await planPage.search(prebuiltPlan);
    await expect(planPage.getPlanCard(prebuiltPlan), 'Prebuilt plan should be visible (created by tests/setup)').toBeVisible({ timeout: TIMEOUTS.long });
    await expect(planPage.getPlanCardDuplicateButton(prebuiltPlan), 'Duplicate should be available on Prebuilt plan').toBeVisible();

    // [step 4] Нажать Duplicate → exp пребилд план дублировался: открылся Edit новой копии
    const copyPath = await planPage.duplicatePlanFromCard(prebuiltPlan);
    const copyName = `${prebuiltPlan} (copy)`;
    await expect(planPage.nameInput).toHaveValue(copyName);

    // Копия — в My Plans. Ищем по id: одноимённые копии прошлых прогонов тоже там
    await planPage.goto();
    await planPage.search(copyName);
    await expect(planPage.searchInput).toHaveValue(copyName);
    const copyCard = planPage.getPlanCardByPath(copyPath);
    await expect(copyCard, 'New copy of Prebuilt plan should be in My Plans').toBeVisible({ timeout: TIMEOUTS.long });
    rememberEntity('athlete', 'plan', { name: copyName });

    // [step 2, My Plans] exp на собственном плане атлета (копии) тоже нет Duplicate
    await expect(planPage.getCardDuplicateButton(copyCard), 'Duplicate should not be available on own plan').toBeHidden();
  });

  // 72613: Non-sysadmin roles do not see Prebuilt checkbox in Edit — часть athlete (owner, coach — в своих папках).
  // В этой группе, после 72631: на чистом checkout (CI) своего плана атлета ещё нет. Сам тест ничего не создаёт
  test('athlete does not see Prebuilt checkbox in Edit', async ({ page }) => {
    await allure.allureId('72613');
    const planName = recallEntity<{ name: string }>('athlete', 'plan', DUPLICATE_PLAN_TEST).name;
    const planPage = new PlanPage(page);

    // [step 1] Открыть Edit на собственном плане
    await planPage.goto();
    await planPage.search(planName);
    await expect(planPage.getPlanCard(planName)).toBeVisible({ timeout: TIMEOUTS.long });
    await planPage.editPlanFromCard(planName);
    await expect(planPage.editPlanHeading).toBeVisible();
    await expect(planPage.nameInput).toHaveValue(planName);

    // [step 1.1] exp нет чекбокса Make this a Prebuilt Plan
    await expect(planPage.prebuiltCheckbox, 'Prebuilt checkbox should not be visible in Edit for athlete').toBeHidden();
  });

  // 71642: View Plan athlete. В этой группе, после 72631: свой план атлета — копия из 72631 (на чистом CI её ещё нет)
  test('athlete sees own plans by default, invited plans and Prebuilt plans', async ({ page }) => {
    await allure.allureId('71642');
    const ownPlan = recallEntity<{ name: string }>('athlete', 'plan', DUPLICATE_PLAN_TEST).name;
    const planPage = new PlanPage(page);

    // [step 1] Зайти атлетом в Plans → exp есть My Plans, Invited, Prebuilt
    await planPage.goto();
    await expect(planPage.myPlansTab).toBeVisible();
    await expect(planPage.invitedTab).toBeVisible();
    await expect(planPage.prebuiltTab).toBeVisible();

    // [step 2] exp по умолчанию открыта My Plans, показаны собственные планы (проверяем один план из хранилища — не весь список)
    await expect(planPage.myPlansTab, 'My Plans should be selected by default').toHaveAttribute('aria-selected', 'true');
    await planPage.search(ownPlan);
    await expect(planPage.getPlanCard(ownPlan), 'Own plan should be listed in My Plans').toBeVisible({ timeout: TIMEOUTS.long });

    // [step 3] Зайти в Invited → exp показан приглашённый план (создан tests/setup)
    await planPage.goToInvited();
    await planPage.search(PLANS.athleteInvited.name);
    await expect(planPage.getPlanCard(PLANS.athleteInvited.name), 'Invited plan should be listed').toBeVisible({ timeout: TIMEOUTS.long });

    // [step 4] Зайти в Prebuilt → exp видны Prebuilt-планы (постоянный план из tests/setup)
    await planPage.goToPrebuilt();
    await planPage.search(PLANS.prebuilt.name);
    await expect(planPage.getPlanCard(PLANS.prebuilt.name), 'Prebuilt plan should be listed').toBeVisible({ timeout: TIMEOUTS.long });
  });
});

/**
 * 71717 начинается с письма-приглашения, а приглашать нужно того, кого в план ещё не приглашали (повторное приглашение письма
 * не шлёт): свежий атлет организации пользователей и постоянный план `PLANS.usersInvited`. Группа без ретраев: создаётся
 * неудаляемый атлет, деактивируется в finally.
 */
test.describe('Athlete Invited Plan Email', () => {
  test.describe.configure({ retries: 0 });
  test.setTimeout(TIMEOUTS.long * 8);

  /**
   * 71717 View invited plan as athlete
   * [precondition] Пригласить атлета в план (в кейсе приглашает коуч; здесь owner — права приглашающего на шаги атлета не влияют)
   * [step 1] Атлет получает письмо-приглашение → [step 2] ссылка из письма открывает план: название, duration, дриллы и их порядок
   * как у приглашающего → [step 3] редактирование запрещено → [step 4] план появился в Plans > Invited
   */
  test('athlete views invited plan opened from the invite email', async ({ browser, baseURL }) => {
    await allure.allureId('71717');
    const plan = PLANS.usersInvited;
    const stamp = Date.now();
    const athlete = {
      firstName: `Invited${stamp}`,
      lastName: 'Athlete',
      email: tempEmail('athlete', stamp),
      password: sharedTestPassword(),
    };
    let created = false;
    const owner = await openSession(browser, baseURL, CREDENTIALS.usersOwner);

    try {
      const ownerPlans = new PlanPage(owner.tab);
      await new AthletePage(owner.tab).goto();
      await new AthletePage(owner.tab).createAthlete({ ...athlete, confirmPassword: athlete.password, graduationYear: STAND.graduationYear, team: STAND.teams.users, gender: 'Male' });
      created = true;

      await ownerPlans.goto();
      await ownerPlans.search(plan.name);
      await ownerPlans.viewPlan(plan.name);
      await expect(ownerPlans.segmentRows.first()).toBeVisible({ timeout: TIMEOUTS.long });
      const expectedSegments = await ownerPlans.segmentRows.allTextContents();
      const sharedAt = new Date();
      await ownerPlans.inviteUser(`${athlete.firstName} ${athlete.lastName}`);

      // [step 1] письмо-приглашение
      const mail = await waitForEmail({ to: athlete.email, since: sharedAt, subject: "You've been invited to a practice plan" });
      expect(mail.text).toContain(`${PEOPLE.usersOwner.name} shared the practice plan "${plan.name}" with you`);

      const athleteSession = await openSession(browser, baseURL, athlete);
      try {
        const athletePlans = new PlanPage(athleteSession.tab);
        // [step 2] ссылка открывает план: название, длительность и порядок дриллов совпадают с планом приглашающего
        await athleteSession.tab.goto(findLink(mail, '/practice-plans/'));
        await expect(athletePlans.getPlanDetailHeading(plan.name), 'The link should open the invited plan').toBeVisible({ timeout: TIMEOUTS.long });
        await expect(athletePlans.segmentRows, 'Drills, durations and their order should match the inviter plan').toHaveText(expectedSegments);

        // [step 3] редактирование запрещено
        await expect(athletePlans.planDetailEditButton, 'Athlete cannot edit the invited plan').toBeHidden();

        // [step 4] план появился в Plans > Invited
        await athletePlans.goto();
        await athletePlans.goToInvited();
        await expect(athletePlans.getPlanCard(plan.name), 'The plan should appear in Invited').toBeVisible({ timeout: TIMEOUTS.long });
      } finally {
        await athleteSession.context.close();
      }
    } finally {
      try {
        if (created) await deactivateCreatedUser(browser, baseURL, athlete.email);
      } finally {
        await owner.context.close();
      }
    }
  });
});

/**
 * Чтение: ничего не создаёт и не меняет, идёт на любом воркере отдельно от serial-группы.
 */
test.describe('Athlete Plan Row Navigation', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('athlete');
  });

  // 72621: Opening invited plan row navigates to view screen
  test('invited plan row click does not open the plan, View opens the view screen', async ({ page }) => {
    await allure.allureId('72621');
    const planName = PLANS.athleteInvited.name;
    const planPage = new PlanPage(page);

    // [step 1] Зайти атлетом, перейти в Practice Plans > Invited
    await planPage.goto();
    await planPage.goToInvited();
    await planPage.search(planName);
    await expect(planPage.getPlanCard(planName)).toBeVisible({ timeout: TIMEOUTS.long });

    // [step 2] Нажать на строку invited-плана
    // РАСХОЖДЕНИЕ(72621): клик по строке плана ничего не открывает — view-экран открывает только ссылка View на карточке
    await planPage.clickPlanRow(planName);
    await expect(planPage.page, 'The row click should not leave the plans list').toHaveURL(/\/practice-plans$/);
    await expect(planPage.getPlanCard(planName), 'The list should stay in place after the row click').toBeVisible();
    await expect(planPage.getPlanDetailHeading(planName), 'The plan should not be opened by the row click').toBeHidden();
    await planPage.viewPlan(planName);

    // [step 2.1] exp открылся view-экран плана
    await expect(planPage.getPlanDetailHeading(planName)).toBeVisible();
  });
});

/**
 * 72619 идёт под Athlete организации пользователей: у него нет своих планов, а у других пользователей организации
 * планы есть (Users Invited Plan). Чтение, ничего не создаёт.
 */
test.describe('Athlete Plan Empty State', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersAthlete');
  });

  // 72619: Empty tab shows empty state, not another user's plans
  test('empty My Plans shows the empty state without plans of other users', async ({ page }) => {
    await allure.allureId('72619');
    const planPage = new PlanPage(page);

    // [step 1] Перейти в Practice Plans, остаться на My Plans
    await planPage.goto();
    await expect(planPage.myPlansTab, 'My Plans should be selected by default').toHaveAttribute('aria-selected', 'true');

    // [step 1.1] exp показано пустое состояние
    await expect(planPage.emptyState).toBeVisible({ timeout: TIMEOUTS.long });

    // [step 1.2] exp планы других юзеров организации не отображаются (план owner есть на вкладке Invited, не в My Plans)
    await expect(planPage.getPlanCard(PLANS.usersInvited.name)).toBeHidden();
    await planPage.goToInvited();
    await expect(planPage.getPlanCard(PLANS.usersInvited.name), 'The plan of the owner exists in the organization').toBeVisible({ timeout: TIMEOUTS.long });
  });
});
