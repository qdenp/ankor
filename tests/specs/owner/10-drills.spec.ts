import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { DrillPage } from '../../pages/drill-page';
import { CREDENTIALS, LIBRARY, TIMEOUTS } from '../../config';
import { recallEntity, rememberEntity } from '../../helpers/test-data-store';
import { openSession } from '../../helpers/session';

/**
 * Дрилл создаёт только TC-74151 (удалить дрилл на стенде нельзя): уникальное имя сохраняется сюда,
 * TC-72683 открывает этот же дрилл. Раньше каждый тест файла создавал свой дрилл с тем же именем (REVIEW-PLAN 2.8).
 */
const CREATE_DRILL_TEST = 'should create drill with all fields';
const SEGMENT = 'Shooting';

test.describe('Owner Drill Tests', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeEach(async ({ page, loginAs }) => {
    await loginAs('owner');
  });

  /**
   * @TC-74151 Create drill
   * TC-74151 [step 1-6]: Create drill with all fields → verify in library
   * - Drill name and Segment are required
   * - All fields: name, description, segment, duration, min/max players, min/max age, skill mapping, YouTube URL
   * - Visibility: organization
   */
  test('should create drill with all fields', async ({ page }) => {
    await allure.allureId('74151');
    const drillPage = new DrillPage(page);

    // Генерируем уникальное имя для drill
    const DRILL_NAME = `Test Drill ${Date.now()}`;

    // TC-74151 [step 1]: Перейти в Drills
    await drillPage.goto();

    // TC-74151 [step 2]: Нажать Create drills
    await drillPage.clickNewDrill();

    // TC-74151 [step 3]: Ничего не заполнять и нажать create → Drill name и Segment обязательны.
    // Проверяем состояние полей, а не текст: сейчас под именем сырое сообщение валидатора
    // «String must contain at least 1 character(s)», его, вероятно, заменят
    await drillPage.clickCreate();
    await expect(drillPage.nameInput, 'Drill name should be required').toHaveAttribute('aria-invalid', 'true');
    await expect(drillPage.segmentSelect, 'Segment should be required').toHaveAttribute('aria-invalid', 'true');
    await expect(page, 'Empty drill should not be created').toHaveURL(/\/drills\/new/);

    // TC-74151 [step 4]: Заполнить все поля
    await drillPage.fillName(DRILL_NAME);
    await drillPage.fillDescription('Test drill description');
    await drillPage.selectSegment(SEGMENT);
    await drillPage.fillDuration('15');
    await drillPage.fillMinPlayers('5');
    await drillPage.fillMaxPlayers('12');
    await drillPage.fillMinAge('10');
    await drillPage.fillMaxAge('18');

    // TC-74151 [step 5]: Вставить видео URL youtube
    await drillPage.fillYoutubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');

    // TC-74151 [step 6]: Создать
    await drillPage.clickCreate();
    // После создания дрила — редирект на detail page (heading = имя дрила)
    await expect(drillPage.getDetailHeading(DRILL_NAME)).toBeVisible({ timeout: TIMEOUTS.long });

    // TC-74151 [step 6.2]: в библиотеке отображен drill — вернуться в список
    await drillPage.goToDrillsList();
    await expect(drillPage.getCard(DRILL_NAME)).toBeVisible({ timeout: TIMEOUTS.long });
    rememberEntity('owner', 'drill', { name: DRILL_NAME });
  });

  /**
   * TC-72684 Create/edit drill: fields, role permissions, Visibility rules — тест покрывает только шаг 2.
   * TODO(72684): не хватает шагов кейса —
   *   [1] Coach/Athlete/Parent: Create/Edit недоступны (частично есть в *-permissions);
   *   [3] SysAdmin: при создании есть дропдаун Visibility (Public / Organization);
   *   [4] Owner/Admin не может редактировать Public-дрилл;
   *   [5] SysAdmin меняет Visibility Organization → Public на Edit.
   * Шаг 2 проверяется без сохранения формы — дрилл не создаётся.
   */
  test('should show all drill fields in the create form', async ({ page }) => {
    await allure.allureId('72684');
    test.skip(true, 'TODO(72684): covers only step 2 (create form fields); role and visibility steps are not implemented');
    const drillPage = new DrillPage(page);

    // [step 2] Owner/Admin открывает Create Drill → доступны поля: name, description, segment, duration,
    // min/max players, min/max age, YouTube URL
    await drillPage.goto();
    await drillPage.clickNewDrill();
    await expect(drillPage.nameInput).toBeVisible();
    await expect(drillPage.descriptionInput).toBeVisible();
    await expect(drillPage.segmentSelect).toBeVisible();
    await expect(drillPage.durationInput).toBeVisible();
    await expect(drillPage.minPlayersInput).toBeVisible();
    await expect(drillPage.maxPlayersInput).toBeVisible();
    await expect(drillPage.minAgeInput).toBeVisible();
    await expect(drillPage.maxAgeInput).toBeVisible();
    await expect(drillPage.youtubeUrlInput).toBeVisible();
  });

  /**
   * TC-72683 Drill detail: play instructional video (YouTube)
   * Дрилл с YouTube URL создан в TC-74151 — здесь только открываем его.
   */
  test('should view drill detail with YouTube video', async ({ page }) => {
    await allure.allureId('72683');
    const DRILL_NAME = recallEntity<{ name: string }>('owner', 'drill', CREATE_DRILL_TEST).name;
    const drillPage = new DrillPage(page);

    // [step 1] Открыть detail дрила с YouTube URL
    await drillPage.goto();
    await expect(drillPage.getCard(DRILL_NAME)).toBeVisible({ timeout: TIMEOUTS.long });
    await drillPage.openDrillDetail(DRILL_NAME);

    // [step 2] Видео встроено (iframe YouTube)
    await drillPage.waitForYouTubeIframe();
    await expect(drillPage.youtubeIframe).toBeVisible({ timeout: TIMEOUTS.long });
  });
});

