import { test, expect, type Browser, type Locator, type Page } from '@playwright/test';
import { SignInPage } from '../pages/sign-in-page';
import { OrgSignUpPage } from '../pages/org-signup-page';
import { TeamPage } from '../pages/team-page';
import { AthletePage } from '../pages/athlete-page';
import { CoachPage } from '../pages/coach-page';
import { ParentPage } from '../pages/parent-page';
import { ManageUsersPage } from '../pages/manage-users-page';
import { ScorecardTemplatePage } from '../pages/scorecard-template-page';
import { EvaluationPage } from '../pages/evaluation-page';
import { PlanPage } from '../pages/plan-page';
import { SkillPage } from '../pages/skill-page';
import { DrillPage } from '../pages/drill-page';
import { EasyJoinPage } from '../pages/easy-join-page';
import { SignUpPage } from '../pages/sign-up-page';
import { CREDENTIALS, LIBRARY, ORGANIZATIONS, PEOPLE, PLANS, STAND, TIMEOUTS, sharedTestPassword } from '../config';
import { canSignIn } from '../helpers/supabase-auth';

/**
 * Развёртывание постоянных аккаунтов и данных стенда — `npm run stand:bootstrap` (docs/stand-bootstrap.md).
 * Не тест, а подготовка нового стенда или нового тестового ящика: проект setup, в test:all и CI не входит.
 *
 * Идемпотентно: каждый шаг сначала проверяет, есть ли уже его данные (аккаунты — входом по API), и создаёт
 * только недостающее, поэтому после сбоя запуск можно просто повторить. Всё создаваемое — неудаляемое
 * (организации, пользователи, шаблон, планы, один отчёт оценки); команды удалить можно, но тесты на них держатся.
 *
 * Все аккаунты — plus-адреса тестового ящика (PEOPLE в config.ts), пароль общий — ANKOR_TEST_PASSWORD.
 */

type Person = (typeof PEOPLE)[keyof typeof PEOPLE];

// Общий пароль, а не пароль owner: ANKOR_OWNER_PASSWORD в окружении мог бы подменить его и создать аккаунты с другим паролем
const PASSWORD = sharedTestPassword();
/** Телефон админа организации — обязательное поле регистрации */
const ORG_ADMIN_PHONE = '5555550100';
const RELATIONSHIP = 'Mother';

/** Вход через форму (setup не пользуется loginAs, AGENTS §8) */
async function signIn(page: Page, email: string, password: string): Promise<void> {
  const signInPage = new SignInPage(page);
  await signInPage.goto();
  await signInPage.login(email, password);
  await expect(signInPage.navHome, `${email} should be signed in`).toBeVisible({ timeout: TIMEOUTS.long });
}

/**
 * Есть ли запись в списке после поиска: ждём строку или карточку до EXISTS_TIMEOUT. Мгновенная проверка ошибалась —
 * список ещё не успевал отфильтроваться, и bootstrap пытался создать дубликат существующей команды. Ждать «остались
 * только найденные строки» тоже нельзя: пустой результат поиска таблица показывает без строки заголовков.
 * Отсутствие = запись не появилась за это время; ошибка ожидания здесь — ответ «нет», а не сбой.
 */
const EXISTS_TIMEOUT = TIMEOUTS.long;
async function appears(locator: Locator): Promise<boolean> {
  return expect(locator).toBeVisible({ timeout: EXISTS_TIMEOUT }).then(() => true, () => false);
}

/**
 * Зарегистрировать организацию с owner, если его аккаунта ещё нет (регистрация создаёт и первую команду).
 * В отдельном контексте браузера: регистрация сразу входит под новым owner, и следующий вход через форму в той же
 * вкладке не нашёл бы формы
 */
async function ensureOrganization(browser: Browser, baseURL: string | undefined, owner: Person, organizationName: string, teamName: string): Promise<void> {
  if (await canSignIn(owner.email, PASSWORD)) return;
  const context = await browser.newContext({ baseURL });
  try {
    const page = await context.newPage();
    const signUpPage = new OrgSignUpPage(page);
    await signUpPage.goto();
    await signUpPage.createOrganization({
      adminFirstName: owner.firstName,
      adminLastName: owner.lastName,
      adminEmail: owner.email,
      adminPhone: ORG_ADMIN_PHONE,
      password: PASSWORD,
      organizationName,
      sport: STAND.sport,
      gender: STAND.orgGender,
      teamName,
    });
    await expect(page).not.toHaveURL(/org-signup/, { timeout: TIMEOUTS.long });
  } finally {
    await context.close();
  }
  await expect.poll(() => canSignIn(owner.email, PASSWORD), { message: `${owner.email} should be able to sign in`, timeout: TIMEOUTS.long }).toBe(true);
}

