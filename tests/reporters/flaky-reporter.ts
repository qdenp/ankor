import * as fs from 'fs';
import * as path from 'path';
import type { FullResult, Reporter, Suite, TestCase } from '@playwright/test/reporter';

/**
 * История результатов для статистики нестабильных тестов: в конце каждого запуска дописывает по строке на тест
 * в reports/flaky-history.jsonl (папка reports/ не коммитится и не чистится перед прогоном).
 * Сводка — `npm run flaky` (scripts/flaky-report.mjs). Тест «нестабильный» (flaky), если упал и прошёл на ретрае.
 *
 * Записывается итог теста целиком (не каждая попытка): outcome = passed | flaky | failed, attempts — число попыток.
 * Пропущенные тесты и проект setup не пишутся. Процессы test:all пишут в один файл построчно (дозапись).
 */
const HISTORY_FILE = path.join('reports', 'flaky-history.jsonl');

const stripAnsi = (s: string): string => s.replace(/\x1B\[[0-9;]*[A-Za-z]/g, '');

class FlakyReporter implements Reporter {
  private suite!: Suite;

  onBegin(_config: unknown, suite: Suite): void {
    this.suite = suite;
  }

  onEnd(_result: FullResult): void {
    const at = new Date().toISOString();
    const lines: string[] = [];
    for (const test of this.suite.allTests()) {
      const project = test.parent.project()?.name ?? '';
      const outcome = test.outcome();
      if (project === 'setup' || outcome === 'skipped') continue;
      lines.push(JSON.stringify(this.entry(test, project, outcome, at)));
    }
    if (!lines.length) return;
    fs.mkdirSync(path.dirname(HISTORY_FILE), { recursive: true });
    fs.appendFileSync(HISTORY_FILE, lines.join('\n') + '\n');
  }

  private entry(test: TestCase, project: string, outcome: ReturnType<TestCase['outcome']>, at: string) {
    const failedResult = [...test.results].reverse().find((r) => r.status === 'failed' || r.status === 'timedOut');
    const error = failedResult?.error?.message ? stripAnsi(failedResult.error.message).split('\n')[0].slice(0, 200) : undefined;
    return {
      at,
      project,
      test: test.titlePath().slice(3).join(' › '),
      file: path.basename(test.location.file),
      outcome: outcome === 'expected' ? 'passed' : outcome === 'flaky' ? 'flaky' : 'failed',
      attempts: test.results.length,
      ...(error ? { error } : {}),
    };
  }
}

export default FlakyReporter;
