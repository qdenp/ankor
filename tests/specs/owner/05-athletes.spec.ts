import * as allure from 'allure-js-commons';
import { test, expect } from '../../fixtures';
import { AthletePage } from '../../pages/athlete-page';
import { STAND, TIMEOUTS, sharedTestPassword, tempEmail } from '../../config';
import { deactivateCreatedUser } from '../../helpers/deactivate-user';
import { USERS_ORG_SCOPE, checkAthleteExistingEmail, checkAthletePasswords } from '../../helpers/manual-add-validation';
import { findLink, waitForEmail } from '../../helpers/mailbox';

/**
 * 05 — Athletes для Owner. Работает в организации пользователей (loginAs('usersOwner')): созданные пользователи
 * неудаляемы и деактивируются тестом (AGENTS §9).
 */
// Родитель, которого указывает тест (временный: email — tempEmail)
const PARENT_RELATIONSHIP = 'Mother';

test.describe('Owner Athlete Tests', () => {
  test.describe.configure({ mode: 'serial' });
  test.setTimeout(TIMEOUTS.long * 8);

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersOwner');
  });

  /**
   * 71182 Add athlete + parent
   * [step 1-2] Athletes → New athlete; [step 3-4] данные атлета и несуществующий родитель (в интерфейсе при email обязательны ещё имя, фамилия и Relationship); [step 5] Сохранить
   * [step 5.1] атлет создан; [step 5.2] родителю пришло письмо о завершении аккаунта («Welcome to ANKOR», ссылка /activate)
   */
  test('owner adds an athlete with a new parent email and the parent gets an invitation', async ({ page, browser, baseURL }) => {
    await allure.allureId('71182');
    const athletePage = new AthletePage(page);
    const stamp = Date.now();
    const parentEmail = tempEmail('parent', stamp);
    const athlete = {
      firstName: `Athlete${stamp}`,
      lastName: 'WithParent',
      email: tempEmail('athlete', stamp),
      password: sharedTestPassword(),
      graduationYear: STAND.graduationYear,
      team: STAND.teams.users,
      gender: 'Male',
      parent: { firstName: 'Invited', lastName: 'Parent', email: parentEmail, relationship: PARENT_RELATIONSHIP },
    };
    let created = false;

    try {
      await athletePage.goto();
      const createdAt = new Date();
      await athletePage.createAthlete({ ...athlete, confirmPassword: athlete.password });
      created = true;

      await athletePage.search(athlete.email);
      await expect(athletePage.getAthleteRow(athlete.email), 'Created athlete should be listed').toBeVisible({ timeout: TIMEOUTS.long });

      const mail = await waitForEmail({ to: parentEmail, since: createdAt, subject: 'Welcome to ANKOR' });
      expect(findLink(mail, '/activate'), 'The invitation should lead to the parent account activation').toContain('token=');

      await athletePage.openDetails(athlete.email);
      await expect(athletePage.parentEmailValue, 'The parent email should be saved on the athlete').toHaveValue(parentEmail);
    } finally {
      if (created) {
        await deactivateCreatedUser(browser, baseURL, athlete.email);
        await deactivateCreatedUser(browser, baseURL, parentEmail); // приглашённый родитель виден в Manage Users как Unnamed user
      }
    }
  });
});

/** Валидация формы New Athlete (ничего не создаётся — тесты независимы и идут параллельно); проверки — tests/helpers/manual-add-validation.ts */
test.describe('Owner Athlete Form Validation', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersOwner');
  });

  /** 71217 Add manual > email уже зарегистрирован */
  test('owner cannot add an athlete with an already registered email', async ({ page }) => {
    await allure.allureId('71217');
    await checkAthleteExistingEmail(page, USERS_ORG_SCOPE);
  });

  /** 71218 Пароль валидация (тексты — TODO в helper) */
  test('owner cannot add an athlete with a short password or a mismatching confirmation', async ({ page }) => {
    await allure.allureId('71218');
    await checkAthletePasswords(page, USERS_ORG_SCOPE);
  });
});