/** Создать skill библиотеки, если его нет (под owner организации библиотеки) */
async function ensureSkill(page: Page, skill: { name: string; category: string; level: string; description: string }): Promise<void> {
  const skillPage = new SkillPage(page);
  await skillPage.goto();
  await skillPage.search(skill.name);
  if (await appears(skillPage.getSkillCard(skill.name))) return;
  await skillPage.clickCreateSkill();
  await skillPage.createSkill(skill);
  await skillPage.search(skill.name);
  await expect(skillPage.getSkillCard(skill.name)).toBeVisible({ timeout: TIMEOUTS.long });
}

/** Создать drill библиотеки, если его нет (под owner организации библиотеки) */
async function ensureDrill(page: Page, drill: { name: string; segment: string; description?: string; duration?: string; minPlayers?: string; maxPlayers?: string; minAge?: string; maxAge?: string; skills: readonly string[] }): Promise<void> {
  const drillPage = new DrillPage(page);
  await drillPage.goto();
  await drillPage.search(drill.name);
  if (await appears(drillPage.getCard(drill.name))) return;
  await drillPage.clickNewDrill();
  await drillPage.fillName(drill.name);
  await drillPage.selectSegment(drill.segment);
  if (drill.description) await drillPage.fillDescription(drill.description);
  if (drill.duration) await drillPage.fillDuration(drill.duration);
  if (drill.minPlayers) await drillPage.fillMinPlayers(drill.minPlayers);
  if (drill.maxPlayers) await drillPage.fillMaxPlayers(drill.maxPlayers);
  if (drill.minAge) await drillPage.fillMinAge(drill.minAge);
  if (drill.maxAge) await drillPage.fillMaxAge(drill.maxAge);
  for (const skill of drill.skills) await drillPage.addSkillMapping(skill);
  await drillPage.clickCreate();
  await expect(drillPage.getDetailHeading(drill.name)).toBeVisible({ timeout: TIMEOUTS.long });
}

/** Создать команду, если её нет (под owner её организации) */
async function ensureTeam(page: Page, name: string): Promise<void> {
  const teamPage = new TeamPage(page);
  await teamPage.goto();
  await teamPage.search(name);
  if (!(await appears(teamPage.getTeamRow(name)))) {
    await teamPage.createTeam({ name, active: true });
  }
  await teamPage.search(name);
  await expect(teamPage.getTeamRow(name)).toBeVisible({ timeout: TIMEOUTS.long });
}

/** Создать атлета, если его аккаунта нет. Возвращает true, если создан сейчас */
async function ensureAthlete(page: Page, athlete: Person, team: string, gender: 'Male' | 'Female'): Promise<boolean> {
  if (await canSignIn(athlete.email, PASSWORD)) return false;
  const athletePage = new AthletePage(page);
  await athletePage.goto();
  await athletePage.createAthlete({
    firstName: athlete.firstName,
    lastName: athlete.lastName,
    email: athlete.email,
    password: PASSWORD,
    confirmPassword: PASSWORD,
    graduationYear: STAND.graduationYear,
    team,
    gender,
  });
  await expect.poll(() => canSignIn(athlete.email, PASSWORD), { message: `${athlete.email} should be able to sign in`, timeout: TIMEOUTS.long }).toBe(true);
  return true;
}

/** Создать коуча, если его аккаунта нет */
async function ensureCoach(page: Page, coach: Person): Promise<void> {
  if (await canSignIn(coach.email, PASSWORD)) return;
  const coachPage = new CoachPage(page);
  await coachPage.goto();
  await coachPage.createCoach({ firstName: coach.firstName, lastName: coach.lastName, email: coach.email, password: PASSWORD, confirmPassword: PASSWORD });
  await expect.poll(() => canSignIn(coach.email, PASSWORD), { message: `${coach.email} should be able to sign in`, timeout: TIMEOUTS.long }).toBe(true);
}

