// Uplands Medical Clinic concept. Nothing on this page sends, dials or stores anything.
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SUNDAY_HOURS = { open: 9 * 60, close: 19 * 60 };
const WEEK_HOURS = { open: 8 * 60, close: 19 * 60 };
const SCALE = { start: 6 * 60, end: 22 * 60 }; // the planner's 06:00 to 22:00 path
const LAST_SLOT_BEFORE_CLOSE = 30;
const TOAST_MS = 3500;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
// The smallest possible WebP picture, used only to ask the browser whether it can open one.
const TINY_WEBP = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';
// Zimbabwe's public holidays to the end of 2027, with the Monday off when one falls on a Sunday.
// The clinic has not confirmed its hours for them, so the board must not say it is open.
const HOLIDAYS = [
  '2026-12-25', '2026-12-26', '2027-01-01', '2027-02-21', '2027-02-22',
  '2027-03-26', '2027-03-27', '2027-03-28', '2027-03-29', '2027-04-18', '2027-04-19',
  '2027-05-01', '2027-05-25', '2027-08-09', '2027-08-10', '2027-09-15',
  '2027-12-22', '2027-12-25', '2027-12-26', '2027-12-27',
];

const $ = (id) => document.getElementById(id);
const hoursFor = (day) => (day === 0 ? SUNDAY_HOURS : WEEK_HOURS);
const clock = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

function duration(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const hours = h ? `${h} hour${h > 1 ? 's' : ''}` : '';
  const minutes = m ? `${m} minute${m > 1 ? 's' : ''}` : '';
  return [hours, minutes].filter(Boolean).join(' ');
}

function harareTime(moment = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Harare', weekday: 'long', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(moment);
  const get = (type) => parts.find((p) => p.type === type).value;
  return { day: DAY_NAMES.indexOf(get('weekday')), date: `${get('year')}-${get('month')}-${get('day')}`, min: Number(get('hour')) * 60 + Number(get('minute')) };
}

const isHoliday = (daysAhead) => HOLIDAYS.includes(harareTime(new Date(Date.now() + daysAhead * ONE_DAY_MS)).date);
const daysUntil = (day) => (day - harareTime().day + 7) % 7; // 0 when it is today

function showStatus() {
  const { day, min } = harareTime();
  const today = hoursFor(day);
  const isOpen = !isHoliday(0) && min >= today.open && min < today.close;
  const status = $('open-status');
  status.classList.toggle('is-closed', !isOpen);
  if (isHoliday(0)) status.textContent = 'Public holiday today, please call first';
  else if (isOpen) status.textContent = `Open now, closes at ${clock(today.close)}`;
  else if (min < today.open) status.textContent = `Closed now, opens today at ${clock(today.open)}`;
  else if (isHoliday(1)) status.textContent = 'Closed now. Public holiday tomorrow, please call first';
  else status.textContent = `Closed now, opens tomorrow at ${clock(hoursFor((day + 1) % 7).open)}`;

  const isDay = min >= 6 * 60 && min < 17 * 60 + 30;
  const isDusk = (min >= 17 * 60 + 30 && min < 18 * 60 + 45) || (min >= 5 * 60 + 15 && min < 6 * 60);
  document.body.dataset.sky = isDay ? 'day' : isDusk ? 'dusk' : 'night';
}

function verdictFor(day, arrive) {
  if (isHoliday(daysUntil(day))) return ['Please call first.', `This ${DAY_NAMES[day]} is a public holiday, so the hours may be different.`];
  const { open, close } = hoursFor(day);
  if (arrive < open) {
    return [`You would be ${duration(open - arrive)} early.`, `You arrive at ${clock(arrive)}. On ${DAY_NAMES[day]} the clinic opens at ${clock(open)}.`];
  }
  if (arrive < close) {
    return [`Yes, with ${duration(close - arrive)} to spare.`, `You arrive at ${clock(arrive)} and the clinic closes at ${clock(close)}.`];
  }
  const next = (day + 1) % 7;
  return ['Not that day.', `You would arrive at ${clock(arrive)}, after closing. ${DAY_NAMES[next]} opens at ${clock(hoursFor(next).open)}.`];
}

