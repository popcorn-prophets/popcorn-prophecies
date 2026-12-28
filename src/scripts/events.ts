/** Filters the events and shows them as a list or a calendar. */

const find = <T extends HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!;

const form = find<HTMLFormElement>("#filters");
const more = find<HTMLDetailsElement>("#more");
const list = find("#list");
const calendar = find("#calendar");
const days = find("#days");
const events = [...list.querySelectorAll<HTMLElement>(".event")];
const chips = [...form.querySelectorAll<HTMLElement>("button.chip")];
const today = list.dataset.today!;

const FILTERS = ["type", "mode", "place", "status"];
const DAY_LIMIT = 3;
let month = today.slice(0, 7);

const field = (name: string) =>
  form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement;

function renderDay(date: string, isFirst: boolean): HTMLElement {
  const day = new Date(date);
  const cell = document.createElement("li");
  if (isFirst) cell.style.setProperty("--column", String(day.getUTCDay() + 1));
  const time = document.createElement("time");
  time.dateTime = date;
  const weekday = document.createElement("span");
  weekday.textContent = day.toLocaleDateString("en-US", {
    weekday: "short",
    timeZone: "UTC",
  });
  time.append(weekday, ` ${day.getUTCDate()}`);
  if (date === today) time.setAttribute("aria-current", "date");
  cell.append(time);

  const links = events
    .filter((event) => !event.hidden && event.dataset.date === date)
    .map((event) => {
      const link = event.querySelector("h3 a")!.cloneNode(true) as HTMLElement;
      link.title = link.textContent;
      link.classList.toggle("picked", Boolean(event.dataset.picked));
      return link;
    })
    .sort(
      (a, b) =>
        Number(b.classList.contains("picked")) -
        Number(a.classList.contains("picked")),
    );
  cell.append(...links);
  cell.classList.toggle("empty-day", !links.length);

  // Swapping the last entry for a button only helps if it hides two or more.
  if (links.length > DAY_LIMIT + 1) {
    const extra = links.slice(DAY_LIMIT);
    for (const link of extra) link.hidden = true;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "link";
    button.textContent = `+${extra.length} more`;
    button.addEventListener("click", () => {
      for (const link of extra) link.hidden = false;
      extra[0]!.focus();
      button.remove();
    });
    cell.append(button);
  }
  return cell;
}

function renderCalendar() {
  const first = new Date(`${month}-01`);
  find("#month").textContent = first.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const length = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  days.replaceChildren(
    ...Array.from({ length }, (_, index) =>
      renderDay(`${month}-${String(index + 1).padStart(2, "0")}`, index === 0),
    ),
  );
  find("#no-days").hidden = days.querySelector("a") !== null;
}

function shiftMonth(by: number) {
  const [year, index] = month.split("-").map(Number);
  month = new Date(Date.UTC(year!, index! - 1 + by)).toISOString().slice(0, 7);
  renderCalendar();
}

function update() {
  const data = new FormData(form);
  const get = (name: string) => String(data.get(name) ?? "");
  const words = get("q").toLowerCase().split(/\s+/).filter(Boolean);
  for (const event of events) {
    const { dataset } = event;
    event.hidden = !(
      (!dataset.excluded || get("excluded")) &&
      FILTERS.every((name) => !get(name) || dataset[name] === get(name)) &&
      words.every((word) => dataset.text!.includes(word))
    );
  }

  const shown = events.filter((event) => !event.hidden);
  const picks = shown.filter((event) => event.dataset.picked).length;
  const active = [...FILTERS, "q", "excluded"].filter((name) => get(name));
  find("#count").textContent =
    `${shown.length} ${shown.length === 1 ? "event" : "events"}`;
  find("#clear").hidden = !active.length;
  find("#no-picks").hidden = picks > 0;
  find("#picks").hidden = !picks && active.length > 0;
  find("#rest").hidden = shown.length === picks;
  find("#yearly").hidden = active.length > 0;
  find("#no-results").hidden = shown.length > 0;
  for (const chip of chips) {
    const pressed = get(chip.dataset.name!) === chip.dataset.value;
    chip.setAttribute("aria-pressed", String(pressed));
  }

  const isCalendar = get("view") === "calendar";
  list.hidden = isCalendar;
  calendar.hidden = !isCalendar;
  if (isCalendar) renderCalendar();

  // Keeps filters when reloading or sharing the page.
  const params = new URLSearchParams();
  for (const [name, value] of data) if (value) params.set(name, String(value));
  history.replaceState(
    null,
    "",
    params.size ? `?${params}` : location.pathname,
  );
}

for (const [name, value] of new URLSearchParams(location.search)) {
  const input = form.elements.namedItem(name);
  if (input instanceof HTMLInputElement && input.type === "checkbox") {
    input.checked = value === "1";
  } else if (
    input instanceof RadioNodeList ||
    input instanceof HTMLInputElement ||
    input instanceof HTMLSelectElement
  ) {
    input.value = value;
  }
}

form.addEventListener("input", update);
form.addEventListener("submit", (event) => event.preventDefault());
for (const chip of chips) {
  chip.addEventListener("click", () => {
    const { name, value } = chip.dataset;
    const input = field(name!);
    input.value = input.value === value ? "" : value!;
    update();
  });
}
find("#clear").addEventListener("click", () => {
  for (const name of [...FILTERS, "q"]) field(name).value = "";
  (field("excluded") as HTMLInputElement).checked = false;
  update();
  field("q").focus();
});
find("#previous").addEventListener("click", () => shiftMonth(-1));
find("#next").addEventListener("click", () => shiftMonth(1));

document.addEventListener("click", (event) => {
  if (!more.contains(event.target as Node)) more.open = false;
});
more.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !more.open) return;
  more.open = false;
  more.querySelector("summary")!.focus();
});

update();
