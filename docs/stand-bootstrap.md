# Развёртывание тестовых аккаунтов и данных стенда

Как с нуля подготовить аккаунты и данные, на которых держатся автотесты Ankor: на новом тестовом ящике, на новом стенде после того, как данные стенда потеряны, или чтобы переехать на свежие организации, когда в текущих накопилось слишком много неудаляемых записей (отчёты, планы, дриллы, деактивированные пользователи): новые организации и аккаунты создаются тем же bootstrap, старые остаются как есть. Документ должен описывать всё, что создаёт bootstrap, — его обновляют вместе с каждым новым постоянным пользователем, командой, планом или другой записью. Одна команда — `npm run stand:bootstrap` — создаёт всё, чего не хватает, и пропускает то, что уже есть.

## Что понадобится

| Что | Зачем |
|---|---|
| Ящик Gmail для тестов (сейчас `ankor.autotests@gmail.com`) с двухэтапной аутентификацией и паролем приложения | Все аккаунты тестов — plus-адреса этого ящика (`ankor.autotests+coach@gmail.com`), письма стенда приходят в него. Пароль приложения: https://myaccount.google.com/apppasswords (в меню пункта нет) |
| Аккаунт System Administrator на стенде | Роль сисадмина не выдаётся через интерфейс: нужен существующий аккаунт |
| Адрес стенда | `ANKOR_BASE_URL` |
| Для другого стенда — его Supabase | `SUPABASE` в `tests/config.ts`: адрес `*.supabase.co`, публичный `anonKey` и `storageKey`; берутся из фронтенд-бандла стенда |

Регистрация организаций на стенде не требует подтверждения email: организация и её owner создаются сразу.

## Шаги

1. **Переменные окружения.** Скопировать `.env.example` в `.env.d333afta2q6llv` и заполнить:

   | Переменная | Значение |
   |---|---|
   | `ANKOR_BASE_URL` | адрес стенда |
   | `ANKOR_MAIL_ADDRESS` | адрес тестового ящика |
   | `ANKOR_MAIL_APP_PASSWORD` | пароль приложения Gmail (для проверки писем) |
   | `ANKOR_TEST_PASSWORD` | общий пароль тестовых аккаунтов: с ним bootstrap их создаёт |
   | `ANKOR_SYSADMIN_EMAIL`, `ANKOR_SYSADMIN_PASSWORD` | сисадмин |

   Пароль bootstrap берёт **только** из `ANKOR_TEST_PASSWORD` (не из `ANKOR_OWNER_PASSWORD` и т. п.). Адреса ролей задавать не нужно: они строятся из адреса ящика (`PEOPLE` в `tests/config.ts`). `ANKOR_<ROLE>_EMAIL` и `ANKOR_<ROLE>_PASSWORD` — только чтобы временно переопределить отдельную роль.
2. **Установка:** `npm ci`, затем `npx playwright install chromium`, если браузера ещё нет.
3. **Развёртывание:** `npm run stand:bootstrap`. Около 5 минут на пустом стенде и около 2 минут, если всё уже есть. Шаги идут по порядку; если какой-то упал, исправить причину и запустить команду снова — созданное раньше она пропустит.
4. **Проверка:** `npm run test:all` должен пройти полностью (около 14 минут).
5. **CI:** в GitHub → Settings → Secrets and variables → Actions завести те же `ANKOR_MAIL_ADDRESS`, `ANKOR_TEST_PASSWORD`, `ANKOR_SYSADMIN_EMAIL`, `ANKOR_SYSADMIN_PASSWORD` (и `ALLURE_TOKEN` для TestOps). Секреты отдельных ролей больше не нужны: если они остались, их надо удалить, иначе CI будет входить старыми аккаунтами.

## Что создаётся

Все имена — константы в `tests/config.ts` (`PEOPLE`, `STAND`, `ORGANIZATIONS`, `PLANS`). Ничего из этого тесты не удаляют.

