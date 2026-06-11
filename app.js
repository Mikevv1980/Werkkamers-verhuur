const form = document.querySelector("#bookingForm");
const estimateValue = document.querySelector("#estimateValue");
const statusText = document.querySelector("#formStatus");
const calendarTitle = document.querySelector("#calendarTitle");
const calendarGrid = document.querySelector("#calendarGrid");
const prevMonthButton = document.querySelector("#prevMonth");
const nextMonthButton = document.querySelector("#nextMonth");
const dateInput = form.elements.date;
const startInput = form.elements.start;
const endInput = form.elements.end;
const peopleSelect = form.elements.people;
const roomNote = document.querySelector("#roomNote");
const presetButtons = document.querySelectorAll(".time-presets button");

const rooms = {
  room1: {
    name: "Kamer 1",
    hourlyRate: 20,
    dayRate: 120,
    maxPeople: 4,
    note: "Kamer 1 is geschikt voor maximaal vier personen. De kamers zijn in principe zeven dagen per week beschikbaar.",
  },
  room2: {
    name: "Kamer 2",
    hourlyRate: 15,
    dayRate: 75,
    maxPeople: 2,
    note: "Kamer 2 is geschikt voor maximaal twee personen, ideaal voor 1-op-1 gesprekken. De pantry voor koffie en thee zit tegenover de kamer.",
  },
};

const today = new Date();
today.setHours(0, 0, 0, 0);

let visibleMonth = new Date(today.getFullYear(), today.getMonth(), 1);
let selectedDate = "";

