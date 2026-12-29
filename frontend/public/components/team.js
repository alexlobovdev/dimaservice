import { api, esc, field } from "./core.js";

export async function team(root, action = "list", values = {}) {
  root.innerHTML = '<p role="status">Загружаем список…</p>';
  try {
    const result = await api("team/" + action, values);
    root.innerHTML = `<form class="panel-box"><h3>Новый мастер</h3>
      <p class="muted">Укажите ФИО и почту сотрудника. Передайте ссылку лично. Она действует 24 часа и открывается для установки пароля один раз.</p>
      <div class="fields">${field("ФИО", "name", "", "required")}${field("Почта для входа", "email", "", 'required type="email"')}</div>
      <button>Создать приглашение</button></form>
      ${result.invite ? `<article class="guest"><label>Ссылка для установки пароля<input readonly value="${location.origin}/master#invite=${esc(result.invite)}"></label><button id="copy">Копировать</button></article>` : ""}
      ${result.team
        .map(
          (
            m,
          ) => `<article><div><b>${esc(m.name)} · ${esc(m.state)}</b><p>${esc(m.email)}</p></div><div class="actions"><button class="secondary" data-reset="${m.id}">Новая ссылка</button>
      ${m.state !== "Нет доступа" ? `<button class="secondary" data-disable="${m.id}">Отключить</button>` : ""}</div></article>`,
        )
        .join("")}`;
    root.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      team(root, "invite", Object.fromEntries(new FormData(e.target)));
    };
    root.onclick = async (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.id === "copy") {
        const link = root.querySelector("input[readonly]");
        try {
          await navigator.clipboard.writeText(link.value);
          b.textContent = "Скопировано";
        } catch {
          link.select();
          b.textContent = "Скопируйте ссылку";
        }
      } else if (b.dataset.reset || b.dataset.disable) {
        if (
          !confirm(
            "Текущий сеанс, пароль и прежняя ссылка этого мастера перестанут действовать. Продолжить?",
          )
        )
          return;
        team(root, b.dataset.reset ? "reset" : "disable", {
          id: Number(b.dataset.reset || b.dataset.disable),
        });
      }
    };
  } catch (err) {
    root.innerHTML =
      '<article><span></span><button type="button">К списку</button></article>';
    root.querySelector("span").textContent =
      err.status === 409
        ? "Мастер с этой почтой уже есть. Создайте новую ссылку из списка."
        : err.message;
    root.querySelector("button").onclick = () => team(root);
  }
}