**Организации** (вид спорта Lacrosse, Coed): «Ankor Autotests» — основная; «Ankor Autotests Edit» — её переименовывает `sysadmin/04-organization`, команда организации — «Autotest Team Edit»; «Ankor Autotests Second» — вторая организация для пользователей с двумя членствами; «Ankor Autotests Users» — для тестов, которые создают пользователей и регистрируют новых (06, 07, 15, 71830, 70943): неудаляемые пользователи не засоряют списки основной организации. В ней команда «Autotest Team Users», атлет `Users Org Athlete` и план «Users Invited Plan» (приглашён этот атлет); «Ankor Autotests Notifications» — для тестов уведомлений и писем после Submit оценки (16-notifications): отчёты копятся на каждом прогоне и не должны забивать списки основной организации. В ней команда «Autotest Team Notify» (один атлет `Notify Org Athlete`, его родитель `Notify Org Parent`, coach `Notify Org Coach` и Admin `Notify Org Admin`) и шаблон оценки «Autotest Evaluation Template». «Ankor Autotests Library» — постоянные drills и skills для кейсов просмотра, поиска, фильтров и пагинации библиотеки (шаг bootstrap «organization with the Drills and Skills library data»): drills и skills не удаляются, а тесты создания (09, 10) копят записи в основной организации, поэтому свой неизменный набор лежит отдельно. Команда «Autotest Team Library», owner `owner-library`. Skills «Library Skill Shooting» (Shooting, Beginner) и «Library Skill Dodging» (Dodging, Intermediate). Drills: «Library Drill Full» (Shooting, 4–12 игроков, возраст 10–14, все поля и оба навыка), «Library Drill Young» (Dodging, 2–6 игроков, возраст 6–9, навык Dodging), «Library Drill Older» (Shooting, 10–20 игроков, возраст 15–18, без навыков), «Library Drill Plain» (Stickwork, только обязательные поля: «Any size», «Any age», без описания и навыков). Drill второй организации «Second Org Drill» (создаёт `owner-second-org` в «Ankor Autotests Second», 72682: библиотека не показывает чужие organization-drills). Библиотека показывает ещё Public-записи вида спорта (сотни, число меняется), поэтому тесты ищут свои записи по имени, а не считают список.

**Команды основной организации:** «Autotest Team Primary» (Primary Team Athlete), «Autotest Team Athlete» (первая команда организации, её создаёт регистрация; атлетов в неё не добавляем и не оцениваем), «Autotest Team Evaluated» (Evaluated Athlete: его оценивают тесты 12-evaluations), «Autotest Team Workout» (Workout Athlete: его оценивает тест 71563 — своя команда, чтобы Submit двух групп 12-evaluations шли параллельно), «Autotest Team First» (First Team Athlete) и «Autotest Team B» (Second Athlete) — дети Pair Parent Two, их никто не оценивает, «Autotest Team Two Orgs». **В каждой оцениваемой команде ровно один атлет:** Submit оценивает всю команду, а таблица оценки показывает по колонке и кнопке «Add +» на атлета; Page Object оценок рассчитан на одну колонку. Вторая организация — «Autotest Team C».

**Аккаунты** (`<ящик>+<ключ>@gmail.com`, пароль `ANKOR_TEST_PASSWORD`):

