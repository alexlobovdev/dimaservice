// The public catalog remains readable while ACME validation is pending.
if (location.protocol === "http:" && location.hostname === "dimaservice.ru") {
  const warn = () => {
    const notice = document.createElement("p");
    notice.textContent =
      "Для входа и записи требуется защищённое соединение. ";
    const link = document.createElement("a");
    link.href = "https://dimaservice.ru" + location.pathname;
    link.textContent = "Перейти на HTTPS →";
    notice.append(link);
    return notice;
  };
  if (["/master", "/client", "/admin"].includes(location.pathname)) {
    document.addEventListener("DOMContentLoaded", () =>
      document.querySelector("main").replaceChildren(warn()),
    );
  }
  document.addEventListener("click", (event) => {
    if (!event.target.closest("[data-book], #start, a[href='/#diagnosis']")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const dialog = document.querySelector("dialog");
    const close = document.createElement("button");
    close.textContent = "Закрыть";
    close.onclick = () => dialog.close();
    dialog.replaceChildren(warn(), close);
    if (!dialog.open) dialog.showModal();
  }, true);
  if (location.hash === "#diagnosis") history.replaceState(null, "", "/");
}
