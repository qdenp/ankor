// Повторные полные прогоны с паузой — проверка, что тесты стабильны и не мешают друг другу.
// Запуск: npm run test:repeat -- <N> [--pause <секунд>]   (по умолчанию 3 прогона, пауза 60 с)
// Каждый прогон — `npm run test:all`, вывод в reports/repeat/run-<i>.log; в конце — сводка и код возврата
// (не 0, если хоть один прогон красный). Нестабильные тесты за все прогоны — `npm run flaky`.
// Вызывать из shell с timeout под все прогоны (≈ N × время test:all + паузы).
import { spawnSync } from 'node:child_process';
import { mkdirSync, openSync } from 'node:fs';

const args = process.argv.slice(2);
const pauseIdx = args.indexOf('--pause');
const pause = pauseIdx >= 0 ? Number(args[pauseIdx + 1]) : 60;
const n = Number(args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--pause') ?? 3);
if (!Number.isInteger(n) || n < 1 || !(pause >= 0)) {
  console.error('Использование: npm run test:repeat -- <N> [--pause <секунд>]');
  process.exit(1);
}

mkdirSync('reports/repeat', { recursive: true });
const fmt = (ms) => `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`;
const results = [];
for (let i = 1; i <= n; i++) {
  const log = `reports/repeat/run-${i}.log`;
  const fd = openSync(log, 'w');
  const started = Date.now();
  console.log(`Прогон ${i}/${n}…`);
  // Сводку открываем только перед первым прогоном (pretest:all), дальше — не перехватываем фокус
  const run = spawnSync('npm', ['run', 'test:all'], { shell: true, stdio: ['ignore', fd, fd], env: { ...process.env, ...(i > 1 ? { ANKOR_NO_OPEN_PROGRESS: '1' } : {}) } });
  results.push({ i, code: run.status, time: fmt(Date.now() - started), log });
  console.log(`Прогон ${i}: ${run.status === 0 ? 'зелёный' : `красный (код ${run.status})`}, ${fmt(Date.now() - started)} — ${log}`);
  if (i < n && pause > 0) {
    console.log(`Пауза ${pause} с…`);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, pause * 1000);
  }
}

const red = results.filter((r) => r.code !== 0);
console.log(`\nИтого: ${n - red.length} из ${n} зелёных${red.length ? `; красные: ${red.map((r) => r.i).join(', ')}` : ''}. Нестабильные — npm run flaky`);
process.exit(red.length ? 1 : 0);
