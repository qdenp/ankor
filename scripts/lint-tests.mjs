// Запрещённые шаблоны в тестах (AGENTS.md §3, §4, §16). Node, а не grep: на Windows npm запускает
// скрипты через cmd.exe, где grep нет. Тот же скрипт вызывает проверка PR (.github/workflows/pr-checks.yml).
// Запуск: npm run lint
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const RULES = [
  {
    dir: 'tests/specs',
    pattern: /page\.(getByRole|getByText|locator|keyboard)\b/,
    message: 'Локатор в спеке — вынести в Page Object (AGENTS.md §4)',
  },
  {
    dir: 'tests',
    pattern: /waitForTimeout\(/,
    message: 'waitForTimeout запрещён — ждать условие через expect / waitFor (AGENTS.md §3)',
  },
  {
    dir: 'tests/specs',
    pattern: /password: *['"`]/i,
    message: 'Пароль строкой в спеке — брать из .env через CREDENTIALS (AGENTS.md §5)',
  },
  {
    dir: 'tests/pages',
    pattern: /password: *['"`]/i,
    message: 'Пароль строкой в Page Object — брать из .env через CREDENTIALS (AGENTS.md §5)',
  },
  {
    dir: 'tests',
    pattern: /expect\(await /,
    message: 'expect(await …) — одноразовое чтение без ретрая; web-first матчер: toHaveText / toHaveCount / toBeVisible (AGENTS.md §3)',
  },
  {
    dir: 'tests',
    pattern: /\.toBe(Truthy|Falsy)\(\)/,
    message: 'toBeTruthy/toBeFalsy — на локаторе или промисе всегда истинно; проверять конкретное состояние (чек-лист ревью A2)',
  },
  {
    dir: 'tests',
    pattern: /\.catch\(\(\) =>/,
    message: '.catch(() => …) глушит ошибки — пусть тест падает с понятной ошибкой (AGENTS.md §3)',
  },
];

function* tsFiles(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* tsFiles(path);
    else if (path.endsWith('.ts')) yield path;
  }
}

let problems = 0;
for (const rule of RULES) {
  for (const file of tsFiles(rule.dir)) {
    readFileSync(file, 'utf-8')
      .split('\n')
      .forEach((line, i) => {
        if (rule.pattern.test(line)) {
          problems++;
          console.error(`${relative('.', file)}:${i + 1}: ${rule.message}\n    ${line.trim()}`);
        }
      });
  }
}

// Постоянные данные стенда из tests/config.ts должны быть описаны в docs/stand-bootstrap.md (AGENTS.md §5):
// по документу поднимают новый стенд и переезжают на свежие организации. Проверяются ключи аккаунтов PEOPLE,
// команды STAND.teams, имена организаций и планов.
function block(text, start) {
  const from = text.indexOf(start);
  if (from < 0) throw new Error(`lint: в tests/config.ts не найден блок ${start}`);
  const end = text.indexOf('\n};', from);
  const endNested = text.indexOf('\n  },', from);
  return text.slice(from, start.endsWith('{') && endNested > 0 && endNested < end ? endNested : end);
}
const config = readFileSync('tests/config.ts', 'utf-8').replace(/\r\n/g, '\n');
const doc = readFileSync('docs/stand-bootstrap.md', 'utf-8');
const standData = [
  ...[...config.matchAll(/person\('([a-z0-9-]+)'/g)].map((m) => ['аккаунт', m[1]]),
  ...[...block(config, 'teams: {').matchAll(/: '([^']+)'/g)].map((m) => ['команда', m[1]]),
  ...[...block(config, 'export const ORGANIZATIONS').matchAll(/name: '([^']+)'/g)].map((m) => ['организация', m[1]]),
  ...[...block(config, 'export const PLANS').matchAll(/name: '([^']+)'/g)].map((m) => ['план', m[1]]),
];
for (const [kind, value] of standData) {
  if (!doc.includes(value)) {
    problems++;
    console.error(`docs/stand-bootstrap.md: нет записи про ${kind} «${value}» из tests/config.ts — добавить в документ (AGENTS.md §5, чек-лист D7)`);
  }
}


// Расхождения кейсов с продуктом (AGENTS.md §6): маркер РАСХОЖДЕНИЕ(<номер>) в тесте должен быть описан в PLAN.md,
// в разделе «Расхождения кейсов с продуктом» — иначе его не найдут те, кто читает обзор покрытия
function listFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}
const planText = readFileSync('PLAN.md', 'utf-8');
const divergenceSection = planText.slice(planText.indexOf('## Расхождения кейсов с продуктом'));
for (const file of listFiles('tests/specs').filter((name) => name.endsWith('.ts'))) {
  for (const match of readFileSync(file, 'utf-8').matchAll(/РАСХОЖДЕНИЕ\((\d+)\)/g)) {
    if (!divergenceSection.includes(`| ${match[1]} |`)) {
      problems++;
      console.error(`${relative('.', file)}: РАСХОЖДЕНИЕ(${match[1]}) не описано в PLAN.md, раздел «Расхождения кейсов с продуктом» (AGENTS.md §6)`);
    }
  }
}

// Имена данных стенда не должны быть началом друг друга: поиск и выбор опций в интерфейсе идут по подстроке (AGENTS §5)
const standNames = standData.filter(([kind]) => kind === 'команда' || kind === 'план');
for (const [kindA, a] of standNames) {
  for (const [kindB, b] of standNames) {
    if (a !== b && b.toLowerCase().startsWith(a.toLowerCase())) {
      problems++;
      console.error(`tests/config.ts: ${kindA} «${a}» — начало имени ${kindB} «${b}»; поиск по подстроке найдёт не то (AGENTS.md §5)`);
    }
  }
}

if (problems) {
  console.error(`\n${problems} problem(s)`);
  process.exit(1);
}
console.log('lint: ok');
