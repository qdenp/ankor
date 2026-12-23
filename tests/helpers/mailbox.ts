import { expect } from '@playwright/test';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import { TIMEOUTS, mailboxLogin } from '../config';

/**
 * Письма тестового ящика (Gmail по IMAP). Все аккаунты тестов — plus-адреса одного ящика, поэтому письмо ищется по адресу
 * получателя (`to`) и по времени (`since`): `since` берут ДО действия, которое отправляет письмо.
 * Письма не удаляются: ящик общий для параллельных тестов.
 */

/** Допуск на расхождение часов компьютера и Gmail; меньше лимита Supabase на повторный запрос письма (20 с) */
const CLOCK_SKEW_MS = 5000;
const POLL_INTERVALS = [2000, 3000];

export interface MailMessage {
  subject: string;
  from: string;
  to: string;
  receivedAt: Date;
  text: string;
  /** Ссылки из HTML-части письма (href), `&amp;` уже заменён на `&` */
  links: string[];
}

export interface MailQuery {
  /** Адрес получателя (plus-адрес) */
  to: string;
  /** Не раньше этого момента, по часам компьютера; берётся до действия, отправляющего письмо */
  since: Date;
  /** Подстрока темы (без учёта регистра) */
  subject?: string;
  /** Подстрока отправителя (без учёта регистра): письма приложения и Supabase приходят с разных адресов */
  from?: string;
}

function createClient(): ImapFlow {
  return new ImapFlow({ host: 'imap.gmail.com', port: 993, secure: true, auth: mailboxLogin(), logger: false });
}

/**
 * Подходящие письма, новые первыми. Gmail ищет SINCE по дате, поэтому точное время проверяется по полученному письму.
 * `noop` обновляет вид ящика: сессия, открытая до прихода письма, без него ищет в старом снимке (проверено на CI, 70943)
 */
async function searchOnce(client: ImapFlow, query: MailQuery): Promise<MailMessage[]> {
  const lock = await client.getMailboxLock('INBOX');
  try {
    await client.noop();
    const uids = await client.search({ to: query.to, since: query.since }, { uid: true });
    const found: MailMessage[] = [];
    for (const uid of (uids || []).slice(-10).reverse()) {
      const message = await client.fetchOne(String(uid), { source: true, internalDate: true }, { uid: true });
      if (!message) continue;
      const receivedAt = new Date(message.internalDate as Date | string);
      if (receivedAt.getTime() < query.since.getTime() - CLOCK_SKEW_MS) continue;
      const mail = await simpleParser(message.source as Buffer);
      const subject = mail.subject || '';
      if (query.subject && !subject.toLowerCase().includes(query.subject.toLowerCase())) continue;
      const links = [...(mail.html || '').matchAll(/href="([^"]+)"/g)].map((match) => match[1].replace(/&amp;/g, '&'));
      const from = mail.from?.text || '';
      if (query.from && !from.toLowerCase().includes(query.from.toLowerCase())) continue;
      found.push({ subject, from, to: mail.to && !Array.isArray(mail.to) ? mail.to.text : '', receivedAt, text: mail.text || '', links });
    }
    return found;
  } finally {
    lock.release();
  }
}

/** Письма, которые уже есть в ящике (без ожидания) — для проверки «письмо не пришло» после выдержки времени */
export async function findEmails(query: MailQuery): Promise<MailMessage[]> {
  const client = createClient();
  await client.connect();
  try {
    return await searchOnce(client, query);
  } finally {
    await client.logout();
  }
}

/** Ждёт письмо и возвращает самое новое; не пришло за таймаут — тест падает с адресом и периодом поиска (без содержимого писем) */
export async function waitForEmail(query: MailQuery, timeout: number = TIMEOUTS.long * 2): Promise<MailMessage> {
  const client = createClient();
  await client.connect();
  try {
    let found: MailMessage[] = [];
    await expect
      .poll(
        async () => {
          found = await searchOnce(client, query);
          return found.length;
        },
        { message: `Email to ${query.to}${query.subject ? ` with subject "${query.subject}"` : ''} since ${query.since.toISOString()} should arrive`, timeout, intervals: POLL_INTERVALS },
      )
      .toBeGreaterThan(0);
    return found[0];
  } finally {
    await client.logout();
  }
}

/** Первая ссылка письма, содержащая подстроку; адрес в сообщение об ошибке не попадает (в нём одноразовый токен) */
export function findLink(mail: MailMessage, part: string): string {
  const link = mail.links.find((candidate) => candidate.includes(part));
  if (!link) throw new Error(`Email "${mail.subject}" has no link containing "${part}" (${mail.links.length} links in the email)`);
  return link;
}