/** Создать родителя с детьми (по полным именам атлетов), если его аккаунта нет */
async function ensureParent(page: Page, parent: Person, children: readonly string[]): Promise<void> {
  if (await canSignIn(parent.email, PASSWORD)) return;
  const parentPage = new ParentPage(page);
  await parentPage.goto();
  await parentPage.clickNewParent();
  await parentPage.fillParentForm({ firstName: parent.firstName, lastName: parent.lastName, email: parent.email, password: PASSWORD, confirmPassword: PASSWORD });
  await parentPage.selectRelationship(RELATIONSHIP);
  for (const child of children) await parentPage.selectAthlete(child);
  await parentPage.submitNewParent();
  await expect.poll(() => canSignIn(parent.email, PASSWORD), { message: `${parent.email} should be able to sign in`, timeout: TIMEOUTS.long }).toBe(true);
}

/** Выставить роль пользователю в Manage Users (Admin, Owner), если она другая */
async function ensureRole(page: Page, user: Person, role: 'Admin' | 'Owner'): Promise<void> {
  const usersPage = new ManageUsersPage(page);
  const row = await usersPage.findUser(user.email);
  if (!(await usersPage.getRoleCell(row, role).isVisible())) {
    await usersPage.openEdit(row);
    await usersPage.fillEditForm({ role });
    await usersPage.save();
  }
  await usersPage.findUser(user.email, (r) => expect(usersPage.getRoleCell(r, role), `${user.name} should have role ${role}`).toBeVisible({ timeout: TIMEOUTS.short }));
}

/**
 * Есть ли у атлета хоть один отчёт — по его собственному списку, под ним самим в отдельном контексте браузера.
 * Список отчётов организации для owner показывает только последние 20: старый отчёт атлета вытесняется новыми Submit
 * (их каждый прогон 12-evaluations), и по списку owner'а его уже не найти — bootstrap отправил бы лишний неудаляемый
 * отчёт. Атлет видит только свои отчёты, их немного.
 */
async function athleteHasReport(browser: Browser, baseURL: string | undefined, athlete: Person): Promise<boolean> {
  const context = await browser.newContext({ baseURL });
  try {
    const tab = await context.newPage();
    await signIn(tab, athlete.email, PASSWORD);
    const evaluationPage = new EvaluationPage(tab);
    await evaluationPage.gotoReports();
    return await appears(evaluationPage.reportCards.first());
  } finally {
    await context.close();
  }
}

/**
 * Отчёт оценки команды, если у атлета ещё нет ни одного: Submit неудаляем, поэтому только при отсутствии (athleteHasReport).
 * Submit оценивает всю команду, поэтому у каждого оцениваемого атлета своя команда. Выполняется под owner (page).
 */
async function ensureReport(page: Page, browser: Browser, baseURL: string | undefined, athlete: Person, team: string, skill: string): Promise<void> {
  if (await athleteHasReport(browser, baseURL, athlete)) return;
  const evaluationPage = new EvaluationPage(page);
  await evaluationPage.goto();
  await evaluationPage.clickNewEvaluation();
  await evaluationPage.selectScorecardTemplate(STAND.evaluationTemplate.name);
  await evaluationPage.selectTeam(team);
  await evaluationPage.addSkill(skill);
  await evaluationPage.rateCategory(4);
  await evaluationPage.waitForSubmitEnabled();
  await evaluationPage.submit();
  // Новый отчёт — самый новый в списке организации, значит на первой странице
  await evaluationPage.gotoReports();
  await expect(evaluationPage.getReportCardsOfAthlete(athlete.name).first()).toBeVisible({ timeout: TIMEOUTS.long });
}

/** Видит ли приглашённый план на вкладке Invited: вход под ним в отдельном контексте браузера */
async function seesInvitedPlan(browser: Browser, baseURL: string | undefined, invitee: Person, planName: string): Promise<boolean> {
  const context = await browser.newContext({ baseURL });
  try {
    const tab = await context.newPage();
    await signIn(tab, invitee.email, PASSWORD);
    const planPage = new PlanPage(tab);
    await planPage.goto();
    await planPage.goToInvited();
    await planPage.search(planName);
    return await appears(planPage.getPlanCard(planName));
  } finally {
    await context.close();
  }
}

/** План owner с одним дриллом, если его ещё нет (планы неудаляемы). После вызова открыт список My Plans с поиском по имени */
async function ensurePlan(page: Page, name: string): Promise<void> {
  const planPage = new PlanPage(page);
  await planPage.goto();
  await planPage.search(name);
  if (!(await appears(planPage.getPlanCard(name)))) {
    await planPage.clickNewPlan();
    await planPage.fillPlanForm({ name });
    await planPage.addFirstDrill();
    await planPage.savePlanAndReturnToMyPlans();
    await planPage.search(name);
    await expect(planPage.getPlanCard(name)).toBeVisible({ timeout: TIMEOUTS.long });
  }
}

