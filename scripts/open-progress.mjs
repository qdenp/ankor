// Открывает сводку прогона (reports/progress.txt) в VS Code — хук pretest:* вызывает его перед каждым прогоном.
// Файл — ANKOR_PROGRESS_FILE (если задан: из ворктри сводку пишут в файл основной папки, и он открывается в окне основной
// папки), иначе reports/progress.txt текущей папки. Команда `code <файл>` без -r: она открывает файл в окне, где
// открыта его папка; с -r файл попадает в последнее активное окно, а оно может быть с другим проектом.
// ANKOR_NO_OPEN_PROGRESS=1 — не открывать (так делает test:repeat после первого прогона, чтобы не перехватывать фокус).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

if (process.env.ANKOR_NO_OPEN_PROGRESS) process.exit(0);

const target = resolve(process.env.ANKOR_PROGRESS_FILE ?? 'reports/progress.txt');
// code открывает только существующий файл: до старта прогона его ещё нет
if (!existsSync(target)) {
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, 'WAITING\n');
}

const child = spawn('code', [target], { shell: true, stdio: 'ignore', detached: true });
child.on('error', () => console.warn(`open-progress: команда code недоступна — откройте ${target} вручную`));
child.unref();
