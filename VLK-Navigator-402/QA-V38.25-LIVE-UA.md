# Перевірка v38.25 live

- PASS: 365 автоматизованих тести; 12 нових серверних/інтерфейсних перевірок.
- PASS: lint, TypeScript, Next.js і vinext/Cloudflare build.
- PASS: реальні Blob create-if-absent та ETag CAS, один переможець; тестові об’єкти прибрані.
- PASS: справжній запуск з Vercel 21.10.2026 08:24:37 UTC, редакція 09.10.2026.
- Кандидат: b60be00e501926a9295f7909b108d3291ab575e6302647b67082900092538958.
- PASS: diff HTTP 200, 1 404 014 байтів, точний хеш відповідає маніфесту кандидата.
- PASS: без CRON_SECRET — 401; повторні авторизовані запити — skipped, без нових запитів Ради.
- PASS: preview, мобільна ширина 375 без переповнення, пошук і відкриття статті 39, console errors [].
- PASS: production API показує live=true, review=null, verifiedBase=null.
- Нормативний lib/ SHA-256 незмінний: 41e68b08063bebe14f388d2626947e6c656e903f5eda73319a772f3af59b3a58.

Preview: dpl_82bDMBFUDa8i4R3dxSEwwjXV4VCF
https://vlk-navigator-402-v3822-input-fixes-89luud8rc.vercel.app/
Production: dpl_ASxbjrZk8J8Y8wpVo7HMYjV7eNz4
https://vlk-navigator-402-v3822-input-fixes.vercel.app/
Rollback verified1: dpl_9VsnjRnPiCW1fjZYCanaNuqfQpzM

Cron активований у Vercel: 17 5 * * *, UTC. Перший автоматичний запуск за розкладом
ще не спостерігався; ручний виклик тієї самої функції підтверджено. На Hobby — у межах години.

Початковий preview-запуск завершився помилкою без кандидата. Після підтвердження
стану його резервування вручну звільнено один раз умовним записом для діагностики;
наступний запуск успішний. Автоматичних повторів у межах доби немає.

Під час діагностики CLI несподівано створив bypass-токен і окремий тестовий проєкт.
Токен відкликано без заміни (підтверджено 0 bypass), помилковий diagnose-local
prj_8vd8jYAPtc8frqS2gTnU2W50DqM4 видалено. Діагностичний файл не містив значень
секретів. Основний захист all_except_custom_domains залишився тим самим.

Тариф Hobby active, trial відсутній; точний залишок квоти API не повернув.
Залишилися тільки погоджене приватне Blob-сховище та серверні ключі цього проєкту.

## Фінальна перевірка PWA — PASS

Preview виправлення: dpl_2JLbC5bk3GNXgv2RWg5SoD2atYFd (READY).
https://vlk-navigator-402-v3822-input-fixes-qp0dfi783.vercel.app/
Production після перевірки й promotion: dpl_ASxbjrZk8J8Y8wpVo7HMYjV7eNz4 (READY).
https://vlk-navigator-402-v3822-input-fixes-hjw6w2cuo.vercel.app/
Чинний URL: https://vlk-navigator-402-v3822-input-fixes.vercel.app/

- Виключено три службові Pages Router manifest JS з offline manifest; усі 105 потрібних ресурсів preview HTTP 200.
- Повторна vinext-збірка успішна; Next build, lint, TypeScript і 365 тестів PASS.
- Стара production-PWA показала «Нова версія готова». Після «Оновити» завантажила новий UI і живий статус. Автоматичного перезавантаження до натискання не було.
- Chrome DevTools Offline: перезавантаження preview і production, пошук статті 39 та читання статті PASS; повне пояснення preview також PASS.
- Production офлайн чесно показує «Живий статус недоступний · показано збережений результат».
- Production mobile: clientWidth=scrollWidth=375, горизонтального переповнення немає.
- Мережеву емуляцію повернуто No throttling, viewport override скинуто, Онлайн підтверджено.
- Production status 200, diff 200 / 1 404 014 байтів, cron без авторизації 401; review=null, verifiedBase=null.
- Cron активний на новому deployment, 17 5 * * * UTC, без нового ручного запуску Ради.
- Bypass=0; diagnose-local відсутній. /tmp/vlk402-blob-preview.env і /tmp/vlk402-cron-secret видалені; серверні ключі й штатна CLI-авторизація збережені.

Початкову відмову approval review усунено одним штатним повтором після отримання
додаткового явного погодження користувача. Обхід захисту не застосовувався.
Development OIDC не дозволяє protected production; staging перевірено через
наявну авторизовану браузерну сесію, без зміни Trusted Sources чи створення bypass.

Фінальний архів перевірено ZIP CRC, розпакуванням і побайтовим порівнянням усіх
файлів. Регресійний тест offline manifest запускається з розпакованої папки.