function updatePlanner() {
  const day = Number(document.querySelector('input[name="plan-day"]:checked').value);
  const leave = Number($('leave').value);
  const travel = Number($('travel').value);
  const arrive = leave + travel;
  const travelText = travel ? duration(travel) : 'no time';
  $('leave-out').textContent = clock(leave);
  $('travel-out').textContent = travelText;
  $('leave').setAttribute('aria-valuetext', clock(leave));
  $('travel').setAttribute('aria-valuetext', travelText);
  [$('verdict').textContent, $('verdict-detail').textContent] = verdictFor(day, arrive);

  const percent = (min) => ((min - SCALE.start) / (SCALE.end - SCALE.start)) * 100;
  const { open, close } = hoursFor(day);
  Object.assign($('path-open').style, { left: `${percent(open)}%`, width: `${percent(close) - percent(open)}%` });
  Object.assign($('path-trip').style, { left: `${percent(leave)}%`, width: `${percent(arrive) - percent(leave)}%` });
  $('path-you').style.left = `${percent(arrive)}%`;
}

function buildDayPicker(today) {
  [1, 2, 3, 4, 5, 6, 0].forEach((day) => {
    const label = document.createElement('label');
    const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'plan-day', value: day, checked: day === today });
    input.setAttribute('aria-label', DAY_NAMES[day]);
    const box = document.createElement('span');
    box.textContent = DAY_NAMES[day].slice(0, 3);
    label.append(input, box);
    $('days').append(label);
  });
}

function buildVisitDays(today) {
  for (let i = 1; i <= 7; i += 1) {
    const day = (today + i) % 7;
    $('day').add(new Option(i === 1 ? 'Tomorrow' : DAY_NAMES[day], day));
  }
}

function fillTimes() {
  const { open, close } = hoursFor(Number($('day').value));
  const previous = $('time').value;
  $('time').textContent = '';
  for (let t = open; t <= close - LAST_SLOT_BEFORE_CLOSE; t += 30) $('time').add(new Option(clock(t), clock(t)));
  const stillOffered = [...$('time').options].some((o) => o.value === previous);
  $('time').value = stillOffered ? previous : '10:00';
}

function updateMessage() {
  const who = document.querySelector('input[name="who"]:checked').value;
  const reason = {
    me: 'I would like to visit the clinic',
    child: 'I would like to bring my child to the clinic',
    parent: 'I would like to bring my parent to the clinic',
    family: 'I would like to bring my family to the clinic',
  }[who];
  const name = $('name').value.trim();
  const intro = name ? ` My name is ${name}.` : '';
  // Visits start tomorrow, so today's weekday means a week from now.
  $('holiday-note').textContent = isHoliday(daysUntil(Number($('day').value)) || 7) ? `${DAY_NAMES[$('day').value]} is a public holiday, so the hours may be different.` : '';
  $('message').textContent = `Makadii.${intro} ${reason} on ${DAY_NAMES[$('day').value]} at ${$('time').value}. Does that time suit you? Tatenda.`;
}

// iPhones that stopped at iOS 12 or 13 cannot open WebP, so every photo has a JPG twin for them.
function setUpPhotos() {
  const test = new Image();
  test.onerror = () => document.querySelectorAll('img[src$=".webp"]').forEach((photo) => {
    photo.src = photo.src.replace('.webp', '.jpg');
  });
  test.src = TINY_WEBP;
}

function setUpDemoButtons() {
  const messages = {
    call: 'Demo only. No call was made. On the finished site, this rings the clinic.',
    whatsapp: 'Demo only. Nothing was sent. On the finished site, this opens WhatsApp.',
    booking: 'Demo only. Nothing was sent. On the finished site, the clinic gets this request.',
  };
  let timer;
  document.querySelectorAll('[data-demo]').forEach((button) => {
    button.addEventListener('click', () => {
      $('toast').textContent = messages[button.dataset.demo];
      $('toast').classList.add('is-on');
      clearTimeout(timer);
      timer = setTimeout(() => $('toast').classList.remove('is-on'), TOAST_MS);
    });
  });
}

function setUpPlanner(today) {
  buildDayPicker(today);
  updatePlanner();
  $('planner').addEventListener('input', updatePlanner);
}

function setUpVisit(today) {
  buildVisitDays(today);
  fillTimes();
  updateMessage();
  $('day').addEventListener('change', fillTimes);
  $('visit').addEventListener('input', updateMessage);
  $('visit').addEventListener('change', updateMessage);
}

// One script serves all three pages: the planner is on the home page, the message builder on the visit page.
const today = harareTime().day;
showStatus();
setInterval(showStatus, 30000);
setUpPhotos();
setUpDemoButtons();
if ($('planner')) setUpPlanner(today);
if ($('visit')) setUpVisit(today);
document.querySelectorAll('form').forEach((form) => form.addEventListener('submit', (e) => e.preventDefault()));
