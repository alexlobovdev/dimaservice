const tyumenDate = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Yekaterinburg" });
const money = (cents) =>
  (cents / 100).toLocaleString("ru-RU", { minimumFractionDigits: 2 }) + " ₽";
const lineTotal = (line) =>
  Math.round(
    (Math.round(Number(line.price) * 100) *
      Math.round(Number(line.qty) * 1000)) /
      1000,
  );
const totalCost = (lines) =>
  money(billable(lines).reduce((sum, line) => sum + lineTotal(line), 0));
const carKey = (v) => v.vehicle?.plate || v.vehicle?.vin || v.identifier || "";
const serialize = (form) => Object.fromEntries(new FormData(form));

function billable(lines) {
  return lines.filter(
    (l) => !l.state || ["Основная", "Согласована"].includes(l.state),
  );
}
export { tyumenDate, lineTotal, totalCost, money, carKey, serialize, billable };
