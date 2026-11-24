/**
 * Ankor Athletics App — тестовые константы и конфигурация.
 */

import dotenv from 'dotenv';

// Загружаем переменные окружения из файла, названного по серверу
// quiet: без строки "injected env … from .env" — её печатал каждый процесс и каждый воркер в лог прогона
dotenv.config({ path: '.env.d333afta2q6llv', quiet: true });

/* Base URL задаётся в playwright.config.ts (use.baseURL, переменная ANKOR_BASE_URL) */

/* ======================== Credentials ======================== */
/**
 * Все логины по шаблону dtimokhin+{role}@aexsoft.com
 * Пароль задаётся в .env файле.
 *
 * Роли:
 *   - owner       → Owner/Admin организации (уже создан)
 *   - sysadmin    → System Administrator
 *   - coach       → Coach (создаётся через сайт)
 *   - parent      → Parent (создаётся через сайт)
 *   - athlete     → Athlete (создаётся через сайт)
 */

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is required. Set it in .env file.`);
  }
  return value;
}

export const CREDENTIALS = {
  owner: {
    email: requiredEnv('ANKOR_OWNER_EMAIL'),
    password: requiredEnv('ANKOR_OWNER_PASSWORD'),
  },
  sysadmin: {
    email: requiredEnv('ANKOR_SYSADMIN_EMAIL'),
    password: requiredEnv('ANKOR_SYSADMIN_PASSWORD'),
  },
  coach: {
    email: requiredEnv('ANKOR_COACH_EMAIL'),
    password: requiredEnv('ANKOR_COACH_PASSWORD'),
  },
  parent: {
    email: requiredEnv('ANKOR_PARENT_EMAIL'),
    password: requiredEnv('ANKOR_PARENT_PASSWORD'),
  },
  athlete: {
    email: requiredEnv('ANKOR_ATHLETE_EMAIL'),
    password: requiredEnv('ANKOR_ATHLETE_PASSWORD'),
  },
};

/**
 * Атлет, которого оценивают тесты 12-evaluations ("Athlete Last", Team01). Не роль для loginAs:
 * входят под ним только в отдельном контексте браузера, чтобы проверить его отчёт (71563).
 */
export const EVALUATED_ATHLETE = {
  name: 'Athlete Last',
  // Геттеры: переменные нужны одному тесту — без них падает только он, а не загрузка конфига у всех ролей
  get email(): string {
    return requiredEnv('ANKOR_EVAL_ATHLETE_EMAIL');
  },
  get password(): string {
    return requiredEnv('ANKOR_EVAL_ATHLETE_PASSWORD');
  },
};

/** Атлет роли athlete (CREDENTIALS.athlete), ребёнок родителя роли parent — его отчёты видят 71601, 71602 */
export const ROLE_ATHLETE_NAME = 'Athlete User';

/**
 * Данные для 71604 «родитель нескольких атлетов из разных команд» — создаёт tests/setup/create-users.spec.ts
 * один раз: команда Team02, атлет в ней с одним отчётом (один Submit) и родитель двух детей —
 * EVALUATED_ATHLETE (Team01) и этого атлета. Пароль — общий для тестовых аккаунтов (AGENTS §5).
 * Team02 не удалять и не менять её состав: на ней держится предусловие 71604 «дети из разных команд».
 */
export const SECOND_TEAM_ATHLETE = {
  team: 'Team02',
  firstName: 'Athlete',
  lastName: 'Second',
  name: 'Athlete Second',
  email: 'dtimokhin+athlete-second@aexsoft.com',
  /** Шаблон его единственной оценки (Submit в setup) */
  evaluationTemplate: '!Default Template for Evaluation',
} as const;

export const MULTI_CHILD_PARENT = {
  firstName: 'Parent',
  lastName: 'Multi',
  email: 'dtimokhin+parent-multi@aexsoft.com',
  children: [EVALUATED_ATHLETE.name, SECOND_TEAM_ATHLETE.name],
} as const;

/* ======================== Supabase ======================== */
/**
 * Бэкенд авторизации стенда — для входа по API в loginAs (tests/fixtures.ts).
 * anonKey публичный, не секрет: он же лежит во фронтенд-бандле и уходит в каждом запросе браузера.
 * Сменится стенд — взять оба значения из его бандла (адрес *.supabase.co и JWT с "role":"anon").
 */
export const SUPABASE = {
  url: 'https://xunwylqmyafdfzgepvls.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh1bnd5bHFteWFmZGZ6Z2VwdmxzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUxMjQ4OTEsImV4cCI6MjEwMDcwMDg5MX0.RmwPsMvwLvqaRKFSwla26EpOKlgW2LK37qpoc2DAu-I',
  /** Ключ localStorage, где приложение (supabase-js) хранит сессию */
  storageKey: 'sb-xunwylqmyafdfzgepvls-auth-token',
};

/* ======================== Organizations ======================== */
/**
 * Организации, имена которых меняют тесты редактирования. Тест возвращает имя к константе,
 * а не к прочитанному в начале значению — иначе один упавший прогон портит имя навсегда.
 */
export const ORGANIZATIONS = {
  /** Организация owner (ANKOR_OWNER_EMAIL) — её правит owner/04-organization */
  owner: { name: 'aiorg01', sport: 'Lacrosse', adminName: 'DenisT AI' },
  /**
   * Отдельная организация для sysadmin/04-organization, чтобы не пересекаться с owner (роли идут параллельно).
   * Создаётся tests/setup/create-users.spec.ts; пароль админа — ANKOR_SYSEDIT_ORG_PASSWORD (нужен только setup).
   */
  sysadminEdit: { name: 'aiorg01sysedit', adminEmail: 'dtimokhin+aiorg01sysedit@aexsoft.com' },
} as const;

/* ======================== Plans ======================== */
/**
 * Планы-данные, которые переиспользуют тесты (создаются tests/setup/create-users.spec.ts, один раз).
 * athleteInvited — план owner, в который приглашён атлет: без него вкладка Invited у атлета пуста
 * и проверки «на invited-плане нет Edit» проходят впустую (REVIEW-PLAN 2.4).
 */
export const PLANS = {
  athleteInvited: { name: 'Athlete Invited Plan', invitee: 'Athlete User' },
  /** План owner, в который приглашён coach: без него вкладка Invited у coach пуста (coach/13-plans, 71644) */
  coachInvited: { name: 'Coach Invited Plan', invitee: 'Coach User' },
  /**
   * Постоянный Prebuilt-план sysadmin (tests/setup, запускать один раз — повтор создаст второй такой же план,
   * на стенде уже есть с 2026-11-23): его дублирует athlete/13 (72631). Первый план вкладки
   * Prebuilt брать нельзя — при test:all это может быть план из sysadmin/13 (72611), с которого 72614 снимает Prebuilt
   */
  prebuilt: { name: 'Prebuilt Base Plan' },
} as const;

/* ======================== Roles ======================== */
export const ROLES = {
  SYSTEM_ADMIN: 'System Administrator',
  OWNER: 'Owner',
  ADMIN: 'Admin',
  COACH: 'Coach',
  ATHLETE: 'Athlete',
  PARENT: 'Parent',
} as const;

/* ======================== Timeouts ======================== */
export const TIMEOUTS = {
  short: 5000,
  medium: 10000,
  long: 30000,
  pageLoad: 30000,
  navigation: 30000,
  /** Сколько ждать ПОЯВЛЕНИЯ спиннера после перехода: по замеру он появляется через 150–215 мс */
  spinnerAppear: 1000,
} as const;

/* ======================== Page URLs ======================== */
export const PAGES = {
  signIn: '/sign-in',
  signUp: '/sign-up',
  home: '/',
  organizations: '/organizations',
  athletes: '/athletes',
  coaches: '/coaches',
  parents: '/parents',
  teams: '/teams',
  skills: '/skills',
  drills: '/drills',
  scorecards: '/scorecard-templates',
  evaluations: '/evaluations',
  practicePlans: '/practice-plans',
  easyJoin: '/easy-join',
  manageUsers: '/manage-users',
  notifications: '/notifications',
} as const;

/* ======================== Evaluation Rules ======================== */
export const EVALUATION = {
  minScore: 1,
  maxScore: 5,
  maxCategoriesBelowThree: 5,
} as const;
