// Сводка нестабильных тестов по reports/flaky-history.jsonl (его пишет tests/reporters/flaky-reporter.ts).
// Запуск: npm run flaky [-- --days 30]  — за последние N дней (по умолчанию за всё время).
// Тест попадает в список, если хоть раз упал или прошёл только на ретрае; сверху — самые нестабильные.
import { existsSync, readFileSync } from 'node:fs';

const HISTORY_FILE = 'reports/flaky-history.jsonl';
const daysArg = process.argv.indexOf('--days');
const days = daysArg > 0 ? Number(process.argv[daysArg + 1]) : undefined;
if (days !== undefined && !(days > 0)) {
  console.error('--days: нужно положительное число');
  process.exit(1);
}

if (!existsSync(HISTORY_FILE)) {
  console.log(`Истории пока нет: ${HISTORY_FILE} появится после первого прогона (npm run test:*).`);
  process.exit(0);
}

const since = days ? Date.now() - days * 24 * 60 * 60 * 1000 : 0;
const stats = new Map();
for (const line of readFileSync(HISTORY_FILE, 'utf-8').split('\n')) {
  if (!line.trim()) continue;
  const row = JSON.parse(line);
  if (Date.parse(row.at) < since) continue;
  const key = `${row.project} | ${row.file} | ${row.test}`;
  const s = stats.get(key) ?? { runs: 0, flaky: 0, failed: 0, last: '', error: '' };
  s.runs++;
  if (row.outcome === 'flaky') s.flaky++;
  if (row.outcome === 'failed') s.failed++;
  if (row.outcome !== 'passed') {
    s.last = row.at;
    s.error = row.error ?? s.error;
  }
  stats.set(key, s);
}

const unstable = [...stats.entries()]
  .filter(([, s]) => s.flaky + s.failed > 0)
  .sort(([, a], [, b]) => b.flaky + b.failed - (a.flaky + a.failed) || b.failed - a.failed);

const total = [...stats.values()].reduce((n, s) => n + s.runs, 0);
console.log(`Тестов в истории: ${stats.size}, результатов: ${total}${days ? `, за ${days} дн.` : ''}`);
if (!unstable.length) {
  console.log('Нестабильных нет: все тесты проходили с первой попытки.');
  process.exit(0);
}
console.log(`Нестабильных: ${unstable.length}\n`);
for (const [key, s] of unstable) {
  const pct = Math.round(((s.flaky + s.failed) / s.runs) * 100);
  console.log(`${pct}% (${s.flaky + s.failed} из ${s.runs}: flaky ${s.flaky}, упал ${s.failed}) — ${key}`);
  console.log(`    последний раз ${s.last.slice(0, 16).replace('T', ' ')}${s.error ? `: ${s.error}` : ''}`);
}
