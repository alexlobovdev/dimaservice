import {
  $,
  main,
  esc,
  api,
  icon,
  paint,
  field,
  key,
  setSession,
} from "./core.js";
import "./service-history.js";
function passwordToggle() {
  const eye = $("#eye"),
    input = $('input[name="password"]');
  eye.onclick = () => {
    input.type = input.type === "password" ? "text" : "password";
    eye.setAttribute(
      "aria-label",
      input.type === "password" ? "Показать пароль" : "Скрыть пароль",
    );
    eye.innerHTML = icon(input.type === "password" ? "eye" : "eye-off");
    paint();
  };
}
export async function client() {
  if (!key) return auth();
  try {
    const profile = await api("client/history", {});
    main.innerHTML = `<div class="heading"><h2>Мои записи</h2><button class="secondary" id="exit">Выйти</button></div>
      ${
        profile.email
          ? `<p>${esc(profile.email)}</p>`
          : `<article class="guest"><div><b>Гостевой кабинет</b><p>Создайте аккаунт, чтобы входить по почте. Все визиты сохранятся.</p>
      <details><summary>Код для повторного входа</summary><code>${esc(key)}</code></details></div><button id="upgrade">Создать аккаунт</button></article>`
      }
      <service-history></service-history>
      <button id="again">Записаться на сервис ${icon("arrow-right")}</button>`;
    $("service-history").visits = profile.visits;
    $("#exit").onclick = async () => {
      try {
        await api("client/logout", {});
      } catch (err) {
        if (err.status !== 401)
          return alert("Не удалось завершить сеанс. Попробуйте ещё раз.");
      }
      setSession();
      auth();
    };
    if ($("#upgrade")) $("#upgrade").onclick = () => auth("register", true);
    $("#again").onclick = () => $("#start").click();
    paint();
  } catch (err) {
    if (err.status === 401) {
      setSession();
      auth();
      $("output").textContent = "Войдите снова, чтобы посмотреть записи.";
    } else {
      main.innerHTML =
        '<article>Не удалось загрузить записи. <button id="retry">Повторить</button></article>';
      $("#retry").onclick = client;
    }
  }
}
function auth(mode = "login", upgrade = false) {
  const register = mode === "register",
    code = mode === "code";
  const email = $('main [name="email"]')?.value || "";
  main.innerHTML = `<form class="panel auth">
    <h2>${register ? "Создать аккаунт" : code ? "Вход по коду" : "Личный кабинет"}</h2>
    <p class="muted">${upgrade ? "Привяжем ваши записи к почте. Гостевой код перестанет действовать." : code ? "Вставьте код, который получили после записи без регистрации." : "Здесь можно следить за статусом ремонта и смотреть историю визитов."}</p>
    ${code || upgrade ? "" : `<div class="tabs"><button type="button" data-mode="login" class="${register ? "off" : ""}">Вход</button><button type="button" data-mode="register" class="${register ? "" : "off"}">Регистрация</button></div>`}
    ${
      code
        ? field("Код из заявки", "code", "", 'required autocomplete="off"')
        : field(
            "Электронная почта",
            "email",
            email,
            'type="email" required autocomplete="username" placeholder="mail@example.ru"',
          ) +
          `<div class="password">${field("Пароль", "password", "", `type="password" minlength="8" required autocomplete="${register ? "new" : "current"}-password" placeholder="${register ? "Не меньше 8 символов" : "Введите пароль"}"`)}
    <button type="button" id="eye" aria-label="Показать пароль">${icon("eye")}</button></div>`
    }
    <output role="alert"></output>
    <button type="submit">${register ? "Создать аккаунт" : "Войти"}</button>
    <button type="button" class="text-link" data-mode="${code || upgrade ? "login" : "code"}">${upgrade ? "Вернуться к записям" : code ? "Войти по почте" : "Войти по коду заявки"}</button>
    ${upgrade ? "" : '<a class="staff-link" href="/master">Вход для мастера ↗</a>'}</form>`;
  paint();
  if (!code) {
    $('main [name="password"]').maxLength = 72;
    $('main [name="email"]').maxLength = 160;
    passwordToggle();
  }
  document
    .querySelectorAll("[data-mode]")
    .forEach(
      (b) => (b.onclick = () => (upgrade ? client() : auth(b.dataset.mode))),
    );
  $("form").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget,
      values = Object.fromEntries(new FormData(form));
    form.querySelectorAll("button").forEach((b) => (b.disabled = true));
    form.querySelector("output").textContent = "";
    try {
      if (code) {
        const token = values.code.trim();
        if (!/^[A-Za-z0-9]{40}$/.test(token))
          throw Error("Проверьте код из заявки.");
        await api("client/history", {}, token);
        setSession(token);
      } else {
        setSession((await api("client/" + mode, values)).token);
      }
      await client();
    } catch (err) {
      form.querySelector("output").textContent =
        err.status === 409
          ? "Эта почта уже зарегистрирована. Войдите по паролю."
          : err.status === 401
            ? code
              ? "Проверьте код из заявки."
              : upgrade
                ? "Срок действия кода истёк."
                : "Проверьте почту и пароль."
            : err.status === 422
              ? "Проверьте почту и длину пароля."
              : err.message;
      form.querySelectorAll("button").forEach((b) => (b.disabled = false));
    }
  };
}
