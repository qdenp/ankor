/**
 * Ankor Athletics App — тестовые константы и конфигурация.
 */

import dotenv from 'dotenv';

// Загружаем переменные окружения из файла, названного по серверу
// quiet: без строки "injected env … from .env" — её печатал каждый процесс и каждый воркер в лог прогона
dotenv.config({ path: '.env.d333afta2q6llv', quiet: true });

/* Base URL задаётся в playwright.config.ts (use.baseURL, переменная ANKOR_BASE_URL) */

/* ======================== Test mailbox & credentials ======================== */
/**
 * Все аккаунты тестов, постоянные и временные, — plus-адреса тестового ящика Gmail (ANKOR_MAIL_ADDRESS):
 * ankor.autotests+coach@gmail.com и т. п. Письма стенда приходят туда, а не в рабочую почту.
 * Пароль у всех тестовых аккаунтов один — ANKOR_TEST_PASSWORD (AGENTS §5). Исключение — сисадмин: его роль
 * не выдаётся через интерфейс, поэтому это отдельный существующий аккаунт (ANKOR_SYSADMIN_EMAIL/PASSWORD).
 * Как развернуть аккаунты и данные на новом ящике или стенде — docs/stand-bootstrap.md.
 */

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is required. Set it in .env file.`);
  }
  return value;
}

/** Plus-адрес тестового ящика: mailAddress('coach') → ankor.autotests+coach@gmail.com */
export function mailAddress(key: string): string {
  const [local, domain] = requiredEnv('ANKOR_MAIL_ADDRESS').split('@');
  return `${local}+${key}@${domain}`;
}

/** Email временного пользователя теста: маркер +temp- находит служебная чистка (AGENTS §9) */
export function tempEmail(role: string, stamp: number | string = Date.now()): string {
  return mailAddress(`temp-${role}-${stamp}`);
}

/** Общий пароль тестовых аккаунтов — тот, с которым bootstrap создаёт аккаунты (переопределения по ролям на него не влияют) */
export function sharedTestPassword(): string {
  return requiredEnv('ANKOR_TEST_PASSWORD');
}

/** Вход в IMAP тестового ящика (пароль приложения Gmail) — для tests/helpers/mailbox.ts */
export function mailboxLogin(): { user: string; pass: string } {
  return { user: requiredEnv('ANKOR_MAIL_ADDRESS'), pass: requiredEnv('ANKOR_MAIL_APP_PASSWORD') };
}

/** Пароль роли: общий; ANKOR_<ROLE>_PASSWORD — только если у аккаунта пароль другой */
function testPassword(override?: string): string {
  return (override && process.env[override]) || sharedTestPassword();
}

/** Постоянный аккаунт стенда: ключ plus-адреса и имя (имена читаемые и не пересекаются подстроками — поиск в списках по подстроке) */
function person(key: string, firstName: string, lastName: string) {
  return {
    key,
    firstName,
    lastName,
    name: `${firstName} ${lastName}`,
    // Геттер: адрес нужен не всем тестам — без ANKOR_MAIL_ADDRESS падает только тот, кому он нужен
    get email(): string {
      return mailAddress(key);
    },
  };
}

/**
 * Постоянные аккаунты стенда (создаёт npm run stand:bootstrap — tests/setup/bootstrap-stand.spec.ts).
 * Роли loginAs — в CREDENTIALS; здесь все, включая служебных.
 */
export const PEOPLE = {
  owner: person('owner', 'Autotest', 'Owner'),
  coach: person('coach', 'Autotest', 'Coach'),
  parent: person('parent-primary', 'Primary Team', 'Parent'),
  athlete: person('athlete-primary', 'Primary Team', 'Athlete'),
  /** Его оценивают тесты 12-evaluations; вход под ним — только в отдельном контексте (71563) */
  evaluatedAthlete: person('athlete-evaluated', 'Evaluated', 'Athlete'),
  /** Его оценивает тест 71563 (Submit ниже 3): отдельный атлет и команда, чтобы Submit двух групп 12-evaluations не пересекались */
  workoutAthlete: person('athlete-workout', 'Workout', 'Athlete'),
  /** Атлет первой команды с одним отчётом (Submit в bootstrap) — первый ребёнок multiParent (71604); никто его не оценивает */
  firstAthlete: person('athlete-team-first', 'First Team', 'Athlete'),
  /** Атлет второй команды с одним отчётом (Submit в bootstrap) — второй ребёнок multiParent (71604); никто его не оценивает */
  secondAthlete: person('athlete-second', 'Second', 'Athlete'),
  /** Родитель двух неоцениваемых атлетов из разных команд (71604) */
  multiParent: person('parent-pair-2', 'Pair', 'Parent Two'),
  /** Роль Admin основной организации (создаётся коучем, роль меняется в Manage Users) */
  admin: person('admin', 'Autotest', 'Admin'),
  /**
   * Admin основной организации только для теста logout (99-auth): logout отзывает все сессии аккаунта. Не Owner: список организаций
   * показывает админом организации одного из её owner — второй owner подменил бы «Autotest Owner» в тестах организаций
   */
  logoutAdmin: person('admin-logout', 'Logout', 'Admin'),
  /**
   * Owner организации для тестов, которые создают и деактивируют пользователей и регистрируют новых (06, 07, 15, 71830, 70943):
   * созданные ими неудаляемые пользователи не засоряют списки основной организации
   */
  usersOwner: person('owner-users', 'Users Org', 'Owner'),
  /** Атлет организации пользователей: к нему привязывает родителя тест создания родителя (71252) */
  usersAthlete: person('athlete-users', 'Users Org', 'Athlete'),
  /** Два атлета для 71254 (родитель с двумя атлетами): отдельные, чтобы родитель, которого создаёт тест, не мешал 07-parents */
  usersSiblingOne: person('athlete-sibling-one', 'Users Org', 'Sibling One'),
  usersSiblingTwo: person('athlete-sibling-two', 'Users Org', 'Sibling Two'),
  /** Коуч организации пользователей: под ним тесты, где coach создаёт пользователей (71149) */
  usersCoach: person('coach-users', 'Users Org', 'Coach'),
  /** Атлет, зарегистрированный по постоянному исчерпанному join-коду (STAND.joinCodes, 71083): его регистрация исчерпала лимит кода */
  usersJoinedAthlete: person('athlete-joined', 'Joined Code', 'Athlete'),
  /** Коуч организации пользователей для проверки восстановления пароля (70943): тест меняет ему пароль и возвращает прежний */
  forgotPasswordUser: person('forgot-password-users', 'Forgot', 'Password'),
  /** Owner организации библиотеки: в ней постоянные drills и skills для кейсов просмотра, поиска, фильтров и пагинации (LIBRARY) */
  libraryOwner: person('owner-library', 'Library Org', 'Owner'),
  /**
   * Owner организации для тестов уведомлений и писем после Submit оценки (16-notifications): Submit неудаляем и копится на
   * каждом прогоне, поэтому отчёты уходят в отдельную организацию и не забивают списки отчётов других тестов
   */
  notifyOwner: person('owner-notify', 'Notify Org', 'Owner'),
  /** Coach организации уведомлений: под ним отправляется оценка группы 16-notifications (так же, как в кейсах: оценивает коуч) */
  notifyCoach: person('coach-notify', 'Notify Org', 'Coach'),
  /** Admin организации уведомлений: из ролей персонала уведомление об отправленной оценке получает он, а не owner (71826) */
  notifyAdmin: person('admin-notify', 'Notify Org', 'Admin'),
  /** Атлет организации уведомлений: его оценивает группа 16-notifications */
  notifyAthlete: person('athlete-notify', 'Notify Org', 'Athlete'),
  /** Родитель атлета организации уведомлений */
  notifyParent: person('parent-notify', 'Notify Org', 'Parent'),
  /** Owner организации, которую переименовывает sysadmin/04-organization */
  editOrgOwner: person('owner-edit-org', 'Edit Org', 'Owner'),
  /** Owner второй организации — для пользователей с членством в двух организациях */
  secondOrgOwner: person('owner-second-org', 'Second Org', 'Owner'),
  /** Атлет и его родитель в двух организациях (переключение организаций, UC-42) */
  twoOrgsAthlete: person('athlete-two-orgs', 'Two Orgs', 'Athlete'),
  twoOrgsParent: person('parent-two-orgs', 'Two Orgs', 'Parent'),
} as const;

/** Учётные данные ролей loginAs; ANKOR_<ROLE>_EMAIL переопределяет адрес (иначе — адрес из тестового ящика) */
function roleCredentials(role: 'owner' | 'coach' | 'parent' | 'athlete') {
  const envPrefix = `ANKOR_${role.toUpperCase()}`;
  return {
    email: process.env[`${envPrefix}_EMAIL`] || PEOPLE[role].email,
    password: testPassword(`${envPrefix}_PASSWORD`),
  };
}

export const CREDENTIALS = {
  owner: roleCredentials('owner'),
  sysadmin: {
    email: requiredEnv('ANKOR_SYSADMIN_EMAIL'),
    password: requiredEnv('ANKOR_SYSADMIN_PASSWORD'),
  },
  coach: roleCredentials('coach'),
  parent: roleCredentials('parent'),
  athlete: roleCredentials('athlete'),
  /** Admin основной организации: проект admin (роль Administrator) */
  admin: { email: PEOPLE.admin.email, password: sharedTestPassword() },
  /** Owner организации библиотеки (см. PEOPLE.libraryOwner) */
  libraryOwner: { email: PEOPLE.libraryOwner.email, password: sharedTestPassword() },
  /** Owner второй организации: под ним drill второй организации читает 72682 (библиотека показывает только Public и свои drills) */
  secondOrgOwner: { email: PEOPLE.secondOrgOwner.email, password: sharedTestPassword() },
  /** Отдельный Admin только для теста logout: выход отзывает все сессии аккаунта, у основных ролей они нужны соседним тестам */
  logoutAdmin: { email: PEOPLE.logoutAdmin.email, password: sharedTestPassword() },
  /** Owner организации пользователей: под ним тесты, создающие пользователей (см. PEOPLE.usersOwner) */
  usersOwner: { email: PEOPLE.usersOwner.email, password: sharedTestPassword() },
  /** Athlete организации пользователей: ни одного своего плана (см. PEOPLE.usersAthlete) */
  usersAthlete: { email: PEOPLE.usersAthlete.email, password: sharedTestPassword() },
  /** Coach организации пользователей (см. PEOPLE.usersCoach) */
  usersCoach: { email: PEOPLE.usersCoach.email, password: sharedTestPassword() },
  /** Owner организации уведомлений (см. PEOPLE.notifyOwner) */
  notifyOwner: { email: PEOPLE.notifyOwner.email, password: sharedTestPassword() },
  /** Coach организации уведомлений (см. PEOPLE.notifyCoach) */
  notifyCoach: { email: PEOPLE.notifyCoach.email, password: sharedTestPassword() },
  /** Admin организации уведомлений (см. PEOPLE.notifyAdmin) */
  notifyAdmin: { email: PEOPLE.notifyAdmin.email, password: sharedTestPassword() },
};

/* ======================== Stand data ======================== */
/**
 * Постоянные данные стенда, на которых держатся тесты. Создаёт npm run stand:bootstrap (идемпотентно:
 * существующее пропускает), описание — docs/stand-bootstrap.md. Ничего из этого тесты не удаляют и не меняют,
 * кроме имени организаций в тестах редактирования (имя возвращается к константе).
 */
export const STAND = {
  sport: 'Lacrosse',
  orgGender: 'Coed',
  graduationYear: '2010',
  /** Позиция атлета (обязательна при импорте CSV); в форме New Athlete выбирается по умолчанию */
  position: 'Attack',
  teams: {
    /** Первая команда организации (её создаёт регистрация): никого в неё не добавляем и не оцениваем */
    main: 'Autotest Team Athlete',
    /** Команда Primary Team Athlete (его отчёты видят тесты 17-evaluation-reports) */
    primary: 'Autotest Team Primary',
    /**
     * Команда Evaluated Athlete, которого оценивают тесты 12-evaluations. В каждой оцениваемой команде ровно один атлет:
     * таблица оценки показывает по колонке и кнопке «Add +» на атлета, а Page Object рассчитан на одну колонку
     */
    evaluated: 'Autotest Team Evaluated',
    /** Команда Workout Athlete (71563): один атлет, как и в evaluated */
    workout: 'Autotest Team Workout',
    /** Первая команда для 71604: только First Team Athlete, который никогда не получает новых отчётов */
    first: 'Autotest Team First',
    /** Вторая команда: только Second Athlete — Submit оценивает всю команду, лишние атлеты получили бы лишние отчёты */
    second: 'Autotest Team B',
    /** Команда атлета двух организаций в основной организации: отдельная, чтобы его не оценивали тесты команды main */
    twoOrgs: 'Autotest Team Two Orgs',
    secondOrg: 'Autotest Team C',
    editOrg: 'Autotest Team Edit',
    /** Команда организации пользователей; регистрация организации создаёт её первой */
    users: 'Autotest Team Users',
    /** Команда организации уведомлений: её единственный атлет получает уведомления после Submit */
    notify: 'Autotest Team Notify',
    /** Команда организации библиотеки; регистрация организации создаёт её первой */
    library: 'Autotest Team Library',
    /** Команда постоянных join-кодов (просроченный и исчерпанный) и тестов кодов: коды привязаны к команде, чужие команды не портим */
    joinCodes: 'Autotest Team Join Codes',
  },
  /**
   * Постоянные join-коды организации пользователей (команда STAND.teams.joinCodes), создаёт bootstrap: просроченный (дата в прошлом)
   * и исчерпанный (лимит 1, использован PEOPLE.usersJoinedAthlete). У исчерпанного срок до fullyUsedExpiresAt — после этой даты он
   * превратится в просроченный, и его надо пересоздать (на новом стенде bootstrap создаёт заново)
   */
  joinCodes: { expiredAt: '2020-01-01T00:00', fullyUsedExpiresAt: '2028-12-22T00:00' },
  /** Шаблон оценки: одна категория и четыре навыка — по ним тесты 12-evaluations строят черновики и отчёт */
  evaluationTemplate: {
    name: 'Autotest Evaluation Template',
    category: 'Category1',
    skills: ['Skill1', 'Skill2', 'Skill3', 'Skill4'],
  },
  /**
   * Шаблон оценки с шестью категориями (по одному навыку в каждой) для 71493 «не больше 5 категорий ниже 3».
   * Тест только открывает форму оценки (команда Workout) и проверяет предупреждение: ничего не сохраняется.
   */
  evaluationTemplateSix: {
    name: 'Autotest Six Categories Template',
    categories: [
      { name: 'Six Category1', skill: 'Six Skill1' },
      { name: 'Six Category2', skill: 'Six Skill2' },
      { name: 'Six Category3', skill: 'Six Skill3' },
      { name: 'Six Category4', skill: 'Six Skill4' },
      { name: 'Six Category5', skill: 'Six Skill5' },
      { name: 'Six Category6', skill: 'Six Skill6' },
    ],
  },
} as const;

/**
 * Атлет, которого оценивают тесты 12-evaluations. Не роль для loginAs:
 * входят под ним только в отдельном контексте браузера, чтобы проверить его отчёт (71563).
 */
export const EVALUATED_ATHLETE = {
  name: PEOPLE.evaluatedAthlete.name,
  get email(): string {
    return PEOPLE.evaluatedAthlete.email;
  },
  get password(): string {
    return testPassword('ANKOR_EVAL_ATHLETE_PASSWORD');
  },
};

/** Атлет, которого оценивает 71563; вход под ним — в отдельном контексте браузера, как под EVALUATED_ATHLETE */
export const WORKOUT_ATHLETE = {
  name: PEOPLE.workoutAthlete.name,
  get email(): string {
    return PEOPLE.workoutAthlete.email;
  },
  get password(): string {
    return sharedTestPassword();
  },
};

/** Атлет роли athlete (CREDENTIALS.athlete), ребёнок родителя роли parent — его отчёты видят 71601, 71602 */
export const ROLE_ATHLETE_NAME = PEOPLE.athlete.name;

/**
 * Атлет второй команды с одним отчётом (один Submit в bootstrap) — второй ребёнок родителя 71604.
 * Команды детей не удалять и не менять их состав: на них держится предусловие 71604 «дети из разных команд».
 */
export const SECOND_TEAM_ATHLETE = {
  team: STAND.teams.second,
  firstName: PEOPLE.secondAthlete.firstName,
  lastName: PEOPLE.secondAthlete.lastName,
  name: PEOPLE.secondAthlete.name,
  get email(): string {
    return PEOPLE.secondAthlete.email;
  },
  /** Шаблон его единственной оценки (Submit в bootstrap) */
  evaluationTemplate: STAND.evaluationTemplate.name,
};

/**
 * Родитель двух атлетов из разных команд (71604). Дети — First и Second Athlete: у каждого ровно один отчёт (bootstrap),
 * и никто их не оценивает, поэтому список отчётов родителя не меняется от Submit других тестов.
 */
export const MULTI_CHILD_PARENT = {
  firstName: PEOPLE.multiParent.firstName,
  lastName: PEOPLE.multiParent.lastName,
  get email(): string {
    return PEOPLE.multiParent.email;
  },
  children: [PEOPLE.firstAthlete.name, SECOND_TEAM_ATHLETE.name],
};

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
  /** Основная организация (owner — PEOPLE.owner) — её правит owner/04-organization */
  owner: { name: 'Ankor Autotests', sport: STAND.sport, adminName: PEOPLE.owner.name },
  /**
   * Отдельная организация для sysadmin/04-organization, чтобы не пересекаться с owner (роли идут параллельно).
   */
  sysadminEdit: {
    name: 'Ankor Autotests Edit',
    get adminEmail(): string {
      return PEOPLE.editOrgOwner.email;
    },
  },
  /** Организация для тестов создания пользователей и регистраций (owner — PEOPLE.usersOwner) */
  users: { name: 'Ankor Autotests Users', sport: STAND.sport },
  /** Организация для тестов уведомлений и писем после Submit оценки (owner — PEOPLE.notifyOwner) */
  notifications: { name: 'Ankor Autotests Notifications', sport: STAND.sport },
  /** Организация с постоянными drills и skills для кейсов просмотра, поиска, фильтров и пагинации библиотеки (owner — PEOPLE.libraryOwner) */
  library: { name: 'Ankor Autotests Library', sport: STAND.sport },
  /** Вторая организация: в ней же состоят twoOrgsAthlete и twoOrgsParent (членство в двух организациях) */
  second: {
    name: 'Ankor Autotests Second',
    get adminEmail(): string {
      return PEOPLE.secondOrgOwner.email;
    },
  },
};

/* ======================== Plans ======================== */
/**
 * Планы-данные, которые переиспользуют тесты (создаёт bootstrap).
 * athleteInvited — план owner, в который приглашён атлет: без него вкладка Invited у атлета пуста
 * и проверки «на invited-плане нет Edit» проходят впустую (REVIEW-PLAN 2.4).
 */
export const PLANS = {
  athleteInvited: { name: 'Athlete Invited Plan', invitee: PEOPLE.athlete.name },
  /** План owner, в который приглашён coach: без него вкладка Invited у coach пуста (coach/13-plans, 71644) */
  coachInvited: { name: 'Coach Invited Plan', invitee: PEOPLE.coach.name },
  /**
   * План owner основной организации, который дублирует 72628: свой постоянный план, а не план из хранилища соседней группы
   * тестов (группы идут на разных воркерах). Копии «<имя> (copy)» неудаляемы и копятся по одной за прогон; на время теста
   * план переименовывается в уникальное имя и возвращается обратно. Имя не должно входить в «Owner Duplicate Source Plan (copy)»:
   * так назывались копии прежнего исходного плана, и поиск по подстроке находил бы их
   */
  ownerDuplicateSource: { name: 'Owner Origin For Duplicate' },
  /**
   * План coach, который дублирует coach/13 (72628): свой постоянный план, а не план из хранилища соседней группы (группы идут на
   * разных воркерах). На время теста он переименовывается в уникальное имя и возвращается; имя не входит в «Coach Duplicate
   * Source Plan (copy)» — так назывались копии прежнего исходного плана
   */
  coachDuplicateSource: { name: 'Coach Origin For Duplicate' },
  /** Свой план coach, который только читает поиск coach/13 (72618): его не дублируют и не переименовывают */
  coachSearchPlan: { name: 'Coach Search Plan' },
  /** План owner организации пользователей: в него тест 71830 приглашает свежего коуча */
  usersInvited: { name: 'Users Invited Plan', invitee: PEOPLE.usersAthlete.name },
  /**
   * Постоянный Prebuilt-план sysadmin: Prebuilt-планы общие для организаций одного вида спорта, поэтому он один
   * на стенд. Его дублирует athlete/13 (72631). Первый план вкладки Prebuilt брать нельзя — при test:all это может
   * быть план из sysadmin/13 (72611), с которого 72614 снимает Prebuilt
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
  easyJoin: '/easy-join-codes',
  manageUsers: '/manage-users',
  notifications: '/notifications',
} as const;

/* ======================== Evaluation Rules ======================== */
export const EVALUATION = {
  minScore: 1,
  maxScore: 5,
  maxCategoriesBelowThree: 5,
} as const;

/* ======================== Library (Drills, Skills) ======================== */
/**
 * Постоянные записи организации библиотеки (создаёт bootstrap; drills и skills не удаляются, AGENTS §9). Библиотека показывает
 * ещё Public-записи вида спорта (несколько сотен, их число меняется), поэтому тесты ищут свои записи по имени, а не считают список.
 * Имена не бывают началом друг друга: поиск и выбор в интерфейсе идут по подстроке.
 */
export const LIBRARY = {
  skills: {
    shooting: { name: 'Library Skill Shooting', category: 'Shooting', level: 'Beginner', description: 'Library skill with all fields' },
    dodging: { name: 'Library Skill Dodging', category: 'Dodging', level: 'Intermediate', description: 'Library skill of another category' },
  },
  drills: {
    /** Все поля и два навыка: на экране View все блоки заполнены */
    full: { name: 'Library Drill Full', segment: 'Shooting', duration: '15', minPlayers: '4', maxPlayers: '12', minAge: '10', maxAge: '14', description: 'Library drill with all fields', skills: ['Library Skill Shooting', 'Library Skill Dodging'] },
    /** Младший возраст, малые группы, один навык */
    young: { name: 'Library Drill Young', segment: 'Dodging', duration: '10', minPlayers: '2', maxPlayers: '6', minAge: '6', maxAge: '9', description: 'Library drill for young players', skills: ['Library Skill Dodging'] },
    /** Старший возраст, большие группы, без навыков */
    older: { name: 'Library Drill Older', segment: 'Shooting', duration: '20', minPlayers: '10', maxPlayers: '20', minAge: '15', maxAge: '18', description: 'Library drill for older players', skills: [] as string[] },
    /** Только обязательные поля: Players «Any size», Ages «Any age», описания и навыков нет */
    plain: { name: 'Library Drill Plain', segment: 'Stickwork', skills: [] as string[] },
    /** Drill второй организации (создаёт owner «Ankor Autotests Second»): 72682 проверяет, что библиотека организации его не показывает */
    secondOrg: { name: 'Second Org Drill', segment: 'Shooting', description: 'Drill of the second organization', skills: [] as string[] },
  },
} as const;
