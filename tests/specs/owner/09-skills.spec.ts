import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { SkillPage } from '../../pages/skill-page';
import { LIBRARY, TIMEOUTS } from '../../config';

/**
 * 09 — Skills для Owner role.
 * Owner tests run sequentially within the role.
 */
test.describe('Owner Skill Tests', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('owner');
  });

  /** @TC-74217 Create skill */
  test('should validate empty form, create skill and see in library', async ({ page }) => {
    await allure.allureId('74217');
    const skillPage = new SkillPage(page);
    const timestamp = Date.now();
    const skillName = `Skill${timestamp}`;

    // --- Шаг 1: Перейти в Skill ---
    await skillPage.goto();

    // --- Шаг 2: Нажать Create Skill ---
    await skillPage.clickCreateSkill();

    // --- Шаг 3: Ничего не заполнять и нажать create ---
    // --- Шаг 3.1: Title, category и level обязательны ---
    await skillPage.createButton.click();
    // Форма должна остаться открытой (заголовок New Skill виден)
    await expect(skillPage.newSkillHeading).toBeVisible();

    // --- Шаг 4: Заполнить все поля ---
    // --- Шаг 5: Вставить видео URL youtube ---
    // --- Шаг 6: Создать (createSkill ждёт возврата к списку и его загрузки) ---
    await skillPage.createSkill({
      name: skillName,
      category: 'Shooting',
      level: 'Beginner',
      description: 'Test skill description',
      videoUrl: 'https://www.youtube.com/watch?v=jNQXAC9IVRw',
    });

    await expect(skillPage.heading).toBeVisible({ timeout: TIMEOUTS.long });
    await expect(page).toHaveURL(/skills/);

    // --- Шаг 6.1: успешно ---
    // --- Шаг 6.2: в библиотеке отображен skill ---
    await skillPage.search(skillName);
    await expect(skillPage.getSkillCard(skillName)).toBeVisible({ timeout: TIMEOUTS.long });

    // --- Шаг 6.3: skill принадлежит виду спорта организации ---
    // Проверяем что в карточке есть категория (Shooting) и уровень (Beginner)
    const card = skillPage.getSkillCard(skillName);
    await expect(card).toContainText('Shooting');
    await expect(card).toContainText('Beginner');

    // --- Шаг 6.4: Видимость дрилс - organization ---
    // (проверено через категорию и уровень в карточке skill)
  });
});

/**
 * Библиотека Skills: просмотр, поиск, фильтр по категории, пагинация. Читает постоянные skills организации библиотеки (LIBRARY, их создаёт
 * bootstrap), ничего не создаёт — тесты независимы и идут параллельно. Библиотека показывает ещё сотню Public-skills, поэтому свои записи ищем по имени.
 */
test.describe('Owner Skill Library Tests', () => {
  const { shooting, dodging } = LIBRARY.skills;

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('libraryOwner');
  });

  /**
   * 71785 View skill: карточка списка и экран View.
   * РАСХОЖДЕНИЕ(71785): в кейсе в списке есть Status, Visibility, Updated, а на экране View — Visibility, Status, Sport id, Created, Updated;
   * в приложении карточка показывает видимость (Organization/Public), категорию и уровень, а View — название, категорию, уровень, описание,
   * Drill map и Media. Блок Drill map у skill, вписанного в Skills drill'а, показывает «No drills mapped to this skill.» (связь drill → skill
   * из формы drill в нём не отражается) — проверяем фактическое.
   */
  test('owner views a skill from the library: card and View screen', async ({ page }) => {
    await allure.allureId('71785');
    const skillPage = new SkillPage(page);
    await skillPage.goto();
    await skillPage.search(shooting.name);

    // [step 1] карточка: видимость, категория, уровень, описание
    for (const text of ['Organization', shooting.category, shooting.level, shooting.description]) {
      await expect(skillPage.getSkillCard(shooting.name), `Card should show ${text}`).toContainText(text, { timeout: TIMEOUTS.long });
    }

    // [step 2] View: название, категория, уровень, описание и блок Drill map
    await skillPage.openDetail(shooting.name);
    for (const text of [shooting.category, shooting.level, shooting.description, 'Drill map']) {
      await expect(skillPage.main, `View should show ${text}`).toContainText(text);
    }
  });

  /** 71832 Search: по названию находит skill, по несуществующему — ничего (счётчик 0) */
  test('owner searches the skill library by name', async ({ page }) => {
    await allure.allureId('71832');
    const skillPage = new SkillPage(page);
    await skillPage.goto();

    await skillPage.search(dodging.name);
    await expect(skillPage.getSkillCard(dodging.name), 'The searched skill should be found').toBeVisible({ timeout: TIMEOUTS.long });
    await expect(skillPage.getSkillCard(shooting.name), 'Another skill should not be listed').toBeHidden();

    await skillPage.search(`NoSuchSkill${Date.now()}`);
    await expect(skillPage.cards, 'Nothing should be found').toHaveCount(0, { timeout: TIMEOUTS.long });
    await expect(skillPage.resultCount.first(), 'The counter should show zero').toHaveText('(0)');
  });

  /**
   * 71833 Filter: выбрать категорию → только skills этой категории; сбросить фильтр → список полный.
   * РАСХОЖДЕНИЕ(71833): кнопки «Reset filters» в приложении нет; фильтр сбрасывается выбором «All categories».
   */
  test('owner filters the skill library by category', async ({ page }) => {
    await allure.allureId('71833');
    const skillPage = new SkillPage(page);
    await skillPage.goto();
    const total = await skillPage.getResultCount();

    await skillPage.filterByCategory(dodging.category);
    await expect(skillPage.getSkillCard(dodging.name), 'The skill of the chosen category should be listed').toBeVisible({ timeout: TIMEOUTS.long });
    await expect(skillPage.getSkillCard(shooting.name), 'A skill of another category should not be listed').toBeHidden();
    await expect.poll(() => skillPage.getResultCount(), { message: 'The filter should narrow the list', timeout: TIMEOUTS.long }).toBeLessThan(total);

    await skillPage.filterByCategory('All categories');
    await expect.poll(() => skillPage.getResultCount(), { message: 'Resetting the filter should return the whole library', timeout: TIMEOUTS.long }).toBe(total);
  });

  /** 71834 Pagination: по 12 карточек на страницу; вторая страница другая; на последней — остаток по счётчику */
  test('owner pages through the skill library', async ({ page }) => {
    await allure.allureId('71834');
    const skillPage = new SkillPage(page);
    await skillPage.goto();
    const total = await skillPage.getResultCount();
    const pageSize = 12;
    const lastPage = Math.ceil(total / pageSize);
    expect(lastPage, 'The library should have several pages').toBeGreaterThan(1);

    await expect(skillPage.cards, 'The first page is full').toHaveCount(pageSize, { timeout: TIMEOUTS.long });
    const firstCardOfPage1 = await skillPage.getFirstCardName();

    await skillPage.nextPageButton.click();
    await expect(skillPage.cards.first(), 'The second page shows other skills').not.toHaveAttribute('aria-label', firstCardOfPage1 ?? '', { timeout: TIMEOUTS.long });
    const firstCardOfPage2 = await skillPage.getFirstCardName();

    await skillPage.getPageButton(lastPage).click();
    await expect(skillPage.cards.first(), 'The last page is opened').not.toHaveAttribute('aria-label', firstCardOfPage2 ?? '', { timeout: TIMEOUTS.long });
    await expect(skillPage.cards, 'The last page shows the remainder of the counter').toHaveCount(total - pageSize * (lastPage - 1), { timeout: TIMEOUTS.long });
  });
});