| Ключ | Имя | Роль, организация |
|---|---|---|
| `owner` | Autotest Owner | owner основной |
| `coach` | Autotest Coach | coach |
| `parent-primary` | Primary Team Parent | parent, ребёнок — Primary Team Athlete |
| `athlete-primary` | Primary Team Athlete | athlete, Team Primary |
| `athlete-evaluated` | Evaluated Athlete | athlete, Team Evaluated; его оценивают тесты 12-evaluations |
| `athlete-workout` | Workout Athlete | athlete, Team Workout; его оценивает тест 71563 (один отчёт из bootstrap, дальше +1 за прогон) |
| `athlete-team-first` | First Team Athlete | athlete, Team First; один отчёт оценки, никто его не оценивает |
| `athlete-second` | Second Athlete | athlete, Team B; один отчёт оценки, никто его не оценивает |
| `parent-pair-2` | Pair Parent Two | parent двух неоцениваемых атлетов из разных команд (First Team и Second Athlete; 71604) |
| `admin` | Autotest Admin | Admin основной; заведён под Admin-варианты кейсов (роль Administrator, проект `admin`) |
| `admin-logout` | Logout Admin | Admin основной, используется тестом logout (`99-auth`): logout отзывает все сессии аккаунта, поэтому под основной ролью его не делаем. Admin, а не второй Owner: список организаций показывает админом одного из owner и подменил бы «Autotest Owner» |
| `owner-users` | Users Org Owner | owner «Ankor Autotests Users» (`loginAs('usersOwner')`) |
| `athlete-users` | Users Org Athlete | athlete «Ankor Autotests Users»: к нему тест создания родителя привязывает родителя |
| `athlete-sibling-one` | Users Org Sibling One | athlete «Ankor Autotests Users», команда «Autotest Team Users»: первый из двух атлетов, к которым 71254 привязывает одного родителя |
| `athlete-sibling-two` | Users Org Sibling Two | то же, второй атлет (71254) |
| `athlete-joined` | Joined Code Athlete | athlete «Ankor Autotests Users», команда Join Codes; зарегистрирован по постоянному исчерпанному join-коду (71083), не удалять |
| `owner-library` | Library Org Owner | owner «Ankor Autotests Library» (`loginAs('libraryOwner')`): создаёт и владеет постоянными drills и skills библиотеки |
| `owner-notify` | Notify Org Owner | owner «Ankor Autotests Notifications» (`loginAs('notifyOwner')`) |
| `coach-notify` | Notify Org Coach | coach «Ankor Autotests Notifications» (`loginAs`-аккаунт `notifyCoach`): под ним отправляется оценка группы 16-notifications |
| `admin-notify` | Notify Org Admin | Admin «Ankor Autotests Notifications»: уведомление об отправленной оценке получает он, а не owner (71826) |
| `athlete-notify` | Notify Org Athlete | athlete «Ankor Autotests Notifications», команда Notify: его оценивает группа 16-notifications (по Submit за прогон) |
| `parent-notify` | Notify Org Parent | родитель `athlete-notify` |
| `coach-users` | Users Org Coach | coach «Ankor Autotests Users» (`loginAs('usersCoach')`): под ним coach создаёт пользователей (71149) |
| `forgot-password-users` | Forgot Password | coach «Ankor Autotests Users» для 70943: тест меняет ему пароль и возвращает общий |
| `owner-edit-org` | Edit Org Owner | owner «Ankor Autotests Edit» |
| `owner-second-org` | Second Org Owner | owner «Ankor Autotests Second» |
| `athlete-two-orgs` | Two Orgs Athlete | athlete в основной и во второй организации |
| `parent-two-orgs` | Two Orgs Parent | его parent, тоже в обеих организациях |

**Join-коды организации пользователей** (команда «Autotest Team Join Codes», её создаёт bootstrap): постоянный просроченный код (дата окончания 2020-01-01; кейсы 71081, 71848) и постоянный исчерпанный (лимит 1, использован «Joined Code Athlete», срок до 2028-12-22; кейс 71083). После 2028-12-22 исчерпанный код станет просроченным: удалить его в Easy Join Codes и запустить bootstrap — он создаст новый (для нового атлета — новый ключ в `PEOPLE`). Коды находятся в списке по команде и пометке («Expired», «1 / 1»); постоянные коды тесты не меняют; временные (лимит 8 или 9) тесты кодов создают и удаляют сами.