/**
 * План owner, в который приглашён пользователь. Создание плана и приглашение проверяются по отдельности: после сбоя
 * между ними (план есть, приглашения нет) повторный запуск не должен считать работу сделанной — вкладка Invited осталась бы
 * пустой, а тесты, которым план нужен, проходили бы впустую
 */
async function ensureInvitedPlan(page: Page, browser: Browser, baseURL: string | undefined, plan: { name: string; invitee: string }, invitee: Person): Promise<void> {
  await ensurePlan(page, plan.name);
  const planPage = new PlanPage(page);
  if (!(await seesInvitedPlan(browser, baseURL, invitee, plan.name))) {
    await planPage.goto();
    await planPage.search(plan.name);
    await planPage.viewPlan(plan.name);
    await planPage.inviteUser(plan.invitee);
    if (!(await seesInvitedPlan(browser, baseURL, invitee, plan.name))) {
      throw new Error(`${invitee.name} should see the invited plan "${plan.name}" after the invitation`);
    }
  }
}

/** Шаблон оценки с четырьмя навыками (STAND.evaluationTemplate) в организации, под owner которой открыта страница */
async function ensureEvaluationTemplate(page: Page): Promise<void> {
  const template = STAND.evaluationTemplate;
  const templatesPage = new ScorecardTemplatePage(page);
  await templatesPage.goto();
  await templatesPage.search(template.name);
  if (!(await appears(templatesPage.getRow(template.name)))) {
    await templatesPage.createScorecardWithSkills({ name: template.name, categoryName: template.category, skills: template.skills });
    await templatesPage.search(template.name);
  }
  await expect(templatesPage.getRow(template.name)).toBeVisible({ timeout: TIMEOUTS.long });

  // У навыков должны быть разные видео: окно выбора навыков в оценке показывает по одному пункту на видео
  // (шаблон, созданный первой версией bootstrap, получил всем навыкам одно видео — здесь он исправляется)
  await templatesPage.openEditMenu(template.name);
  await expect(templatesPage.linkedVideoSelects).toHaveCount(template.skills.length, { timeout: TIMEOUTS.long });
  const videos: string[] = [];
  for (let i = 0; i < template.skills.length; i++) videos.push(await templatesPage.linkedVideoSelects.nth(i).inputValue());
  if (new Set(videos).size !== videos.length) {
    for (let i = 1; i < template.skills.length; i++) await templatesPage.selectDistinctVideo(i);
    await templatesPage.saveScorecard();
  } else {
    await templatesPage.goto();
  }
}