/**
 * Импорт атлетов из CSV: строки с ошибками. Один файл на все кейсы строк: годные строки импортируются, остальные
 * попадают в скачиваемый CSV с причиной (колонка error). Импорт создаёт двух атлетов (неудаляемых): их деактивирует afterAll.
 * Первый тест загружает файл, остальные читают его результат (serial), поэтому retries: 0 — ретрай повторил бы загрузку.
 * Строки файла различает телефон: он остаётся в файле ошибок и есть у каждой строки.
 */
test.describe('Owner Athlete Import Rows', () => {
  test.describe.configure({ mode: 'serial', retries: 0, timeout: TIMEOUTS.long * 8 });

  const stamp = Date.now();
  const header = 'first_name,last_name,email,phone,gender,graduation_year,team,position,parent_first_name,parent_last_name,parent_email,parent_mobile_phone,relationship';
  const goodEmail = tempEmail('athlete', `${stamp}-good`);
  const firstAfterDuplicateEmail = tempEmail('athlete', `${stamp}-dup`);
  const ROW = { first: `Imp${stamp}`, last: 'Import', gender: 'Female', year: STAND.graduationYear, team: STAND.teams.users, position: STAND.position };
  // Строка файла: поля по умолчанию годные; phone — метка строки; overrides заменяют поля (в порядке колонок header)
  const csvRow = (phone: string, overrides: Record<string, string>): string => {
    const fields: Record<string, string> = {
      first_name: ROW.first, last_name: ROW.last, email: tempEmail('athlete', `${stamp}-${phone}`), phone, gender: ROW.gender,
      graduation_year: ROW.year, team: ROW.team, position: ROW.position, parent_first_name: '', parent_last_name: '', parent_email: '', parent_mobile_phone: '', relationship: '',
      ...overrides,
    };
    return header.split(',').map((column) => fields[column]).join(',');
  };
  // Метки строк (phone): 1 — годная (только обязательные поля), 2 — первая из двух с одинаковым email, остальные — с ошибкой
  const rowDefinitions: Array<{ phone: string; overrides: Record<string, string>; error: string }> = [
    { phone: '1000001', overrides: { email: goodEmail }, error: '' },
    { phone: '1000002', overrides: { email: firstAfterDuplicateEmail }, error: '' },
    { phone: '1000003', overrides: { email: firstAfterDuplicateEmail }, error: 'email: appears more than once in this file' },
    { phone: '1000004', overrides: { email: 'not-an-email' }, error: 'email: must be a valid email' },
    { phone: '1000005', overrides: { gender: 'Robot' }, error: 'gender: must be one of: female, male, nonbinary, other' },
    { phone: '1000006', overrides: { position: 'Nonexistent' }, error: 'position: "Nonexistent" was not found' },
    { phone: '1000007', overrides: { team: 'No Such Team' }, error: 'team: "No Such Team" was not found' },
    { phone: '1000008', overrides: { parent_first_name: 'Par', parent_last_name: 'Ent', parent_email: tempEmail('athlete', `${stamp}-1000008`), relationship: 'Mother' }, error: 'parent_email: Parent email must be different from athlete email' },
    // Пропущено по одному обязательному полю
    { phone: '1000011', overrides: { first_name: '' }, error: 'first_name: is required' },
    { phone: '1000012', overrides: { last_name: '' }, error: 'last_name: is required' },
    { phone: '1000013', overrides: { email: '' }, error: 'email: is required' },
    { phone: '1000014', overrides: { gender: '' }, error: 'gender: is required' },
    { phone: '1000015', overrides: { graduation_year: '' }, error: 'graduation_year: is required' },
    { phone: '1000016', overrides: { team: '' }, error: 'team: is required' },
    { phone: '1000017', overrides: { position: '' }, error: 'position: is required' },
  ];
  const failedRowCount = rowDefinitions.filter((row) => row.error).length;
  let failedRows = '';
  // Атлеты созданы, только когда импорт отработал: до этого деактивировать некого
  let imported = false;

  /** Строка файла ошибок с меткой phone: причина лежит в её последней колонке (в CSV кавычки внутри значения удвоены — возвращаем обычные) */
  const failedLine = (phone: string): string => (failedRows.split('\n').find((line) => line.includes(`,${phone},`)) ?? '').replaceAll('""', '"');

  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersOwner');
  });

  test.afterAll(async ({ browser }, testInfo) => {
    const baseURL = testInfo.project.use.baseURL;
    if (!imported) return;
    try {
      await deactivateCreatedUser(browser, baseURL, goodEmail);
    } finally {
      await deactivateCreatedUser(browser, baseURL, firstAfterDuplicateEmail);
    }
  });

  // 74339: Backend не откатывает успешные строки при наличии fail-строк в том же файле
  test('valid rows are imported and rejected rows are not added when the file has failed rows', async ({ page }) => {
    await allure.allureId('74339');
    const athletePage = new AthletePage(page);
    const csv = [header, ...rowDefinitions.map((row) => csvRow(row.phone, row.overrides))].join('\n');

    // [step 1] Athletes → Import athletes: выбрать файл со строками обоих видов, нажать Import
    await athletePage.goto();
    await athletePage.chooseImportFile('rows.csv', csv);
    failedRows = await athletePage.importAndReadFailedRows();
    imported = true;

    // [step 1.1] exp сообщение: сколько строк не добавлено (годные не считаются)
    await expect(athletePage.getImportMessage(new RegExp(`^${failedRowCount} athletes couldn.t be added`))).toBeVisible();

    // [step 2] exp годные строки сохранены: по метке в имени в списке ровно двое (годная и первая из дубликатов), отклонённых в списке нет
    await athletePage.cancelImport();
    await athletePage.goto();
    await athletePage.search(ROW.first);
    await expect(athletePage.getAthleteRow(goodEmail), 'Valid row should be imported').toBeVisible({ timeout: TIMEOUTS.long });
    await expect(athletePage.getAthleteRow(firstAfterDuplicateEmail), 'The first of two rows with the same email should be imported').toBeVisible();
    await expect(athletePage.athleteRows.filter({ hasText: ROW.first }), 'Rejected rows should not be added').toHaveCount(2);
  });

  // 74507: Частично заполненные поля Athlete — только обязательные, без phone (годная строка файла)
  test('athlete with only required fields is imported', async ({ page }) => {
    await allure.allureId('74507');
    const athletePage = new AthletePage(page);
    await athletePage.goto();
    await athletePage.search(goodEmail);
    await expect(athletePage.getAthleteRow(goodEmail), 'Athlete with empty optional fields should be imported').toBeVisible({ timeout: TIMEOUTS.long });
  });

  const failedRowCases: Array<[string, string, string]> = [
    ['74329', 'invalid athlete email', '1000004'],
    ['74330', 'unknown gender', '1000005'],
    ['74331', 'unknown position', '1000006'],
    ['74332', 'unknown team', '1000007'],
    ['74333', 'athlete email repeated in the same file', '1000003'],
    ['74335', 'parent email equal to the athlete email in the same row', '1000008'],
  ];
  for (const [caseId, title, phone] of failedRowCases) {
    test(`${title} is rejected with a reason in the failed rows file`, async () => {
      await allure.allureId(caseId);
      const expected = rowDefinitions.find((row) => row.phone === phone)!.error;
      expect(failedRows, 'Requires the import of the first test (serial mode)').not.toBe('');
      // exp строка обработана как fail и попала в файл ошибок с причиной (что атлет не добавлен, проверяет 74339)
      expect(failedLine(phone), `The failed row ${phone} should be in the file with its reason`).toContain(expected);
    });
  }

  // 74328: Fail-строки: пропущены обязательные поля
  test('rows with a missing required field are rejected and a file without a required column is not accepted', async ({ page }) => {
    await allure.allureId('74328');
    const athletePage = new AthletePage(page);
    expect(failedRows, 'Requires the import of the first test (serial mode)').not.toBe('');

    // [step 1] строки с одним пустым обязательным полем → exp в файле ошибок, причина называет поле
    for (const row of rowDefinitions.filter((definition) => definition.phone >= '1000011')) {
      expect(failedLine(row.phone), `The row without ${row.error.split(':')[0]} should be in the failed rows file`).toContain(row.error);
    }

    // [step 2] файл без обязательных колонок → exp окно называет недостающие колонки, Import недоступна
    // РАСХОЖДЕНИЕ(74328): вместо «The file is missing required columns. Download the template and try again.» окно пишет «Missing columns: …» сразу при выборе файла
    await athletePage.goto();
    await athletePage.chooseImportFile('no-columns.csv', 'first_name,last_name,email\nA,B,c@d.com');
    await expect(athletePage.getImportMessage('Missing columns: gender, graduation_year, team, position')).toBeVisible();
    await expect(athletePage.importConfirmButton).toBeDisabled();
  });
});

