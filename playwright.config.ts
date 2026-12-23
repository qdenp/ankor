import { defineConfig, devices } from '@playwright/test';

// Папка отчётов и артефактов: имя роли, если запущена одна (--project=<роль>), иначе `all` (test:all — одна общая сессия
// всех ролей). Воркеры перечитывают конфиг без --project в argv — значение им передаётся через окружение главного процесса.
const projectArgs = process.argv.filter((a) => a.startsWith('--project=')).map((a) => a.split('=')[1]);
const role = projectArgs.length === 1 ? projectArgs[0] : projectArgs.length > 1 ? 'all' : (process.env.ANKOR_PW_ROLE ?? 'all');
process.env.ANKOR_PW_ROLE = role;

/**
 * Playwright configuration for Ankor Athletics App
 */
export default defineConfig({
  testDir: './tests/specs',
  outputDir: `test-results/${role}`,

  /* Timeout for each test */
  timeout: 60 * 1000,

  /* Expect timeout */
  expect: {
    timeout: 10 * 1000,
  },

  /* Run tests in parallel */
  fullyParallel: true,

  /* Fail the build on CI if you accidentally left test.only */
  forbidOnly: !!process.env.CI,

  /* Retry on flaky tests (network errors, timing issues) */
  retries: 2,

  // Число воркеров не задаётся: Playwright берёт половину ядер, и в одном пуле идут тесты всех ролей (test:all) —
  // свободный воркер берёт следующий тест любой роли. Это безопасно, пока группы тестов (serial-describe) не делят записи
  // и logout вынесен на отдельного пользователя (AGENTS §7, §8, §9). Явное число — только в CLI (`--workers N`).

  // Локально line + list вместе намеренно: line при старте теста пишет [N/M] (прогресс),
  // list по завершении — ok/x/- N (результат). В файл лог пишет перенаправление
  // `> reports\test-output.log` из команды запуска: outputFile у line не поддерживается.
  reporter: process.env.CI
    ? [['html', { outputFolder: `reports/html/${role}` }]]
    : [
        ['line'],
        ['list'],
        // Короткая сводка в реальном времени по ролям (проектам): reports/progress.txt
        ['./tests/reporters/progress-reporter.ts'],
        // История итогов тестов для `npm run flaky` (статистика нестабильных): reports/flaky-history.jsonl
        ['./tests/reporters/flaky-reporter.ts'],
        ['allure-playwright'],
        ['html', { outputFolder: `reports/html/${role}` }],
      ],

  /* Shared settings for all projects */
  use: {
    /* Base URL */
    baseURL: process.env.ANKOR_BASE_URL || 'https://d333afta2q6llv.cloudfront.net',

    /* Collect trace when retrying */
    trace: 'on-first-retry',

    /* Take screenshot on failure */
    screenshot: 'only-on-failure',

    /* Record video on failure */
    video: 'retain-on-failure',

    /* Action timeout */
    actionTimeout: 15 * 1000,

    /* Navigation timeout */
    navigationTimeout: 30 * 1000,
  },

  /* Configure browsers */
  projects: [
    {
      name: 'owner',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: [
        'tests/specs/coach/**',
        'tests/specs/parent/**',
        'tests/specs/athlete/**',
        'tests/specs/sysadmin/**',
        'tests/specs/admin/**',
      ],
    },
    {
      name: 'sysadmin',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: [
        'tests/specs/owner/**',
        'tests/specs/coach/**',
        'tests/specs/parent/**',
        'tests/specs/athlete/**',
        'tests/specs/admin/**',
      ],
    },
    {
      name: 'coach',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: [
        'tests/specs/owner/**',
        'tests/specs/parent/**',
        'tests/specs/athlete/**',
        'tests/specs/sysadmin/**',
        'tests/specs/admin/**',
      ],
    },
    {
      name: 'parent',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: [
        'tests/specs/owner/**',
        'tests/specs/coach/**',
        'tests/specs/athlete/**',
        'tests/specs/sysadmin/**',
        'tests/specs/admin/**',
      ],
    },
    {
      name: 'athlete',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: [
        'tests/specs/owner/**',
        'tests/specs/coach/**',
        'tests/specs/parent/**',
        'tests/specs/sysadmin/**',
        'tests/specs/admin/**',
      ],
    },
    {
      name: 'admin',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: [
        'tests/specs/owner/**',
        'tests/specs/coach/**',
        'tests/specs/parent/**',
        'tests/specs/athlete/**',
        'tests/specs/sysadmin/**',
      ],
    },
    {
      // Подготовка данных для нового стенда (не тест): только через npm run test:setup, в test:all и CI не входит
      name: 'setup',
      testDir: './tests/setup',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