test.describe('Bootstrap test stand', () => {
  // Без ретраев: повтор регистрации или Submit скрыл бы настоящую причину сбоя; повторный запуск идемпотентен
  test.describe.configure({ mode: 'serial', retries: 0, timeout: TIMEOUTS.long * 10 });

  test('main organization with its owner and first team', async ({ browser, baseURL }) => {
    await ensureOrganization(browser, baseURL, PEOPLE.owner, ORGANIZATIONS.owner.name, STAND.teams.main);
  });

  test('teams of the main organization', async ({ page }) => {
    await signIn(page, PEOPLE.owner.email, PASSWORD);
    await ensureTeam(page, STAND.teams.main);
    await ensureTeam(page, STAND.teams.primary);
    await ensureTeam(page, STAND.teams.evaluated);
    await ensureTeam(page, STAND.teams.first);
    await ensureTeam(page, STAND.teams.second);
    await ensureTeam(page, STAND.teams.workout);
    await ensureTeam(page, STAND.teams.twoOrgs);
  });

  test('evaluation template', async ({ page }) => {
    await signIn(page, PEOPLE.owner.email, PASSWORD);
    await ensureEvaluationTemplate(page);
  });

  test('evaluation template with six categories', async ({ page }) => {
    // Для 71493 «не больше 5 категорий ниже 3»: шаблон неудаляем, создаётся один раз
    const template = STAND.evaluationTemplateSix;
    await signIn(page, PEOPLE.owner.email, PASSWORD);
    const templatesPage = new ScorecardTemplatePage(page);
    await templatesPage.goto();
    await templatesPage.search(template.name);
    if (!(await appears(templatesPage.getRow(template.name)))) {
      await templatesPage.createScorecardWithCategories({ name: template.name, categories: template.categories });
      await templatesPage.search(template.name);
    }
    await expect(templatesPage.getRow(template.name)).toBeVisible({ timeout: TIMEOUTS.long });
  });

  test('athletes, coach and parent of the main organization', async ({ page }) => {
    await signIn(page, PEOPLE.owner.email, PASSWORD);
    await ensureAthlete(page, PEOPLE.athlete, STAND.teams.primary, 'Female');
    await ensureAthlete(page, PEOPLE.evaluatedAthlete, STAND.teams.evaluated, 'Male');
    await ensureAthlete(page, PEOPLE.workoutAthlete, STAND.teams.workout, 'Male');
    await ensureAthlete(page, PEOPLE.twoOrgsAthlete, STAND.teams.twoOrgs, 'Female');
    await ensureCoach(page, PEOPLE.coach);
    await ensureParent(page, PEOPLE.parent, [PEOPLE.athlete.name]);
    await ensureParent(page, PEOPLE.twoOrgsParent, [PEOPLE.twoOrgsAthlete.name]);
  });

  test('first evaluation reports of the role athlete and the evaluated athlete', async ({ page, browser, baseURL }) => {
    // Тесты 17-evaluation-reports видят отчёты обоих атлетов, не дожидаясь Submit из 12-evaluations (роли идут
    // параллельно). Submit оценивает всю команду, поэтому у каждого атлета своя команда
    await signIn(page, PEOPLE.owner.email, PASSWORD);
    await ensureReport(page, browser, baseURL, PEOPLE.athlete, STAND.teams.primary, STAND.evaluationTemplate.skills[0]);
    await ensureReport(page, browser, baseURL, PEOPLE.evaluatedAthlete, STAND.teams.evaluated, STAND.evaluationTemplate.skills[0]);
    // У Workout Athlete отчёт должен быть до теста 71563: тест ждёт, пока самый новый отчёт атлета сменится
    await ensureReport(page, browser, baseURL, PEOPLE.workoutAthlete, STAND.teams.workout, STAND.evaluationTemplate.skills[0]);
  });

  test('admin and logout admin of the main organization', async ({ page }) => {
    await signIn(page, PEOPLE.owner.email, PASSWORD);
    // Роли Admin и Owner выдаются в Manage Users: пользователь создаётся коучем, затем роль меняется
    await ensureCoach(page, PEOPLE.admin);
    await ensureRole(page, PEOPLE.admin, 'Admin');
    await ensureCoach(page, PEOPLE.logoutAdmin);
    await ensureRole(page, PEOPLE.logoutAdmin, 'Admin');
  });

  test('first and second team athletes with one report each and their parent', async ({ page, browser, baseURL }) => {
    await signIn(page, PEOPLE.owner.email, PASSWORD);
    await ensureAthlete(page, PEOPLE.firstAthlete, STAND.teams.first, 'Female');
    // Единственные отчёты неоцениваемых атлетов (71604): в каждой из двух команд должен быть только свой атлет.
    await ensureReport(page, browser, baseURL, PEOPLE.firstAthlete, STAND.teams.first, STAND.evaluationTemplate.skills[0]);
    await ensureAthlete(page, PEOPLE.secondAthlete, STAND.teams.second, 'Male');
    await ensureReport(page, browser, baseURL, PEOPLE.secondAthlete, STAND.teams.second, STAND.evaluationTemplate.skills[3]);
    await ensureParent(page, PEOPLE.multiParent, [PEOPLE.firstAthlete.name, PEOPLE.secondAthlete.name]);
  });

  test('plans with invited athlete and coach', async ({ page, browser, baseURL }) => {
    await signIn(page, PEOPLE.owner.email, PASSWORD);
    await ensureInvitedPlan(page, browser, baseURL, PLANS.athleteInvited, PEOPLE.athlete);
    await ensureInvitedPlan(page, browser, baseURL, PLANS.coachInvited, PEOPLE.coach);
    await ensurePlan(page, PLANS.ownerDuplicateSource.name);
  });

  test('plan of the coach for the duplicate test', async ({ page }) => {
    await signIn(page, PEOPLE.coach.email, PASSWORD);
    await ensurePlan(page, PLANS.coachDuplicateSource.name);
    await ensurePlan(page, PLANS.coachSearchPlan.name);
  });

  test('Prebuilt plan of the sysadmin', async ({ page }) => {
    // Prebuilt-планы общие для организаций одного вида спорта: план один на стенд
    const plan = PLANS.prebuilt;
    await signIn(page, CREDENTIALS.sysadmin.email, CREDENTIALS.sysadmin.password);
    const planPage = new PlanPage(page);
    await planPage.goto();
    await planPage.goToPrebuilt();
    await planPage.search(plan.name);
    if (!(await appears(planPage.getPlanCard(plan.name)))) {
      await planPage.clickNewPlan();
      await planPage.fillPlanForm({ name: plan.name });
      await planPage.addFirstDrill();
      await planPage.prebuiltCheckbox.check();
      await planPage.savePlanAndReturnToMyPlans();
      await planPage.goToPrebuilt();
      await planPage.search(plan.name);
    }
    await expect(planPage.getPlanCard(plan.name)).toBeVisible({ timeout: TIMEOUTS.long });
  });

  test('organization for the sysadmin rename test', async ({ browser, baseURL }) => {
    await ensureOrganization(browser, baseURL, PEOPLE.editOrgOwner, ORGANIZATIONS.sysadminEdit.name, STAND.teams.editOrg);
  });

  test('organization for tests that create users', async ({ page, browser, baseURL }) => {
    // Тесты создания пользователей и регистраций (06, 07, 15, 71830, 70943) работают здесь, чтобы неудаляемые пользователи
    // не засоряли списки основной организации
    await ensureOrganization(browser, baseURL, PEOPLE.usersOwner, ORGANIZATIONS.users.name, STAND.teams.users);
    await signIn(page, PEOPLE.usersOwner.email, PASSWORD);
    await ensureAthlete(page, PEOPLE.usersAthlete, STAND.teams.users, 'Male');
    await ensureAthlete(page, PEOPLE.usersSiblingOne, STAND.teams.users, 'Male');
    await ensureAthlete(page, PEOPLE.usersSiblingTwo, STAND.teams.users, 'Female');
    // Коуч, под которым тесты создают пользователей (71149)
    await ensureCoach(page, PEOPLE.usersCoach);
    // Для проверки писем восстановления пароля (70943): отдельный аккаунт, чтобы смена пароля не задела роли тестов
    await ensureCoach(page, PEOPLE.forgotPasswordUser);
    await ensureInvitedPlan(page, browser, baseURL, PLANS.usersInvited, PEOPLE.usersAthlete);
  });

  test('organization for notification tests', async ({ page, browser, baseURL }) => {
    // Тесты уведомлений и писем после Submit (16-notifications) работают здесь: Submit неудаляем и копится на каждом прогоне,
    // отчёты не должны забивать списки основной организации
    await ensureOrganization(browser, baseURL, PEOPLE.notifyOwner, ORGANIZATIONS.notifications.name, STAND.teams.notify);
    await signIn(page, PEOPLE.notifyOwner.email, PASSWORD);
    await ensureAthlete(page, PEOPLE.notifyAthlete, STAND.teams.notify, 'Male');
    await ensureParent(page, PEOPLE.notifyParent, [PEOPLE.notifyAthlete.name]);
    await ensureCoach(page, PEOPLE.notifyCoach);
    // Admin: роль выдаётся в Manage Users (пользователь создаётся коучем, затем роль меняется)
    await ensureCoach(page, PEOPLE.notifyAdmin);
    await ensureRole(page, PEOPLE.notifyAdmin, 'Admin');
    await ensureEvaluationTemplate(page);
  });

  test('organization with the Drills and Skills library data', async ({ page, browser, baseURL }) => {
    // Кейсы просмотра, поиска, фильтров и пагинации библиотеки читают постоянные записи (LIBRARY): drills и skills не удаляются,
    // поэтому свой набор лежит в отдельной организации, а тесты создания (09, 10) продолжают копить записи в основной
    await ensureOrganization(browser, baseURL, PEOPLE.libraryOwner, ORGANIZATIONS.library.name, STAND.teams.library);
    await signIn(page, PEOPLE.libraryOwner.email, PASSWORD);
    for (const skill of Object.values(LIBRARY.skills)) await ensureSkill(page, skill);
    for (const drill of Object.values(LIBRARY.drills).filter((drill) => drill !== LIBRARY.drills.secondOrg)) await ensureDrill(page, drill);
  });

  test('drill of the second organization for the library scope test', async ({ page }) => {
    // 72682: библиотека организации не показывает organization-drills чужой организации того же вида спорта
    await signIn(page, PEOPLE.secondOrgOwner.email, PASSWORD);
    await ensureDrill(page, LIBRARY.drills.secondOrg);
  });

  test('permanent join codes: expired and fully used', async ({ page, browser, baseURL }) => {
    // Тесты 71081, 71083, 71848 берут готовые коды: просроченный и исчерпанный (лимит 1 — использован одним постоянным атлетом)
    const team = STAND.teams.joinCodes;
    await signIn(page, PEOPLE.usersOwner.email, PASSWORD);
    await ensureTeam(page, team);
    const easyJoinPage = new EasyJoinPage(page);
    await easyJoinPage.goto();
    if (!(await easyJoinPage.findCode(team, 'Expired'))) {
      await easyJoinPage.createJoinCode({ team, maxUses: 1, expiresAt: STAND.joinCodes.expiredAt });
    }
    // Атлет уже есть, а кода нет — регистрироваться заново нельзя (email занят): исчерпанный код тогда пересоздают вручную (docs/stand-bootstrap.md)
    if (!(await easyJoinPage.findCode(team, /\b1 \/ 1(?!\d)/)) && !(await canSignIn(PEOPLE.usersJoinedAthlete.email, PASSWORD))) {
      const code = await easyJoinPage.createJoinCode({ team, maxUses: 1, expiresAt: STAND.joinCodes.fullyUsedExpiresAt });
      const joined = PEOPLE.usersJoinedAthlete;
      const context = await browser.newContext({ baseURL });
      try {
        const tab = await context.newPage();
        const signUpPage = new SignUpPage(tab);
        await signUpPage.goto();
        await signUpPage.fillAthleteRegistration({
          joinCode: code,
          firstName: joined.firstName,
          lastName: joined.lastName,
          email: joined.email,
          gender: 'Male',
          graduationYear: STAND.graduationYear,
          position: STAND.position,
          password: PASSWORD,
        });
        await signUpPage.acceptTerms();
        await signUpPage.submitRegistration();
        await expect.poll(() => canSignIn(joined.email, PASSWORD), { message: `${joined.email} should be able to sign in`, timeout: TIMEOUTS.long * 2 }).toBe(true);
      } finally {
        await context.close();
      }
    }
  });

  test('second organization with an athlete and a parent of two organizations', async ({ page, browser, baseURL }) => {
    await ensureOrganization(browser, baseURL, PEOPLE.secondOrgOwner, ORGANIZATIONS.second.name, STAND.teams.secondOrg);
    await signIn(page, PEOPLE.secondOrgOwner.email, PASSWORD);
    const athletePage = new AthletePage(page);
    await athletePage.goto();
    await athletePage.search(PEOPLE.twoOrgsAthlete.email);
    if (!(await appears(athletePage.getAthleteRow(PEOPLE.twoOrgsAthlete.email)))) {
      // Импорт существующего атлета (из основной организации) с существующим родителем добавляет обоих во вторую организацию
      const athlete = PEOPLE.twoOrgsAthlete;
      const parent = PEOPLE.twoOrgsParent;
      const csv = [
        'first_name,last_name,email,phone,gender,graduation_year,team,position,parent_first_name,parent_last_name,parent_email,parent_mobile_phone,relationship',
        [athlete.firstName, athlete.lastName, athlete.email, '', 'Female', STAND.graduationYear, STAND.teams.secondOrg, STAND.position, parent.firstName, parent.lastName, parent.email, '', RELATIONSHIP].join(','),
      ].join('\n');
      await athletePage.importAthletesCsv('two-orgs-athlete.csv', csv);
      await athletePage.goto();
      await athletePage.search(athlete.email);
    }
    await expect(athletePage.getAthleteRow(PEOPLE.twoOrgsAthlete.email), 'Athlete of two organizations should be in the second organization').toBeVisible({ timeout: TIMEOUTS.long });
    const parentPage = new ParentPage(page);
    await parentPage.goto();
    await parentPage.search(PEOPLE.twoOrgsParent.name);
    await expect(parentPage.getParentRow(PEOPLE.twoOrgsParent.email), 'Parent of two organizations should be in the second organization').toBeVisible({ timeout: TIMEOUTS.long });
  });
});