/**
 * Импорт атлетов из CSV: файл целиком не принимается. Ничего не создают: ошибка видна при выборе файла.
 */
test.describe('Owner Athlete Import File', () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs('usersOwner');
  });

  // 74337: Невалидный формат
  test('a file that is not CSV is not accepted', async ({ page }) => {
    await allure.allureId('74337');
    const athletePage = new AthletePage(page);
    await athletePage.goto();

    // [step 1] выбрать не CSV-файл
    // РАСХОЖДЕНИЕ(74337): текст «Invalid file format» вместо «This file could not be read. Upload a CSV file.», Import не нажать — она недоступна
    await athletePage.chooseImportFile('document.pdf', '%PDF-1.4 not a csv', 'application/pdf');
    await expect(athletePage.getImportMessage('Invalid file format')).toBeVisible();
    await expect(athletePage.importConfirmButton).toBeDisabled();
  });

  // 74347: Импорт CSV только с заголовком, без строк данных
  test('a CSV file with only the header is not accepted', async ({ page }) => {
    await allure.allureId('74347');
    const athletePage = new AthletePage(page);
    await athletePage.goto();

    // РАСХОЖДЕНИЕ(74347): текст «The file has no athletes» вместо «The file has no athlete rows.», Import не нажать — она недоступна
    await athletePage.chooseImportFile('header-only.csv', 'first_name,last_name,email,phone,gender,graduation_year,team,position,parent_first_name,parent_last_name,parent_email,parent_mobile_phone,relationship');
    await expect(athletePage.getImportMessage('The file has no athletes')).toBeVisible();
    await expect(athletePage.importConfirmButton).toBeDisabled();
  });

  // 74319: Download CSV template — скачивание шаблона без запуска импорта
  test('template download keeps the import window open without starting the import', async ({ page }) => {
    await allure.allureId('74319');
    const athletePage = new AthletePage(page);
    await athletePage.goto();
    await athletePage.importButton.click();
    await expect(athletePage.importDialog).toBeVisible();

    // [step 1] Download CSV template → exp шаблон скачан (заголовок — колонки импорта)
    const template = await athletePage.downloadImportTemplate();
    expect(template.fileName, 'The template should be a CSV file').toMatch(/\.csv$/i);
    expect(template.content, 'The template should have the import columns').toContain('first_name');
    expect(template.content).toContain('parent_email');

    // [step 1.1] exp окно остаётся открытым, импорт не запущен (файл не выбран, Import недоступна)
    await expect(athletePage.importDialog).toBeVisible();
    await expect(athletePage.importConfirmButton).toBeDisabled();
  });
});
