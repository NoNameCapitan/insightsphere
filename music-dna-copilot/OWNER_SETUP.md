# Кнопки «Войти через …» — настройка для автора программы

После этой настройки твои друзья ничего не регистрируют: нажимают **«Войти через Spotify»** или
**«Войти через YouTube Music»**, разрешают доступ на странице сервиса — и музыка подтягивается сама.
Для Last.fm им достаточно ввести свой ник.

Делается **один раз** и только тобой (~15 минут). Все ключи ниже — это публичные идентификаторы
приложения, а не пароли: доступ к чужим данным они не дают, человек всё равно сам нажимает «Разрешить».

---

## 1. Spotify (≈5 минут)

1. Открой https://developer.spotify.com/dashboard и нажми **Create app**.
2. Название — любое (например, «Music DNA»). В **Redirect URIs** добавь ровно:
   `http://127.0.0.1:8765/spotify/callback`
3. В разделе **Which API/SDKs** отметь **Web API** и сохрани.
4. Скопируй **Client ID** (Client Secret не нужен).
5. **Settings → User Management**: добавь каждого друга (имя + почта его аккаунта Spotify).

> Ограничение Spotify: пока приложение в режиме разработки, войти могут **до 25 человек**, и только
> те, кого ты добавил в User Management. Если у друга вход «не пускает» — значит, ты его ещё не добавил.

## 2. YouTube Music / Google (≈7 минут)

1. Открой https://console.cloud.google.com → создай проект (например, «Music DNA»).
2. **APIs & Services → Library** → найди **YouTube Data API v3** → **Enable**.
3. **Google Auth Platform / OAuth consent screen**: тип **External**, заполни название и почту.
   В **Audience → Test users** добавь почты друзей (до 100).
4. **Clients / Credentials → Create credentials → OAuth client ID → Desktop app**.
5. Скопируй **Client ID** и **Client secret** (для приложений на компьютере Google не считает его секретом).

> Google покажет друзьям экран «Приложение не проверено» — нужно нажать «Дополнительно» →
> «Перейти на страницу…». Чтобы убрать экран и лимит 100 человек, Google требует проверку приложения.

## 3. Last.fm (≈1 минута, без ограничений по числу людей)

1. Открой https://www.last.fm/api/account/create и заполни форму (Callback URL можно оставить пустым).
2. Скопируй **API key**.

После этого друзьям с Last.fm достаточно ввести ник. Кстати, Spotify, YouTube Music, Apple Music
и Deezer умеют отправлять прослушивания в Last.fm («скробблинг») — это самый простой путь для всех.

---

## Куда вставить ключи

### Вариант А — программа для Windows/macOS/Linux (релиз на GitHub)

В репозитории: **Settings → Secrets and variables → Actions → New repository secret**:

| Секрет | Значение |
|---|---|
| `MDNA_SPOTIFY_CLIENT_ID` | Client ID из Spotify |
| `MDNA_GOOGLE_CLIENT_ID` | Client ID из Google |
| `MDNA_GOOGLE_CLIENT_SECRET` | Client secret из Google |
| `MDNA_LASTFM_API_KEY` | API key из Last.fm |

Необязательно: `MDNA_DEEZER_APP_ID` + `MDNA_DEEZER_SECRET`, `MDNA_APPLE_DEVELOPER_TOKEN`
(готовый токен MusicKit, сам ключ `.p8` никогда не вкладывается).

Следующая сборка программы встроит ключи, и кнопки «Войти через …» появятся у всех.

### Вариант Б — архив с Python

Скопируй `builtin_apps.example.json` в `builtin_apps.json` рядом с `run_app.py` и впиши значения.
Файл не попадает в git, но **попадает в архив** `make_release_zip.py`, который ты отдаёшь друзьям.

---

Свои ключи у пользователя (если он настроил собственное приложение на карточке сервиса или в `.env`)
всегда важнее встроенных.
