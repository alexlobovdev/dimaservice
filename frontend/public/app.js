import { staff, paint, route } from "./components/core.js";
import { bindBooking } from "./components/booking.js";
import { mountCatalog } from "./components/catalog.js";
import { build } from "./components/build.js";

const version = document.createElement("small");
const builtAt = build.builtAt && new Date(build.builtAt).toLocaleString("ru-RU", { timeZone: "Asia/Yekaterinburg", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
version.className = "app-version";
version.textContent = build.revision ? "Версия " + build.revision.slice(0, 7) : builtAt ? "Сборка " + builtAt : "Локальная сборка";
version.title = [build.revision && "Коммит: " + build.revision, builtAt && "Собрано: " + builtAt + " · время Тюмени"].filter(Boolean).join("\n");
version.dataset.revision = build.revision || "";
version.setAttribute("aria-label", "Версия сайта: " + version.textContent);
document.body.append(version);
paint();
if (staff) {
  const { login, update } = await import("./components/staff.js");
  document.addEventListener("booking-saved", () => update("manage", {}));
  login();
} else if (route === "/client") {
  const { client } = await import("./components/client.js");
  document.addEventListener("booking-saved", client);
  client();
} else mountCatalog();
bindBooking();