const room2Fallback = `data:image/svg+xml,${encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900">
    <rect width="1200" height="900" fill="#eee7da"/>
    <rect x="90" y="90" width="1020" height="720" rx="18" fill="#fbfaf5" stroke="#d9c8ad" stroke-width="3"/>
    <text x="600" y="430" text-anchor="middle" font-family="Arial, sans-serif" font-size="52" font-weight="700" fill="#27312b">Kamer 2</text>
    <text x="600" y="500" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" fill="#6a7168">Foto beschikbaar als HEIC-bestand</text>
  </svg>
`)}`;

document.querySelectorAll('img[src*="assets/room2"]').forEach((image) => {
  const showFallback = () => {
    image.src = room2Fallback;
  };
  image.addEventListener("error", showFallback);
  if (image.complete && image.naturalWidth === 0) showFallback();
});

const formatDate = (value) => {
  if (!value) return "";
  return new Intl.DateTimeFormat("nl-NL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
};

const calculateHours = (start, end) => {
  if (!start || !end) return null;
  const [startHour, startMinute] = start.split(":").map(Number);
  const [endHour, endMinute] = end.split(":").map(Number);
  const startTotal = startHour * 60 + startMinute;
  const endTotal = endHour * 60 + endMinute;
  if (endTotal <= startTotal) return null;
  return (endTotal - startTotal) / 60;
};

const getSelectedRoom = () => rooms[form.elements.room.value] || rooms.room1;

const calculatePrice = (hours, room) => {
  if (!hours) return null;
  const hourly = Math.ceil(hours * room.hourlyRate);
  return hours >= 6 ? room.dayRate : Math.min(hourly, room.dayRate);
};

const toDateValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

dateInput.min = toDateValue(today);

const sameDay = (date, value) => value && toDateValue(date) === value;

const getCalendarStart = (monthDate) => {
  const first = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
  const mondayOffset = (first.getDay() + 6) % 7;
  return new Date(first.getFullYear(), first.getMonth(), first.getDate() - mondayOffset);
};

const renderCalendar = () => {
  calendarTitle.textContent = new Intl.DateTimeFormat("nl-NL", {
    month: "long",
    year: "numeric",
  }).format(visibleMonth);
  prevMonthButton.disabled = visibleMonth <= new Date(today.getFullYear(), today.getMonth(), 1);

  calendarGrid.innerHTML = "";
  const start = getCalendarStart(visibleMonth);

  for (let index = 0; index < 42; index += 1) {
    const date = new Date(start);
    date.setDate(start.getDate() + index);

    const button = document.createElement("button");
    button.type = "button";
    button.className = "calendar-day";
    button.textContent = date.getDate();
    button.dataset.date = toDateValue(date);
    button.setAttribute("aria-label", formatDate(button.dataset.date));

    if (date.getMonth() !== visibleMonth.getMonth()) button.classList.add("is-outside");
    if (sameDay(date, toDateValue(today))) button.classList.add("is-today");
    if (sameDay(date, selectedDate)) button.classList.add("is-selected");
    if (date < today) button.disabled = true;

    calendarGrid.append(button);
  }
};

const selectDate = (value) => {
  selectedDate = value;
  dateInput.value = value;
  visibleMonth = new Date(`${value}T12:00:00`);
  visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
  renderCalendar();
  updateEstimate();
};

const updatePresetState = () => {
  presetButtons.forEach((button) => {
    const matches = button.dataset.start === startInput.value && button.dataset.end === endInput.value;
    button.classList.toggle("is-selected", matches);
  });
};

const updateEstimate = () => {
  const data = new FormData(form);
  const hours = calculateHours(data.get("start"), data.get("end"));
  const room = getSelectedRoom();

  if (!hours) {
    estimateValue.textContent = "Vul datum en tijden in";
    updatePresetState();
    return;
  }

  const total = calculatePrice(hours, room);
  const label = total === room.dayRate ? "dagtarief" : `${hours.toLocaleString("nl-NL")} uur`;
  estimateValue.textContent = `${total} euro (${label})`;
  updatePresetState();
};

const updateRoomDetails = () => {
  const room = getSelectedRoom();
  roomNote.textContent = room.note;

  [...peopleSelect.options].forEach((option) => {
    option.disabled = Number(option.value) > room.maxPeople;
  });

  if (Number(peopleSelect.value) > room.maxPeople) {
    peopleSelect.value = String(room.maxPeople);
  }

  updateEstimate();
};

const buildMailBody = (data) => {
  const room = getSelectedRoom();
  const hours = calculateHours(data.get("start"), data.get("end"));
  const total = hours ? calculatePrice(hours, room) : "nog te bepalen";

  return [
    "Beste Mike,",
    "",
    `Ik wil graag beschikbaarheid aanvragen voor ${room.name} in Bakkum.`,
    "",
    `Kamer: ${room.name}`,
    `Naam: ${data.get("name")}`,
    `E-mail: ${data.get("email")}`,
    `Telefoon: ${data.get("phone") || "-"}`,
    `Datum: ${formatDate(data.get("date"))}`,
    `Tijd: ${data.get("start")} - ${data.get("end")}`,
    `Aantal personen: ${data.get("people")}`,
    `Doel: ${data.get("purpose")}`,
    `Indicatie kosten: ${total} euro`,
    "",
    "Extra wensen:",
    data.get("message") || "-",
    "",
    "Kun je laten weten of de kamer beschikbaar is?",
    "",
    "Met vriendelijke groet,",
    data.get("name"),
  ].join("\n");
};

form.addEventListener("input", updateEstimate);
form.addEventListener("change", updateEstimate);
Array.from(form.elements.room).forEach((input) => {
  input.addEventListener("change", updateRoomDetails);
});

calendarGrid.addEventListener("click", (event) => {
  const button = event.target.closest(".calendar-day");
  if (!button || button.disabled) return;
  selectDate(button.dataset.date);
});

prevMonthButton.addEventListener("click", () => {
  visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1);
  renderCalendar();
});

nextMonthButton.addEventListener("click", () => {
  visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1);
  renderCalendar();
});

dateInput.addEventListener("change", () => {
  if (!dateInput.value) return;
  if (new Date(`${dateInput.value}T00:00:00`) < today) {
    dateInput.value = toDateValue(today);
  }
  selectDate(dateInput.value);
});

presetButtons.forEach((button) => {
  button.addEventListener("click", () => {
    startInput.value = button.dataset.start;
    endInput.value = button.dataset.end;
    updateEstimate();
  });
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const subject = `Aanvraag ${getSelectedRoom().name} Bakkum - ${formatDate(data.get("date"))}`;
  const body = buildMailBody(data);
  const mailto = `mailto:info@mikevanvliet.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  statusText.textContent = "Je mailprogramma wordt geopend met de aanvraag.";
  window.location.href = mailto;
});

renderCalendar();
updateRoomDetails();
updateEstimate();
