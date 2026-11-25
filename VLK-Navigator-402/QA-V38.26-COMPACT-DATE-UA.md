# v38.26 — компактна дата перевірки

Блок містить лише «Остання перевірка наказу: ДД.ММ.РРРР» з checkedAt.
За відсутньої/некоректної дати: «Дату перевірки не отримано».
При недоступній мережі зберігається відома успішна дата, сьогоднішня не підставляється.
Дата медичної редакції в шапці не змінюється. API, cron, сховище й нормативні дані незмінні.

PASS: 365 тестів, lint, TypeScript, Next build, vinext build.
PASS: preview READY, desktop, mobile375 без переповнення, офлайн-перезавантаження.
Preview: dpl_J8nVfgYsdyCTCzYiBmzMGCsPEpMs
https://vlk-navigator-402-v3822-input-fixes-69u9uo7cq.vercel.app/

Production: dpl_6LH6btwT1cPVYtmV88bQn6HNqYRz
https://vlk-navigator-402-v3822-input-fixes.vercel.app/

146 файлів lib/, server/, app/api/ та vercel.json побайтово збігаються з v38.25 verified2.
Змінено лише відображення дати, регресійні очікування UI й цей звіт.
Дата береться з checkedAt, не attemptedAt і не latest.edition. Збережений результат
використовується офлайн; поточний час не підставляється. Нові ключі й ресурси не створені.

Production READY та promotion підтверджені. Стару PWA оновлено кнопкою «Оновити»;
на чинній адресі показано один рядок «Остання перевірка наказу: 21.10.2026».
Production mobile: clientWidth=scrollWidth=375; офлайн-перезавантаження зберігає дату.
Емуляцію мережі й viewport після тестів повернуто до звичайного стану.
Status HTTP200, checkedAt=2026-10-21T08:24:37.531Z, review=null, verifiedBase=null.
Cron: 17 5 * * * UTC, активний на поточному deployment; bypass=0.
Інший користувацький сайт v3825-live-verifi не змінювався.
