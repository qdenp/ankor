# PLAN.md — покрытие тест-кейсов Ankor автотестами

Снимок кейсов Allure TestOps (проект 366, https://rallyup.testops.cloud) на **2026-11-12**, сопоставленный с автотестами в `tests/specs` по `allure.allureId(...)`. Источник правды по кейсам — TestOps; этот файл — обзор покрытия.

**Как обновлять:** после нового автотеста — поменять статус его кейса здесь (скилл 04 / AGENTS §1). Полная пересборка — попросить агента собрать кейсы через MCP `testops_find_testcases` и сопоставить с `allureId` в коде.

Статусы: ✅ есть автотест · ✅⚠️ автотест есть, но кейс расходится с продуктом: часть шагов выполнить как написано нельзя, тест проверяет фактическое поведение (расхождения — раздел «Расхождения кейсов с продуктом» внизу; в тесте маркер `РАСХОЖДЕНИЕ(<номер>)`) · ⏭️ автотест есть, но пропущен (`test.skip` с TODO — покрывает кейс не полностью) · ❌ автотеста нет.

**⭐ — основная регрессия:** набор кейсов из выгрузки `report (1).csv` (90 кейсов). Покрывать в первую очередь, остальные кейсы TestOps — после. Шаги и номера — всё равно из TestOps (скилл 01), не из CSV.

## Очередь

С чего продолжать. Новый тест — по цепочке скиллов 01→04 (AGENTS §1); после него — поменять статус кейса ниже и убрать строку отсюда.

**Сначала — ⭐ без блокеров** (не нужны письма, Submit и решения пользователя):

**⭐ с блокерами:** письма (помощник `mailbox.ts` готов, пилот 71830) — 70944, 71564, 71565, 71606, Notification / email (8), Easy Join-регистрации 70977, 70979, 71047, 70980, 71182, 71426; Submit — 72667; второй owner — 73162; 71215 — существующий родитель; остальные — в таблице ниже.

| Кейс | Сейчас | Чего не хватает | Что нужно |
|---|---|---|---|
| 70944 ⭐ Forgot password несуществующий юзер | ❌ | тот же экран, что 70943; письмо не должно прийти (`findEmails` после выдержки) | тот же лимит Supabase; адрес `mailAddress('unregistered-<stamp>')` |
| 72684 ⭐ Create/edit drill: fields, role permissions, Visibility | ⏭️ `owner/10-drills` | шаги ролей: SysAdmin — выбор Visibility при создании и смена на Edit; Owner не правит Public-дрилл | шаги SysAdmin — тестом в `sysadmin/`; Public-дрилл на стенде |
| 71716 ⭐ Invite multiple user to plan by coach | ⏭️ `sysadmin/13-plans` | перенести в `coach/13-plans`: выбрать 5–10 пользователей, Send invites, сообщение «Invites saved. Emails sent: N» | **решение пользователя:** кому уходят реальные приглашения (письма) |
| 70897 ⭐ Успешная регистрация организации Lacrosse | ⏭️ `owner/01-signin` | полная регистрация через `/org-signup` (`OrgSignUpPage` уже есть) | каждая регистрация — неудаляемая организация и админ; согласовать частоту |


## Итого

| Feature | Кейсов | ✅ | ⏭️ | ❌ |
|---|---|---|---|---|
| Ankor - 1 version | 179 | 141 | 3 | 35 |
| 2 version | 52 | 19 | 0 | 33 |
| (автоматический кейс) | 1 | 1 | 0 | 0 |
| **Всего** | **232** | **161** | **3** | **68** |
| ⭐ Основная регрессия | 90 | 83 | 3 | 4 |

## Ankor - 1 version

### Athlete (5/8)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 71149 | ⭐ Manually Add Athlete by coach | ✅ | coach/05-athletes.spec.ts — создание атлета в организации пользователей, вход созданным; обязательны ещё graduation year и position |
| 71182 | ⭐ Add athlete + parent | ✅ | Add athlete + parent (owner/05-athletes) |
| 71215 | ⭐ Add athlete + parent  existing | ❌ |  |
| 71216 | Add manual > check email | ✅ | sysadmin/05-athletes.spec.ts — невалидный email атлета и родителя (текст приложения «Invalid email») |
| 71217 | Add manual > check email already registrated | ✅ | owner/05-athletes.spec.ts — email уже зарегистрирован («Email already registered.»); роли: owner, admin, coach (05-athletes) |
| 71218 | Пароль валидация | ✅ | owner/05-athletes.spec.ts — пароль короче 8 и несовпадение; aria-invalid, тексты — TODO в тесте; роли: owner, admin, coach (05-athletes) |
| 71219 | edit athlete | ❌ |  |
| 71253 | Delete athlete | ❌ |  |

### Coach (6/7)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 71990 | ⭐ Add coach manually | ✅ | owner/06-coaches.spec.ts |
| 71991 | ⭐ Edit coach | ✅ | owner/06-coaches.spec.ts |
| 72024 | Delete coach | ❌ |  |
| 72057 | ⭐ View coach | ✅ | owner/06-coaches.spec.ts |
| 72058 | Add manual > check email | ✅ | sysadmin/06-coaches.spec.ts — невалидный email коуча (текст приложения «Invalid email») |
| 72059 | Add manual > check email already registrated | ✅ | owner/06-coaches.spec.ts — email уже зарегистрирован («Coach already exists»); у coach создания коучей нет, версия под coach невозможна; роли: owner, admin (06-coaches; у coach нет создания коучей) |
| 72060 | Пароль валидация | ✅ | owner/06-coaches.spec.ts — пароль короче 8 и несовпадение; aria-invalid, тексты — TODO в тесте; роли: owner, admin (06-coaches; у coach нет создания коучей) |

### Drill (7/8)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 71835 | View drill | ✅⚠️ | owner/10-drills.spec.ts — карточка и View (Library Drill Full/Plain); Visibility на View нет, блок «Skills» вместо «Skill Mapping» (расхождение) |
| 71836 | Filters | ✅ | owner/10-drills.spec.ts — фильтры возраст, игроки, сегмент, навык, сочетание, очистка; Level нет; организация Library |
| 71837 | Search | ✅ | owner/10-drills.spec.ts — поиск по названию и по несуществующему (счётчик 0) |
| 71838 | Pagination | ✅ | owner/10-drills.spec.ts — по 12 на страницу, вторая страница другая, последняя = остаток по счётчику |
| 72682 | [NEW] Drill Library scope: only Public + own organization's drills | ✅ | owner/10-drills.spec.ts — Library видит Public и свои drills, не видит Second Org Drill; и наоборот (две организации Lacrosse) |
| 72683 | ⭐ [NEW] Drill detail: play instructional video (YouTube) | ✅ | owner/10-drills.spec.ts |
| 72684 | ⭐ [NEW] Create/edit drill: fields, role permissions, Visibility rules | ⏭️ | owner/10-drills.spec.ts — пропущен: covers only step 2 (create form fields); role and visibility steps are not implemented |
| 74151 | ⭐ Create drill | ✅ | owner/10-drills.spec.ts |

### Easy join (4/4)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 71847 | ⭐ Easy Join Codes | ✅ | owner/14-easy-join.spec.ts — создание кода в организации пользователей, удаление в finally; полей active/disabled в форме нет |
| 71848 | disabled, inactive, or expired code | ✅ | Easy Join Codes: Expired, удалён, исчерпан (owner/14-easy-join) |
| 71849 | Copy | ✅ | Easy Join Codes (owner/14-easy-join) |
| 71850 | Delete code | ✅ | Easy Join Codes (owner/14-easy-join) |

### Evaluation (12/12)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 71460 | ⭐ create evaluation | ✅ | owner/12-evaluations.spec.ts |
| 71493 | ⭐ Можно сделать оценку менее 3 только для 5 | ✅ | owner/12-evaluations.spec.ts — шаблон с шестью категориями (bootstrap); при шестой оценке ниже 3 сохранение отклоняется («You can only give 5 ratings below 3.»), ничего не сохраняется |
| 71494 | ⭐ Рейтинг категории ниже 3 раскрывает под-скиллы | ✅ | owner/12-evaluations.spec.ts |
| 71495 | ⭐ Ввод рейтинга выше 5 блокируется с предупреждением | ✅ | owner/12-evaluations.spec.ts |
| 71528 | ⭐ Оценка категории подтягивает оценку на все сабскилы | ✅ | owner/12-evaluations.spec.ts |
| 71561 | ⭐ Просмотр not submitted evaluation | ✅ | owner/12-evaluations.spec.ts |
| 71562 | ⭐ После submit генерируется evaluation report | ✅ | owner/12-evaluations.spec.ts |
| 71563 | ⭐ После submit генерируется персонализированный workout | ✅ | owner/12-evaluations.spec.ts |
| 71564 | ⭐ После submit атлет получает notification и email | ✅ | owner/16-notifications.spec.ts — после Submit атлет получает уведомление и письмо со ссылкой на отчёт (организация Notifications) |
| 71565 | ⭐ После submit родитель атлета получает notification и email | ✅ | owner/16-notifications.spec.ts — то же для родителя |
| 71567 | ⭐ View evaluation | ✅ | owner/12-evaluations.spec.ts |
| 71600 | ⭐ Edit evaluation | ✅ | owner/12-evaluations.spec.ts |

### Evaluation report (6/6)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 71601 | ⭐ Athlete видит свои репорты | ✅ | athlete/17-evaluation-reports.spec.ts |
| 71602 | ⭐ Parent видит отчёты привязанных к нему атлетов | ✅ | parent/17-evaluation-reports.spec.ts |
| 71603 | ⭐ Coach/Administrator/Owner видят все завершённые отчёты организации | ✅ | owner/17-evaluation-reports.spec.ts, coach/17-evaluation-reports.spec.ts |
| 71604 | ⭐ Родитель нескольких атлетов может перейти к отчётам конкретного ребёнка | ✅ | parent/17-evaluation-reports.spec.ts (Parent Multi — tests/setup) |
| 71605 | Переход по deep-link из уведомления/письма открывает отчёт напрямую | ✅ | owner/16-notifications.spec.ts — атлет открывает отчёт по ссылке из письма |
| 71606 | ⭐ Переход по deep-link из уведомления/письма открывает отчёт напрямую родителя | ✅ | owner/16-notifications.spec.ts — родитель открывает отчёт по ссылке из письма |

### Login (22/26)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 70897 | ⭐ Успешная регистрация организации Lacrosse | ⏭️ | owner/01-signin.spec.ts — пропущен: covers only navigation; the organization registration itself is not implemented yet |
| 70930 | Невалидный формат email | ✅ | валидация регистрации организации (owner/01-signin) |
| 70931 | Регистрация с уже зарегистрированным email не создаёт организацию | ✅ | валидация регистрации организации (owner/01-signin) |
| 70932 | Пароль валидация | ✅ | валидация регистрации организации (owner/01-signin) |
| 70933 | Невалидный номер телефона | ✅ | валидация регистрации организации (owner/01-signin) |
| 70934 | Успешная регистрация организации Basketball | ❌ |  |
| 70935 | Успешная регистрация организации Soccer | ❌ |  |
| 70936 | ⭐ Успешный вход зарегистрированного пользователя | ✅ | owner/01-signin.spec.ts |
| 70937 | Уже авторизованный пользователь при открытии Sign In | ✅ | owner/01-signin.spec.ts |
| 70938 | Неавторизованный пользователь перенаправляется на Sign In | ✅ | owner/01-signin.spec.ts |
| 70939 | Пустые поля | ✅ | owner/01-signin.spec.ts — `test.fail` до исправления текстов (ankor-training-fe#315) |
| 70940 | Невалидный формат email | ✅ | owner/01-signin.spec.ts |
| 70941 | Неверный  пароль | ✅ | owner/01-signin.spec.ts |
| 70942 | Несуществующий имайл | ✅ | owner/01-signin.spec.ts |
| 70943 | ⭐ Forgot password | ✅ | owner/01-signin.spec.ts — письмо Supabase, ссылка, смена пароля, выход, вход со старым (отказ) и новым паролем |
| 70944 | ⭐ Forgot password несуществующий юзер | ❌ |  |
| 70977 | ⭐ Athlete по join-коду без email родителя | ✅ | регистрация по join-коду (owner/03-signup) |
| 70979 | ⭐ Athlete по join-коду с email родителя | ✅ | регистрация по join-коду (owner/03-signup) |
| 70980 | ⭐ Parent регистрация по имайлу | ✅ | активация родителя (owner/03-signup) |
| 71013 | регистрация Coach по join-коду | ✅ | регистрация по join-коду: валидация и состояния кода (owner/03-signup) |
| 71046 | Валидация на имайл | ✅ | регистрация по join-коду: валидация и состояния кода (owner/03-signup) |
| 71047 | ⭐ Athlete + existing parent | ✅ | регистрация по join-коду (owner/03-signup) |
| 71048 | Пароль валидация | ✅ | регистрация по join-коду: валидация и состояния кода (owner/03-signup) |
| 71081 | experied code | ✅ | регистрация по join-коду: валидация и состояния кода (owner/03-signup) |
| 71082 | not active | ✅ | регистрация по join-коду: валидация и состояния кода (owner/03-signup) |
| 71083 | fully used | ✅ | регистрация по join-коду: валидация и состояния кода (owner/03-signup) |

### Manage user (6/6)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 72061 | View user | ✅ | owner/15-manage-users.spec.ts |
| 72062 | ⭐ Edit user | ✅ | owner/15-manage-users.spec.ts |
| 72063 | Пароль валидация | ✅ | owner/15-manage-users.spec.ts |
| 72064 | ⭐ active organization membership | ✅ | owner/15-manage-users.spec.ts |
| 72065 | ⭐ Deactivate | ✅ | owner/15-manage-users.spec.ts |
| 74184 | ⭐ Edit email | ✅ | owner/15-manage-users.spec.ts |

### Notification / email (8/8)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 71824 | ⭐ Invation athlete | ✅ | coach/16-notifications.spec.ts — уведомление создателю кода (coach), deep link на профиль атлета |
| 71825 | ⭐ Invation coach | ✅⚠️ | owner/16-notifications.spec.ts — уведомление создателю кода (owner), deep link на профиль тренера |
| 71826 | ⭐ Evaluation reports | ✅⚠️ | owner/16-notifications.spec.ts — уведомление атлету, родителю и Admin, deep link открывает отчёт; в кейсе «оунер», а приложение уведомляет Admin (Owner не получает) — TODO в тесте |
| 71827 | ⭐ Shared practice plans | ✅ | owner/16-notifications.spec.ts — уведомление атлету и родителю о приглашении в план, deep link открывает план |
| 71828 | ⭐ welcome email | ✅ | owner/16-notifications.spec.ts — welcome email после регистрации по коду и после ручного добавления |
| 71829 | ⭐ Evaluation reports | ✅ | owner/16-notifications.spec.ts — атлету и родителю приходят письма со ссылкой на один отчёт |
| 71830 | ⭐ shared plan | ✅ | owner/13-plans.spec.ts |
| 71831 | ⭐ Forgot email | ✅ | письмо Forgot password проверяет owner/01-signin.spec.ts (70943 — тот же сценарий) |

### Organization Profile (4/4)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 71116 | ⭐ owner / admin view own organization | ✅ | owner/04-organization.spec.ts |
| 71922 | ⭐ sys admin see all organization | ✅ | sysadmin/04-organization.spec.ts |
| 71924 | ⭐ Edit own organization | ✅ | owner/04-organization.spec.ts |
| 71957 | ⭐ Edit organization as sysadmin | ✅ | sysadmin/04-organization.spec.ts |

### Parent (7/8)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 71252 | ⭐ Carete parent | ✅ | owner/07-parents.spec.ts |
| 71254 | Carete parent 2more athlete | ✅ | owner/07-parents.spec.ts — обязательные поля, родитель с двумя атлетами (Sibling One/Two), вход родителем: два блока Session Summary |
| 71255 | Пароль валидация | ✅ | owner/07-parents.spec.ts — пароль короче 8 и несовпадение; aria-invalid, тексты — TODO в тесте; роли: owner, admin, coach (07-parents) |
| 71256 | ⭐ edit parent | ✅ | owner/07-parents.spec.ts |
| 71257 | Delete parent | ❌ |  |
| 71258 | Parent check email | ✅ | owner/07-parents.spec.ts — невалидный email родителя («Invalid email»); роли: owner, admin, coach (07-parents) |
| 71426 | ⭐ Activate from signup | ✅ | активация родителя (owner/03-signup) |
| 71427 | Do not activate parent | ✅⚠️ | owner/03-signup.spec.ts — родитель не активирован; у атлета виден email приглашённого родителя (расхождение с кейсом — раздел «Расхождения») |

### Plan (29/51)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 71639 | 007 Create Plan athlete | ❌ |  |
| 71640 | 008 Create Plan: filters athlete | ❌ |  |
| 71641 | ⭐ 016 Create plan: notes | ✅ | coach/13-plans.spec.ts |
| 71642 | ⭐ 001 View Plan athlete | ✅ | athlete/13-plans.spec.ts |
| 71643 | ⭐ 002 View Plan Parent | ✅ | parent/13-plans.spec.ts |
| 71644 | ⭐ 014 View Plan coach | ✅ | coach/13-plans.spec.ts |
| 71645 | ⭐ 020 View Plan  Owner / Admin | ✅ | owner/13-plans.spec.ts |
| 71646 | 011 Edit plan athlete | ❌ |  |
| 71647 | 006  Athlete Cant edit invited plan | ❌ |  |
| 71649 | 009 Delete plan athlete | ❌ |  |
| 71650 | 026 Edit  Plan  as Owner / Admin | ❌ |  |
| 71683 | Invite user to plan  by athlete | ❌ |  |
| 71716 | ⭐ Invite multiple user to plan  by coach | ⏭️ | sysadmin/13-plans.spec.ts — пропущен: case is for coach and needs 5-10 real invites + "Invites saved" toast; the test only opened the dialog |
| 71717 | ⭐ View invited plan as athlete | ✅ | athlete/13-plans.spec.ts — письмо-приглашение, ссылка открывает план (дриллы, порядок), редактирование запрещено, план в Invited; приглашает owner, а не коуч |
| 71718 | View invited plan as parent | ❌ |  |
| 71719 | View invited plan as coach | ❌ |  |
| 71752 | View edited plan | ❌ |  |
| 72600 | ⭐ 025 Create Plan as Administrator / Owner | ✅ | owner/13-plans.spec.ts |
| 72601 | 019 Reorder drills via drag-and-drop | ❌ |  |
| 72602 | ⭐ 030 Parent cannot create plan | ✅ | parent/13-plans.spec.ts |
| 72603 | Prebuilt checkbox visible only for System Administrator on own plan | ✅ | sysadmin/13-plans.spec.ts |
| 72604 | ⭐ 028 Non-sysadmin roles do not see Prebuilt checkbox | ✅ | owner/13-plans.spec.ts, coach/13-plans.spec.ts, athlete/13-plans.spec.ts — без Admin (нет тестового аккаунта) |
| 72605 | Prebuilt save blocked when plan contains Organization-scoped drill | ❌ |  |
| 72606 | Prebuilt plan appears in Prebuilt Plans for organizations of the same sport | ❌ |  |
| 72607 | Edit plan as System Administrator | ❌ |  |
| 72608 | 033 Parent is blocked from Edit screen | ✅ | parent/13-plans.spec.ts |
| 72609 | ⭐ 004 Athlete cannot edit a plan they were only invited to | ✅ | athlete/13-plans.spec.ts |
| 72610 | 021 CHECK: Coach can edit a plan they were only invited to (documented divergence) | ❌ |  |
| 72611 | ⭐ Prebuilt checkbox available to System Administrator on own plan in Edit | ✅ | sysadmin/13-plans.spec.ts |
| 72612 | ⭐ System Administrator does not see Prebuilt checkbox on a plan they did not create | ✅ | sysadmin/13-plans.spec.ts |
| 72613 | 027 Non-sysadmin roles do not see Prebuilt checkbox in Edit | ✅ | owner/13-plans.spec.ts, coach/13-plans.spec.ts, athlete/13-plans.spec.ts — без Admin (нет тестового аккаунта) |
| 72614 | ⭐ Unchecking Prebuilt removes plan from Prebuilt everywhere | ✅ | sysadmin/13-plans.spec.ts |
| 72615 | Prebuilt save blocked when plan contains Organization-scoped drill (Edit) | ❌ |  |
| 72616 | 022 Prebuilt Plans tab visible to Coach | ✅ | coach/13-plans.spec.ts |
| 72617 | 026 Prebuilt Plans and Org Plans tabs visible to Administrator / Owner / System Administrator | ✅ | sysadmin/13-plans.spec.ts |
| 72618 | 023 Search by plan name filters only the active tab | ✅ | coach/13-plans.spec.ts |
| 72619 | 000 Empty tab shows empty state, not another user's plans | ✅ | athlete/13-plans.spec.ts — под Athlete организации пользователей (нет своих планов) |
| 72620 | 018 Opening own plan row navigates to view screen, not edit | ✅⚠️ | owner/13-plans.spec.ts |
| 72621 | 013 Opening invited plan row navigates to view screen | ✅⚠️ | athlete/13-plans.spec.ts |
| 72622 | ⭐ 002 Athlete and Parent do not see Org Plans tab | ✅ | athlete/13-plans.spec.ts, parent/13-plans.spec.ts |
| 72623 | ⭐ 015 Coach does not see Org Plans tab | ✅ | coach/13-plans.spec.ts |
| 72624 | ⭐ 032 Parent does not see Prebuilt Plans tab | ✅ | parent/13-plans.spec.ts |
| 72625 | 005 Athlete sees Prebuilt Plans tab, Parent does not | ✅ | athlete/13-plans.spec.ts, parent/13-plans.spec.ts |
| 72627 | 029 CHECK: Duplicating a Prebuilt plan creates a custom copy on My Plans, original unchanged | ❌ |  |
| 72628 | ⭐ 017 Duplicate creates a copy with exact name format | ✅ | owner/13-plans.spec.ts, coach/13-plans.spec.ts — без Admin (нет тестового аккаунта) |
| 72630 | System Administrator can duplicate a plan when acting as Owner in an organization | ❌ |  |
| 72631 | ⭐ 003 Athlete cannot duplicate a plan | ✅ | athlete/13-plans.spec.ts |
| 72632 | 031 Parent cannot duplicate a plan | ✅ | parent/13-plans.spec.ts |
| 72717 | Invite on prebuild plan | ❌ |  |
| 72750 | 030  Create own plan with private drill | ❌ |  |
| 72783 | Sysy admin create personal plan | ❌ |  |

### Roles (13/16)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 71360 | Soccer card | ❌ |  |
| 71818 | ⭐ Home page | ✅ | coach/02-homepage.spec.ts |
| 71821 | ⭐ homepage | ✅ | athlete/02-homepage.spec.ts |
| 71822 | ⭐ homepage | ✅ | parent/02-homepage.spec.ts |
| 71823 | ⭐ Home page | ✅ | owner/02-homepage.spec.ts |
| 71843 | ⭐ Permission | ✅ | owner/90-permissions.spec.ts |
| 71844 | ⭐ Permission | ✅ | coach/90-permissions.spec.ts |
| 71845 | ⭐ Permission | ✅ | athlete/90-permissions.spec.ts |
| 71846 | ⭐ Permission | ✅ | parent/90-permissions.spec.ts |
| 71889 | ⭐ Permission | ✅ | sysadmin/90-permissions.spec.ts |
| 72667 | ⭐ Workout drills come from every mapped drill on Primary Development Focus skills, no duplicates | ❌ |  |
| 72668 | No workout shows empty state | ✅ | athlete/02-homepage.spec.ts — под Athlete организации Users (нет оценок) — пользователю нужно разобраться в кейсе (решение 2026-12-28): сверить ожидаемое с продуктом |
| 72674 | [NEW] Coach Home: quick actions set without Add Drill | ✅ | coach/02-homepage.spec.ts — пользователю нужно разобраться в кейсе (решение 2026-12-28): сверить ожидаемое с продуктом |
| 72679 | ⭐ [NEW] Home page (System Administrator) | ✅ | sysadmin/02-homepage.spec.ts |
| 73162 | ⭐ Drill/ skill | ❌ |  |
| 74719 | Permission TO OTHER ORG | ✅ | sysadmin/90-permissions.spec.ts |

### Score Card Template (3/5)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 71292 | ⭐ Create Template | ✅ | owner/11-scorecard-templates.spec.ts |
| 71293 | ⭐ Create Template with 2+ category | ✅ | owner/11-scorecard-templates.spec.ts |
| 71294 | Delete template | ❌ |  |
| 71327 | Edit template | ❌ |  |
| 71393 | ⭐ Make inactive | ✅ | owner/11-scorecard-templates.spec.ts |

### Skill (5/5)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 71785 | view skill lab | ✅⚠️ | owner/09-skills.spec.ts — карточка и View (Library Skill Shooting); полей Status, Sport id, Created, Updated на View нет, Drill map пуст (расхождение) |
| 71832 | Search | ✅ | owner/09-skills.spec.ts — поиск по названию и по несуществующему (счётчик 0) |
| 71833 | Filter | ✅⚠️ | owner/09-skills.spec.ts — фильтр по категории; кнопки Reset filters нет, сброс «All categories» (расхождение) |
| 71834 | Пагниация | ✅ | owner/09-skills.spec.ts — пагинация: 12 на страницу, последняя = остаток по счётчику |
| 74217 | ⭐ Create  skill | ✅ | owner/09-skills.spec.ts |

### Team (4/5)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 71851 | ⭐ Create team | ✅ | owner/08-teams.spec.ts |
| 71852 | Create team non lacrose | ✅⚠️ | owner/08-teams.spec.ts — поля Sport в форме нет (расхождение с кейсом); роли: owner, admin, coach |
| 71854 | Create inactive | ✅ | owner/08-teams.spec.ts — неактивная команда, статус Inactive в таблице; роли: owner, admin, coach |
| 71855 | Delete team | ✅ | owner/08-teams.spec.ts — удалённой команды нет в Teams и в выборе команды Easy Join; роли: owner, admin, coach |
| 71856 | Delete team with athlete and code | ❌ | в кейсе нет ожидаемого результата — кейс надо проверить самим и дописать ожидания. Проверено вручную 2026-12-28 (owner, организация Users): диалог «Delete <имя>? This action cannot be undone.» без предупреждения; команда удаляется; атлет остаётся без команды («—»); активный Easy Join код остаётся Active с командой «No team» (код-сирота). Вопрос разработчикам: должен ли код деактивироваться, и можно ли удалять команду с атлетами |

## 2 version

### Import athlete (12/29)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 74319 | Download CSV template — скачивание шаблона без запуска импорта (alt course 2a) | ✅ | owner/05-athletes.spec.ts — организация Users |
| 74324 | Team и position в CSV сопоставляются регистронезависимо | ❌ |  |
| 74326 | Email принадлежит деактивированному атлету в этой организации — строка пропускается | ❌ |  |
| 74327 | Пропущенные (skip) строки не учитываются ни в success, ни в fail счётчике тостера | ❌ |  |
| 74328 | Fail-строки: пропущены обязательные поля | ✅⚠️ | owner/05-athletes.spec.ts — организация Users |
| 74329 | Fail-строка: Невалидный формат email атлета | ✅ | owner/05-athletes.spec.ts — организация Users |
| 74330 | Fail-строка: Неизвестное значение gender (не Female/Male/Non-binary/Other) | ✅ | owner/05-athletes.spec.ts — организация Users |
| 74331 | Fail-строка: Неизвестное значение position (не существует в организации) | ✅ | owner/05-athletes.spec.ts — организация Users |
| 74332 | Fail-строка: Неизвестное значение team (не существует в организации) | ✅ | owner/05-athletes.spec.ts — организация Users |
| 74333 | Fail-строка: Email атлета повторяется повторно в этом же файле | ✅ | owner/05-athletes.spec.ts — организация Users |
| 74334 | Fail-строка: Email атлета принадлежит логину Coach/Parent/другому не-athlete логину | ❌ |  |
| 74335 | Fail-строка: parent_email совпадает с email атлета в этой же строке | ✅ | owner/05-athletes.spec.ts — организация Users |
| 74336 | Fail-строка: parent_email принадлежит логину, который не является parent-only (например, тот же email — Coach/Athlete) | ❌ |  |
| 74337 | Невалидный формат | ✅⚠️ | owner/05-athletes.spec.ts — организация Users |
| 74339 | Backend не откатывает успешные строки при наличии fail-строк в том же файле | ✅ | owner/05-athletes.spec.ts — организация Users |
| 74340 | Все поля Parent пустые — атлет добавлен без опекуна | ❌ |  |
| 74341 | Parent уже существует и поля не затираются | ❌ |  |
| 74342 | Частично заполненные поля Parent (например, указан parent_first_name, но пуст parent_email) — строка fail | ❌ |  |
| 74343 | parent_email совпадает с существующим parent-only логином — связывание без создания нового | ❌ |  |
| 74344 | создаётся новый parent-логин и отправляется приглашение | ❌ |  |
| 74346 | Импорт CSV со 101 строкой данных — поведение при превышении лимита | ❌ |  |
| 74347 | Импорт CSV только с заголовком, без строк данных (0 строк) | ✅⚠️ | owner/05-athletes.spec.ts — организация Users |
| 74404 | Email принадлежит деактивированному атлету в другой организации — строка пропускается(clone) | ❌ |  |
| 74437 | Все поля Parent пустые — атлет добавлен без опекуна в другую организацю | ❌ |  |
| 74472 | 1 athlete in 2 org | ❌ |  |
| 74474 | 1 athlete in 2 org + manual | ❌ |  |
| 74507 | Частично заполненные поля Athlete | ✅ | owner/05-athletes.spec.ts — организация Users |
| 74508 | Different Parent in different organization | ❌ |  |
| 74541 | Second Parent | ❌ |  |

### Other changed (0/8)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 74368 | Существующий атлет не может присоединиться ко второй организации через Easy Join (UC-1a) | ❌ |  |
| 74438 | к импортированному добавить родителя | ❌ |  |
| 74439 | сделать ev атлету | ❌ |  |
| 74473 | add manual athlete | ❌ |  |
| 74680 | Add manual + import | ❌ |  |
| 74681 | add coach | ❌ |  |
| 74683 | Athlete уже существует в другой организации | ❌ |  |
| 74685 | 2 athlete different orgs | ❌ |  |

### Switch organization (6/12)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 74351 | Athlete с одной активной организацией — контрол показывает только название, без списка | ✅ | athlete/02-homepage.spec.ts — шаги 3–4 (вторая организация) не автоматизированы |
| 74352 | Athlete с двумя и более активными организациями — клик по контролу открывает список | ❌ |  |
| 74353 | Роль Coach не видит контрол переключения организации | ✅ | coach/02-homepage.spec.ts |
| 74354 | Роль Parent не видит контрол переключения организации | ✅ | parent/02-homepage.spec.ts — кейс переписан под UC-42 |
| 74355 | Роль Owner не видит контрол переключения организации | ✅ | owner/02-homepage.spec.ts |
| 74356 | Роль Administrator не видит контрол переключения организации | ✅ | admin/02-homepage.spec.ts |
| 74358 | Контрол расположен внизу Athlete-сайдбара, над профилем, и всегда показывает текущую организацию | ❌ |  |
| 74363 | Браузер запоминает последнее успешное переключение | ❌ |  |
| 74364 | Выбор организации, которая деактивировала атлета | ❌ |  |
| 74365 | После ошибки "You don't have access to this organization." пользователь остаётся на экране с актуальным контекстом предыдущей организации | ❌ |  |
| 74366 | Вход с нового устройства/браузера без запомненного выбора — контекст по умолчанию: первая добавленная организация | ❌ |  |
| 74574 | Роль Sys admin не видит контрол переключения организации(clone) | ✅ | sysadmin/04-organization.spec.ts |

### Sysadmin switch organization (1/2)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 74607 | Sysadmin see all organization | ✅ | sysadmin/04-organization.spec.ts |
| 74684 | Браузер запоминает последнее успешное переключение(clone) | ❌ |  |

### (без раздела) (0/1)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 74686 | Проверить соответствие дизайну/верстке | ❌ |  |

## (автоматический кейс)

### Logout (1/1)

| Кейс | Название | Статус | Автотест |
|---|---|---|---|
| 74820 | should logout as owner | ✅ | owner/99-auth.spec.ts |

## Расхождения кейсов с продуктом

Кейсы, где шаги нельзя выполнить так, как они написаны: приложение ведёт себя иначе. Тест проверяет фактическое поведение, в коде у него маркер `РАСХОЖДЕНИЕ(<номер>)` (его наличие в тесте без строки здесь не пройдёт `npm run lint`). Решение — за разработчиками или автором кейса: поправить продукт или текст кейса; после этого маркер и строка убираются. Тексты сообщений об ошибках («сырые» тексты валидатора вместо текстов кейса) сюда не входят: их исправляет задача про уведомления, в тестах для них `TODO(<номер>)`.

| Кейс | В кейсе | В приложении | Как проверено | Что решить |
|---|---|---|---|---|
| 71825 | уведомление «New member joined» ведёт в профиль на странице Athletes | для тренера профиль открывается на странице Coaches | 2026-12-23, `owner/16-notifications` | уточнить текст кейса |
| 71826 | шаг 3: уведомление об оценке видит «оунер» | уведомление получают атлет, родитель и Admin; Owner не получает (оценки отправляли coach, второй owner и Admin) | 2026-12-23, `owner/16-notifications` | разработчикам: так задумано? иначе поправить текст кейса («Admin») |
| 71427 | у атлета не привязан родитель, пока тот не активирован | у атлета сразу виден email приглашённого родителя (Parent email), аккаунт не активирован | 2026-12-24, `owner/03-signup` | уточнить текст кейса: «не активирован» вместо «не привязан» |
| 71852 | в форме New Team поле Sport (необязательное): выбрать Soccer → у команды лейбл soccer | в форме организации Lacrosse поля Sport нет, команда создаётся без лейбла спорта | 2026-12-28, `owner/08-teams` (owner и sysadmin) | уточнить: поле Sport нужно показывать, или поправить кейс |
| 71833 | Reset filters сбрасывает фильтр | кнопки Reset filters нет; фильтр сбрасывается выбором «All categories» | 2026-12-28, `owner/09-skills` | уточнить текст кейса |
| 71785 | в списке Status, Visibility, Updated; на View — Visibility, Status, Sport id, Created, Updated; Drill map показывает связанные drills | карточка: видимость, категория, уровень; View: название, категория, уровень, описание, Drill map, Media; Drill map у skill, вписанного в drill, пуст («No drills mapped to this skill.») | 2026-12-28, `owner/09-skills` | уточнить текст кейса; разработчикам: должна ли связь drill → skill попадать в Drill map |
| 71835 | на экране View drill есть Visibility и блок «Skill Mapping» | Visibility (Organization/Public) только на карточке списка; блок называется «Skills» | 2026-12-28, `owner/10-drills` | уточнить текст кейса |
| 72610 | Coach может править план, куда его только пригласили | расхождение зафиксировано в названии кейса («documented divergence») | автотеста нет (❌) | решить, что считать верным |
| 72620 | клик по строке своего плана открывает view-экран плана | клик по строке ничего не открывает (URL остаётся /practice-plans); view-экран открывает ссылка View на карточке | 2026-12-28, `owner/13-plans` | уточнить: строка должна быть кликабельной или кейс переписать на View |
| 72621 | клик по строке invited-плана открывает view-экран | то же: клик по строке ничего не открывает, открывает ссылка View | 2026-12-28, `athlete/13-plans` | как 72620 |
| 74337 | не CSV-файл: после «Import» текст «This file could not be read. Upload a CSV file.» | ошибка видна сразу при выборе файла, текст «Invalid file format», кнопка Import недоступна | 2026-12-28, `owner/05-athletes` | уточнить: текст и поведение кейса или переписать кейс |
| 74347 | файл только с заголовком: после «Import» текст «The file has no athlete rows.» | ошибка сразу при выборе файла, текст «The file has no athletes», Import недоступна | 2026-12-28, `owner/05-athletes` | как 74337 |
| 74328 | файл без обязательных колонок: текст «The file is missing required columns. Download the template and try again.» | при выборе файла: «Missing columns: gender, graduation_year, team, position», Import недоступна | 2026-12-28, `owner/05-athletes` | как 74337 |
