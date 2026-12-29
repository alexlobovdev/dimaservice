import { staff, paint, route } from "./components/core.js";
import { bindBooking } from "./components/booking.js";
import { mountCatalog } from "./components/catalog.js";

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