/**
 * Библиотека Drills: просмотр, поиск, фильтры, пагинация. Читает постоянные drills организации библиотеки (LIBRARY, их создаёт bootstrap),
 * ничего не создаёт — тесты независимы и идут параллельно. Библиотека показывает ещё несколько сотен Public-drills, поэтому свои
 * записи ищем по имени: поиск «Library» оставляет в списке в основном их, а чужие тесты не влияют на результат.
 */
test.describe('Owner Drill Library Tests', () => {
  const { full, young, older, plain, secondOrg } = LIBRARY.drills;

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('libraryOwner');
  });

  /**
   * 71835 View drill: карточка списка и экран View.
   * РАСХОЖДЕНИЕ(71835): в кейсе на экране View есть Visibility и блок «Skill Mapping»; в приложении Visibility (Organization/Public) показана
   * только на карточке списка, а блок называется «Skills»; проверяем фактическое.
   */
  test('owner views a drill from the library: card and View screen', async ({ page }) => {
    await allure.allureId('71835');
    const drillPage = new DrillPage(page);
    await drillPage.goto();

    // [step 1] карточка: видимость, сегмент, число игроков
    await drillPage.search(full.name);
    for (const text of ['Organization', full.segment, '4-12 players']) {
      await expect(drillPage.getCard(full.name), `Card should show ${text}`).toContainText(text);
    }

    // [step 2] View: все поля заполнены
    await drillPage.openDrillDetail(full.name);
    for (const text of [full.segment, 'Players', '4-12 players', 'Ages', '10-14 years', 'Duration', '15 min', full.description, ...full.skills]) {
      await expect(drillPage.main, `View should show ${text}`).toContainText(text);
    }

    // [step 3] drill без необязательных полей: значения по умолчанию
    await drillPage.goToDrillsList();
    await drillPage.search(plain.name);
    await drillPage.openDrillDetail(plain.name);
    for (const text of ['Any size', 'Any age', 'No description available.', 'No skills assigned.']) {
      await expect(drillPage.main, `View of a drill without optional fields should show ${text}`).toContainText(text);
    }
  });

  /** 71836 Filters: возраст, число игроков, сегмент, навык; сочетание фильтров; очистка. Drill без возраста и размера группы («Any age», «Any size») подходит под любой возраст и размер */
  test('owner filters the drill library by age, players, segment and skill', async ({ page }) => {
    await allure.allureId('71836');
    const drillPage = new DrillPage(page);
    await drillPage.goto();
    await expect(drillPage.levelFilter, 'The Level filter is not shown on this screen').toBeHidden();
    const total = await drillPage.getResultCount();
    await drillPage.search('Library');
    await expect(drillPage.getCard(full.name), 'All library drills should be listed before filtering').toBeVisible({ timeout: TIMEOUTS.long });

    // [step 2] возраст 12 → drills, чей диапазон возрастов включает 12 (и без ограничения возраста)
    await drillPage.ageFilterInput.fill('12');
    await expect(drillPage.getCard(older.name), 'Age 12 is outside 15-18').toBeHidden({ timeout: TIMEOUTS.long });
    await expect(drillPage.getCard(full.name), 'Age 12 is inside 10-14').toBeVisible();
    await expect(drillPage.getCard(plain.name), 'A drill with any age matches').toBeVisible();
    await expect(drillPage.getCard(young.name), 'Age 12 is outside 6-9').toBeHidden();

    // [step 3] число игроков 5 → drills, чей диапазон игроков включает 5
    await drillPage.ageFilterInput.clear();
    await drillPage.playersFilterInput.fill('5');
    await expect(drillPage.getCard(older.name), 'Five players is outside 10-20').toBeHidden({ timeout: TIMEOUTS.long });
    await expect(drillPage.getCard(young.name), 'Five players is inside 2-6').toBeVisible();
    await expect(drillPage.getCard(full.name), 'Five players is inside 4-12').toBeVisible();
    await expect(drillPage.getCard(plain.name), 'A drill with any size matches').toBeVisible();

    // [step 4] сегмент + возраст → пересечение фильтров
    await drillPage.playersFilterInput.clear();
    await drillPage.filterBySegment(young.segment);
    await expect(drillPage.getCard(full.name), 'Segment Dodging excludes Shooting drills').toBeHidden({ timeout: TIMEOUTS.long });
    await expect(drillPage.getCard(young.name), 'Segment Dodging includes the Dodging drill').toBeVisible();
    await drillPage.ageFilterInput.fill('12');
    await expect(drillPage.getCard(young.name), 'Segment and age together: the Dodging drill is for ages 6-9').toBeHidden({ timeout: TIMEOUTS.long });

    // [step 6] навык: drills, помеченные навыком (Library Skill Shooting — только у Full)
    await drillPage.ageFilterInput.clear();
    await drillPage.filterBySegment('All segments');
    await drillPage.filterBySkill(LIBRARY.skills.shooting.name);
    await expect(drillPage.getCard(full.name), 'The drill with the skill should be listed').toBeVisible({ timeout: TIMEOUTS.long });
    await expect(drillPage.getCard(young.name), 'A drill without the skill should not be listed').toBeHidden();

    // [step 5] очистить поиск и фильтры → вся доступная библиотека, счётчик как в начале
    await drillPage.filterBySkill('All skills');
    await drillPage.searchInput.clear();
    await expect(drillPage.resultCount.first(), 'The counter should be the same as at the start').toHaveText(`(${total})`, { timeout: TIMEOUTS.long });
  });

  /** 71837 Search: по названию находит drill, по несуществующему — «ничего не найдено» (счётчик 0) */
  test('owner searches the drill library by name', async ({ page }) => {
    await allure.allureId('71837');
    const drillPage = new DrillPage(page);
    await drillPage.goto();

    await drillPage.search(plain.name);
    await expect(drillPage.getCard(plain.name), 'The searched drill should be found').toBeVisible({ timeout: TIMEOUTS.long });

    await drillPage.search(`NoSuchDrill${Date.now()}`);
    await expect(drillPage.cards, 'Nothing should be found').toHaveCount(0, { timeout: TIMEOUTS.long });
    await expect(drillPage.resultCount.first(), 'The counter should show zero').toHaveText('(0)');
  });

  /** 71838 Pagination: по 12 карточек на страницу; вторая страница другая; на последней — остаток по счётчику */
  test('owner pages through the drill library', async ({ page }) => {
    await allure.allureId('71838');
    const drillPage = new DrillPage(page);
    await drillPage.goto();
    const total = await drillPage.getResultCount();
    const pageSize = 12;
    const lastPage = Math.ceil(total / pageSize);
    expect(lastPage, 'The library should have several pages').toBeGreaterThan(1);

    await expect(drillPage.cards, 'The first page is full').toHaveCount(pageSize, { timeout: TIMEOUTS.long });
    const firstCardOfPage1 = await drillPage.getFirstCardName();

    await drillPage.nextPageButton.click();
    await expect(drillPage.cards.first(), 'The second page shows other drills').not.toHaveAttribute('aria-label', firstCardOfPage1 ?? '', { timeout: TIMEOUTS.long });
    const firstCardOfPage2 = await drillPage.getFirstCardName();

    await drillPage.getPageButton(lastPage).click();
    await expect(drillPage.cards.first(), 'The last page is opened').not.toHaveAttribute('aria-label', firstCardOfPage2 ?? '', { timeout: TIMEOUTS.long });
    await expect(drillPage.cards, 'The last page shows the remainder of the counter').toHaveCount(total - pageSize * (lastPage - 1), { timeout: TIMEOUTS.long });
  });

  /**
   * 72682 Drill Library scope: организация видит Public и свои drills и не видит organization-drills другой организации того же вида спорта.
   * Библиотека (owner Library) и «Second» (owner Second) — две организации Lacrosse, у каждой свой drill.
   */
  test('library shows public and own drills but not the drills of another organization', async ({ page, browser, baseURL }) => {
    await allure.allureId('72682');
    test.setTimeout(TIMEOUTS.long * 6);
    const drillPage = new DrillPage(page);
    const publicCard = drillPage.cards.filter({ hasText: 'Public' }).first();

    // [step 1] пользователь организации Library: свои и Public видны, drill Second — нет
    await drillPage.goto();
    await expect(publicCard, 'Public drills should be listed').toBeVisible({ timeout: TIMEOUTS.long });
    await drillPage.search(plain.name);
    await expect(drillPage.getCard(plain.name), 'Own drill should be listed').toBeVisible({ timeout: TIMEOUTS.long });
    // Отсутствие чужого drill проверяем после того, как поиск применился: счётчик стал (0)
    await drillPage.search(secondOrg.name);
    await expect(drillPage.resultCount.first(), 'The search should be applied before checking absence').toHaveText('(0)', { timeout: TIMEOUTS.long });
    await expect(drillPage.getCard(secondOrg.name), 'The drill of another organization should not be listed').toBeHidden();

    // [step 2] пользователь организации Second (отдельная сессия): свой виден, drills Library — нет
    const { context, tab } = await openSession(browser, baseURL, CREDENTIALS.secondOrgOwner);
    try {
      const secondPage = new DrillPage(tab);
      await secondPage.goto();
      await secondPage.search(secondOrg.name);
      await expect(secondPage.getCard(secondOrg.name), 'Own drill should be listed').toBeVisible({ timeout: TIMEOUTS.long });
      await secondPage.search(plain.name);
      await expect(secondPage.resultCount.first(), 'The search should be applied before checking absence').toHaveText('(0)', { timeout: TIMEOUTS.long });
      await expect(secondPage.getCard(plain.name), 'The drill of another organization should not be listed').toBeHidden();
    } finally {
      await context.close();
    }
  });
});