**Прочие данные основной организации:**
- шаблон оценки «Autotest Six Categories Template» (шесть категорий по одному навыку, у каждого своё видео) — для 71493: тест только открывает форму оценки и ничего не сохраняет;
- шаблон оценки «Autotest Evaluation Template»: категория «Category1» и навыки Skill1–Skill4, у каждого своё видео;
- планы owner: «Athlete Invited Plan» (приглашён Primary Team Athlete) и «Coach Invited Plan» (приглашён Autotest Coach) и «Owner Origin For Duplicate» (его дублирует `owner/13-plans`, 72628); планы coach «Coach Origin For Duplicate» (его дублирует `coach/13-plans`, 72628) и «Coach Search Plan» (его читает поиск 72618);
- по одному отчёту оценки у Primary Team Athlete, Evaluated Athlete (чтобы тесты 17-evaluation-reports не зависели от Submit из 12-evaluations) First Team Athlete и Second Athlete (71604, дети Pair Parent Two): четыре Submit. Повторный запуск bootstrap их не добавляет: у каждого атлета отчёт ищется на всех страницах списка.

**Общее для стенда:** Prebuilt-план сисадмина «Prebuilt Base Plan»: Prebuilt-планы видны всем организациям одного вида спорта, поэтому он один на стенд.

Временные пользователи тестов создаются с адресами `<ящик>+temp-<роль>-<время>` (`tempEmail` в `config.ts`); тест деактивирует их сам, накопленных — `npm run test:setup -- --grep "deactivate users created by tests"`.

## Как устроен bootstrap

`tests/setup/bootstrap-stand.spec.ts`, проект Playwright `setup` (в `test:all` и CI не входит), без ретраев. Каждый шаг сначала проверяет, есть ли его данные, и создаёт только недостающее:
- аккаунт есть — если под ним проходит вход по API Supabase (`tests/helpers/supabase-auth.ts`); поиск в списках стенда видит новых пользователей с задержкой, поэтому на него не опираемся;
- команда, шаблон, план, атлет во второй организации есть — если запись появилась в списке после поиска за 15 секунд;
- роли Admin и Owner выдаются в Manage Users: пользователь создаётся коучем, затем ему меняется роль;
- отчёты First и Second Athlete создаются, только если его ещё нет (отчёты нельзя удалить);
- членство в двух организациях — импортом CSV во второй организации: атлет и родитель с уже существующими email добавляются в неё. Если строка отклонена, шаг падает с текстом причины из файла отклонённых строк.

Добавить новые постоянные данные — новым шагом в этот файл и константой в `config.ts`, а не отдельным разовым тестом.

## Особенности стенда, на которые уже наступали

- Регистрация организации сразу входит под новым owner, поэтому она идёт в отдельном контексте браузера.
- Сохранение атлета бывает дольше 10 секунд (форма показывает «Saving…»).
- Окно выбора навыков в оценке показывает по одному пункту на видео: навыкам шаблона нужны разные видео.
- Импорт атлетов требует колонку `position` (например, «Attack»), хотя в шаблоне CSV она без пометки обязательности.
- Пустой результат поиска таблица показывает без строки заголовков.
- Первый вход в только что созданную организацию бывает медленным: шаг bootstrap мог упасть на ожидании страницы Plans — повторный запуск проходит.
- Команду атлета изменить нельзя (поле не редактируется): атлет не в той команде — это новый аккаунт, старый «выводят из оборота» (смена email и имени на «Retired AccountN», деактивация). Команды без атлетов можно удалять, с атлетами — только переименовывать.
- Оценка показывает один столбец и один «Add +» на атлета: у оцениваемой команды должен быть ровно один атлет.
- Список организаций показывает в колонке «Admin» одного пользователя организации — предположительно первого зарегистрированного owner/admin (при его деактивации — следующего по порядку регистрации; не проверено). Поэтому постоянный логаут-аккаунт заведён как Admin, а не второй Owner: иначе столбец показал бы его вместо «Autotest Owner» (так упали 9 тестов).
- Список отчётов оценок постраничный, по 12 на странице; до 12 отчётов пагинации нет.
- Prebuilt-планы общие для организаций одного спорта: bootstrap создаёт его под сисадмином в организации с тем же видом спорта (Lacrosse).
- Список пользователей: серверный поиск Manage Users отстаёт и кэширует пустые результаты, поэтому поиск пользователя перезагружает страницу.
- Планы и отчёты не удаляются, пользователи только деактивируются; деактивированных bootstrap не активирует.
