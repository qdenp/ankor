import { SUPABASE } from '../config';

/**
 * Есть ли на стенде аккаунт с такими email и паролем: вход по API, тот же запрос, что в loginAs (tests/fixtures.ts).
 * Нужен bootstrap-у, чтобы не создавать существующее: поиск в списках стенда видит новых пользователей с задержкой.
 * Node fetch, а не page.request: тело с паролем не попадает в трейс. В сообщении ошибки — только ответ Supabase.
 */
export async function canSignIn(email: string, password: string): Promise<boolean> {
  const response = await fetch(`${SUPABASE.url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: SUPABASE.anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (response.ok) return true;
  // 400 — нет такого аккаунта или неверный пароль (invalid_credentials)
  if (response.status === 400) return false;
  throw new Error(`API sign-in check failed: HTTP ${response.status} ${await response.text()}`);
}
