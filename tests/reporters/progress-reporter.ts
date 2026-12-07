import * as fs from 'fs';
import * as path from 'path';
import type { FullConfig, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter';

/**
 * Короткая сводка прогона в реальном времени: reports/progress.txt — строка на роль (проект Playwright) + упавшие тесты.
 *
 * Все роли идут одним процессом и общим пулом воркеров (test:all), поэтому состояние держится в памяти по имени проекта
 * из названия теста; файл перезаписывается целиком при каждом событии.
 */

/**
 * ANKOR_PROGRESS_FILE — писать сводку в другое место: прогоны в отдельном ворктри пишут в reports/progress.txt основной папки,
 * чтобы файл открывался в окне редактора пользователя (в окне ворктри его никто не открывал)
 */
const SUMMARY_FILE = process.env.ANKOR_PROGRESS_FILE ?? path.join('reports', 'progress.txt');

interface Failure {
  role: string;
  title: string;
  attempt: string;
  error: string;
}

interface RoleState {
  role: string;
  startedAt?: number;
  finishedAt?: number;
  total: number;
  done: number;
  ok: number;
  failed: number;
  skipped: number;
  flaky: number;
  /** Тесты роли, которые идут сейчас (воркеров несколько) */
  running: Set<string>;
}

const stripAnsi = (s: string): string => s.replace(/\x1B\[[0-9;]*[A-Za-z]/g, '');

/** "55s", "1m 14s" — формат "0:55" читался как "passed 0" */
const formatDuration = (ms: number): string => {
  const sec = Math.round(ms / 1000);
  const min = Math.floor(sec / 60);
  return min ? `${min}m ${sec % 60}s` : `${sec}s`;
};

/** Название без корня и проекта: "07-parents.spec.ts › Owner Parents Tests › should edit parent" */
const shortTitle = (test: TestCase): string => {
  const [, , file, ...rest] = test.titlePath();
  return [path.basename(file ?? ''), ...rest].join(' › ');
};

class ProgressReporter implements Reporter {
  private readonly roles = new Map<string, RoleState>();
  private readonly failures: Failure[] = [];
  private readonly startedAt = Date.now();
  private finishedAt?: number;

  onBegin(_config: FullConfig, suite: Suite): void {
    for (const test of suite.allTests()) this.role(roleOf(test)).total++;
    this.write();
  }

  onTestBegin(test: TestCase, result: TestResult): void {
    const state = this.role(roleOf(test));
    state.startedAt ??= Date.now();
    state.running.add(shortTitle(test) + (result.retry ? ` (retry ${result.retry}/${test.retries})` : ''));
    this.write();
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    const state = this.role(roleOf(test));
    const attemptTitle = shortTitle(test) + (result.retry ? ` (retry ${result.retry}/${test.retries})` : '');
    state.running.delete(attemptTitle);

    // Ожидаемое падение (test.fail) — не сбой: статус результата совпадает с ожидаемым, повтора не будет
    const failedAttempt = result.status !== test.expectedStatus && (result.status === 'failed' || result.status === 'timedOut' || result.status === 'interrupted');
    if (failedAttempt) {
      this.failures.push({
        role: state.role,
        title: shortTitle(test),
        attempt: `${result.retry + 1}/${test.retries + 1}`,
        error: stripAnsi(result.error?.message ?? result.status).split('\n')[0].slice(0, 160),
      });
    }

    // Тест закончен окончательно: прошёл/пропущен или упал на последней попытке
    const final = !failedAttempt || result.retry >= test.retries;
    if (final) {
      state.done++;
      const outcome = test.outcome();
      if (outcome === 'skipped') state.skipped++;
      else if (outcome === 'unexpected') state.failed++;
      else {
        state.ok++;
        if (outcome === 'flaky') state.flaky++;
      }
      if (state.done >= state.total) state.finishedAt = Date.now();
    }
    this.write();
  }

  onEnd(): void {
    this.finishedAt = Date.now();
    this.write();
  }

  private role(name: string): RoleState {
    let state = this.roles.get(name);
    if (!state) {
      state = { role: name, total: 0, done: 0, ok: 0, failed: 0, skipped: 0, flaky: 0, running: new Set() };
      this.roles.set(name, state);
    }
    return state;
  }

  private write(): void {
    fs.mkdirSync(path.dirname(SUMMARY_FILE), { recursive: true });
    fs.writeFileSync(SUMMARY_FILE, renderSummary([...this.roles.values()], this.failures, this.startedAt, this.finishedAt));
  }
}

/** Роль теста — имя проекта Playwright: второй элемент пути названия ("", проект, файл, …) */
function roleOf(test: TestCase): string {
  return test.titlePath()[1] ?? 'tests';
}

function renderSummary(states: RoleState[], failures: Failure[], startedAt: number, finishedAt?: number): string {
  const now = Date.now();
  const roleWidth = Math.max(...states.map((s) => s.role.length));
  const lines = states.map((s) => {
    const progress = `${s.done}/${s.total}`.padStart(5);
    const counts = (
      `${progress}  ok ${String(s.ok).padEnd(3)} x ${String(s.failed).padEnd(3)} - ${String(s.skipped).padEnd(3)}` +
      (s.flaky ? ` flaky ${s.flaky}` : '')
    ).trimEnd();
    const elapsed = s.startedAt ? formatDuration((s.finishedAt ?? now) - s.startedAt) : '0s';
    let tail: string;
    if (s.finishedAt) tail = `${s.failed ? '✗ failed' : '✓ passed'} in ${elapsed}`;
    else if (s.running.size) tail = `▶ running ${elapsed}  ${[...s.running].join('  |  ')}`;
    else tail = s.done ? `… waiting for a free worker (${elapsed})` : '… waiting for a free worker';
    // Статус и текущие тесты — второй строкой, ровно под "N/M": сводка читается в узком окне редактора
    const indent = roleWidth + 2 + (progress.length - progress.trimStart().length);
    return `${s.role.padEnd(roleWidth)}  ${counts}\n${' '.repeat(indent)}${tail}`;
  });

  const failureLines = failures.map((f) => `  ${f.role.padEnd(roleWidth)}  x ${f.title} (attempt ${f.attempt})\n${' '.repeat(roleWidth + 6)}${f.error}`);

  return [
    // Общее время всего прогона (не роли): роли заканчиваются в разное время, и строка роли его не показывает
    `${finishedAt ? `FINISHED in ${formatDuration(finishedAt - startedAt)}` : `RUNNING ${formatDuration(now - startedAt)}`} — updated ${new Date(now).toLocaleTimeString()}`,
    '',
    ...lines,
    ...(failureLines.length ? ['', 'FAILED ATTEMPTS:', ...failureLines] : []),
    '',
  ].join('\n');
}

export default ProgressReporter;
