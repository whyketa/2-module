const coarse = document.querySelector('#coarse');
const fine = document.querySelector('#fine');
const coarseValue = document.querySelector('#coarse-value');
const fineValue = document.querySelector('#fine-value');
const display = document.querySelector('#tuner-display');
const status = document.querySelector('#tuner-status');
const canvas = document.querySelector('#waveform');
const context = canvas.getContext('2d');
const advance = document.querySelector('#advance-demo');
const result = document.querySelector('#demo-result');
const hint = document.querySelector('#tuner-hint');
const contact = document.querySelector('#demo-contact');
const addContact = document.querySelector('#add-contact');
const contactForm = document.querySelector('#contact-form');
const contactName = document.querySelector('#contact-name');
const contactStatus = document.querySelector('#contact-status');
const question = document.querySelector('#demo-question');
const controls = document.querySelector('#tuner-controls');
const mirrorOptions = document.querySelector('#mirror-options');
const contacts = {
  family: {
    question: '«Бабушка, а кто снимал эту фотографию?»',
    reflection: 'В отражении вы видите, как в последний раз откладываете её звонок.',
    frequency: [65, 35],
    needsReflection: false,
    reply: '«Я снимала».'
  },
  poet: {
    question: '«Вы хотели, чтобы ваши стихи помнили именно так?»',
    reflection: 'В отражении вы видите, как когда-то приписали поэту слова, которых он не говорил.',
    frequency: [82, 27],
    needsReflection: true,
    reply: null
  }
};
const historicalGroups = {
  'Литература': [
    'Данте Алигьери', 'Уильям Шекспир', 'Александр Пушкин', 'Николай Гоголь',
    'Фёдор Достоевский', 'Лев Толстой', 'Антон Чехов', 'Анна Ахматова',
    'Марина Цветаева', 'Вирджиния Вулф', 'Франц Кафка'
  ],
  'Наука и изобретения': [
    'Галилео Галилей', 'Исаак Ньютон', 'Михаил Ломоносов', 'Чарльз Дарвин',
    'Дмитрий Менделеев', 'Софья Ковалевская', 'Мария Склодовская-Кюри',
    'Никола Тесла', 'Альберт Эйнштейн', 'Алан Тьюринг'
  ],
  'Искусство и музыка': [
    'Леонардо да Винчи', 'Микеланджело Буонарроти', 'Иоганн Себастьян Бах',
    'Вольфганг Амадей Моцарт', 'Людвиг ван Бетховен', 'Пётр Чайковский',
    'Клод Дебюсси', 'Винсент ван Гог', 'Клод Моне', 'Фрида Кало'
  ],
  'История и философия': [
    'Сократ', 'Гипатия Александрийская', 'Александр Македонский', 'Клеопатра VII',
    'Марк Аврелий', 'Жанна д’Арк', 'Екатерина II', 'Юрий Гагарин'
  ]
};
const personalContacts = new Map();
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let phase = 'mirror';
let reflected = false;
let ending = null;
let personalGroup;
let waveCoherence = null;
let waveWidth = 0;
let waveHeight = 0;
let waveVisible = false;
let frame = 0;
const voice = createVoiceQuestion(renderEpisode);

function addContactGroup(label) {
  const group = document.createElement('optgroup');
  group.label = label;
  contact.append(group);
  return group;
}

function populateHistoricalContacts() {
  let index = 0;
  for (const [label, names] of Object.entries(historicalGroups)) {
    const group = addContactGroup(label);
    for (const name of names) {
      const key = index === 0 ? 'poet' : `historical-${index}`;
      if (key !== 'poet') {
        contacts[key] = {
          question: '«Что вы хотели бы, чтобы о вас помнили?»',
          reflection: 'В зеркале — момент, когда вы решили, что знаете человека по одной истории.',
          frequency: [44 + (index * 7) % 46, 22 + (index * 11) % 53],
          needsReflection: false,
          reply: null
        };
      }
      group.append(new Option(name, key));
      index += 1;
    }
  }
}

function setContactFormOpen(open) {
  contactForm.hidden = !open;
  addContact.setAttribute('aria-expanded', String(open));
}

function resizeWaveform() {
  if (!context) return;

  const { width, height } = canvas.getBoundingClientRect();
  waveWidth = width;
  waveHeight = height;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.setTransform(scale, 0, 0, scale, 0, 0);
  const spectrum = context.createLinearGradient(0, 0, width, 0);
  spectrum.addColorStop(0, '#b8bcff');
  spectrum.addColorStop(0.55, '#ffc1ec');
  spectrum.addColorStop(1, '#ffe1bc');
  context.strokeStyle = spectrum;
  context.lineWidth = 1.4;
  drawWave();
}

function drawWave(timestamp = performance.now()) {
  if (!context || !waveWidth || !waveHeight) return;

  const width = waveWidth;
  const height = waveHeight;
  const samples = reducedMotion.matches ? null : voice.getSamples();
  const elapsed = reducedMotion.matches ? 0 : timestamp / 1000;
  context.clearRect(0, 0, width, height);
  context.setLineDash(ending === 'gate' ? [6, 8] : []);
  context.beginPath();

  if (waveCoherence === null && !samples) {
    context.moveTo(0, height / 2);
    context.lineTo(width, height / 2);
    context.stroke();
    return;
  }

  const points = samples ? samples.length - 1 : 190;
  for (let point = 0; point <= points; point += 1) {
    const time = point / points;
    let sample;
    if (samples) {
      sample = Math.max(-1, Math.min(1, (samples[point] - 128) / 48));
    } else {
      const envelope = Math.sin(Math.PI * time) * (0.7 + 0.3 * Math.cos(time * 31));
      const signal = Math.sin(time * 135 - elapsed * 8) * envelope;
      const noise = Math.sin(point * 47.31 + coarse.valueAsNumber - elapsed * 5)
        * Math.sin(point * 17.12 + fine.valueAsNumber + elapsed * 2);
      sample = signal * waveCoherence + noise * (1 - waveCoherence);
    }
    const x = time * width;
    const y = height / 2 + sample * height * 0.4;

    if (point === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }

  context.stroke();
}

function updateWaveAnimation() {
  const animate = waveVisible && !document.hidden && !reducedMotion.matches
    && (phase === 'tuning' || phase === 'echo');
  if (animate && !frame) {
    frame = requestAnimationFrame(timestamp => {
      frame = 0;
      drawWave(timestamp);
      updateWaveAnimation();
    });
  } else if (!animate && frame) {
    cancelAnimationFrame(frame);
    frame = 0;
  }
}

function renderEpisode() {
  const scene = contacts[contact.value];
  const atMirror = phase === 'mirror' || phase === 'reflection';
  const tuning = phase === 'tuning';
  const complete = phase === 'complete';
  const coarseDistance = Math.abs(coarse.valueAsNumber - scene.frequency[0]);
  const fineDistance = Math.abs(fine.valueAsNumber - scene.frequency[1]);
  const hasFrequency = coarseDistance <= 5;
  const tuned = hasFrequency && fineDistance <= 4;

  const states = {
    mirror: { label: 'Перед вами последнее зеркало', hint: 'Можно задержаться у отражения или пройти к столу.', wave: null },
    reflection: { label: scene.reflection, action: 'Признать и пройти', hint: 'Это сцена героя. Здесь ничего не нужно рассказывать о себе.', wave: null },
    tuning: {
      label: tuned ? 'Волна найдена · можно попробовать вызов' : hasFrequency ? 'Область найдена · нужна тонкая настройка' : 'Помехи · найдите область',
      action: 'Передать вызов',
      hint: `Грубая настройка — ${scene.frequency[0]}. Тонкая — ${scene.frequency[1]}.`,
      wave: Math.max(0, 0.76 - coarseDistance / 28 - fineDistance / 140)
    },
    echo: { label: voice.hasRecording ? 'Эхо посетителя · звучит ваш вопрос' : `Эхо посетителя · ${scene.question}`, action: 'Закрыть свой канал', hint: 'Собеседник ещё не ответил. Чтобы его услышать, перейдите на приём.', wave: 0.62 },
    listening: { label: 'Тишина · открыт только приём', action: 'Проверить приём', hint: 'Можно задержаться здесь, продолжить или выйти.', wave: null },
    complete: ending === 'gate'
      ? { label: 'Граница закрыта · вызов не передан', hint: 'Демосеанс завершён. Точная настройка нашла волну, но граница осталась закрытой.', wave: null }
      : ending === 'silence'
        ? { label: 'Вызов передан · ответа нет', hint: 'Демосеанс завершён. Вызов прошёл. Молчание может означать, что собеседник не захотел ответить.', wave: null }
        : { label: `Входящая реплика · ${scene.reply}`, hint: 'Демосеанс завершён. Вы прошли через зеркала и прочитали реплику из сценария.', wave: 1 }
  };
  const state = states[phase];

  question.textContent = scene.question;
  coarseValue.value = coarse.value;
  fineValue.value = fine.value;
  contact.disabled = phase !== 'mirror';
  addContact.hidden = phase !== 'mirror';
  if (phase !== 'mirror') {
    setContactFormOpen(false);
    contactStatus.hidden = true;
  }
  controls.hidden = atMirror;
  mirrorOptions.hidden = phase !== 'mirror';
  coarse.disabled = !tuning;
  fine.disabled = !tuning;
  advance.disabled = tuning && (!tuned || voice.busy);
  advance.hidden = !state.action;
  if (state.action) advance.textContent = state.action;
  result.hidden = !complete;
  result.textContent = complete ? state.hint : '';
  hint.hidden = complete;
  hint.textContent = complete ? '' : state.hint;
  display.dataset.phase = phase;
  if (status.textContent !== state.label) status.textContent = state.label;
  display.classList.toggle('is-clear', ending === 'reply');
  display.classList.toggle('is-closed', ending === 'gate');
  voice.setPhase(phase);
  waveCoherence = state.wave;
  drawWave();
  updateWaveAnimation();
}

function resetEpisode() {
  voice.reset();
  phase = 'mirror';
  reflected = false;
  ending = null;
  contact.value = 'family';
  contactForm.reset();
  contactName.setCustomValidity('');
  setContactFormOpen(false);
  contactStatus.hidden = true;
  coarse.value = coarse.defaultValue;
  fine.value = fine.defaultValue;
  renderEpisode();
}

coarse.addEventListener('input', renderEpisode);
fine.addEventListener('input', renderEpisode);
contact.addEventListener('change', () => {
  contactStatus.hidden = true;
  renderEpisode();
});
addContact.addEventListener('click', () => {
  const open = contactForm.hidden;
  setContactFormOpen(open);
  if (open) contactName.focus();
});
contactName.addEventListener('input', () => contactName.setCustomValidity(''));
contactForm.addEventListener('submit', event => {
  event.preventDefault();
  const name = contactName.value.trim();
  if (!name) {
    contactName.setCustomValidity('Введите имя или обращение.');
    contactName.reportValidity();
    return;
  }

  const normalized = name.toLocaleLowerCase('ru');
  let key = personalContacts.get(normalized);
  const alreadyAdded = Boolean(key);
  if (!key) {
    key = `personal-${personalContacts.size + 1}`;
    personalContacts.set(normalized, key);
    contacts[key] = {
      question: '«Что вы хотели бы мне рассказать?»',
      reflection: 'В зеркале — момент, когда у вас ещё была возможность задать этот вопрос.',
      frequency: [65, 35],
      needsReflection: false,
      reply: null
    };
    personalGroup ??= addContactGroup('Мои собеседники');
    personalGroup.append(new Option(name, key));
  }
  contact.value = key;
  contactStatus.hidden = false;
  contactStatus.textContent = alreadyAdded ? 'Этот собеседник уже в списке.' : 'Собеседник добавлен и выбран.';
  contactForm.reset();
  setContactFormOpen(false);
  renderEpisode();
  contact.focus();
});
document.querySelector('#stop-at-mirror').addEventListener('click', () => {
  phase = 'reflection';
  renderEpisode();
  advance.focus();
});
document.querySelector('#pass-mirror').addEventListener('click', () => {
  phase = 'tuning';
  renderEpisode();
  coarse.focus();
});
document.querySelector('#reset-demo').addEventListener('click', resetEpisode);
document.querySelector('#exit-demo').addEventListener('click', resetEpisode);
advance.addEventListener('click', () => {
  if (advance.disabled || advance.hidden) return;
  const scene = contacts[contact.value];
  if (phase === 'reflection') {
    reflected = true;
    phase = 'tuning';
  } else if (phase === 'tuning' && scene.needsReflection && !reflected) {
    voice.reset();
    ending = 'gate';
    phase = 'complete';
  } else if (phase === 'tuning') {
    phase = 'echo';
  } else if (phase === 'echo') {
    voice.reset();
    phase = 'listening';
  } else if (phase === 'listening') {
    ending = scene.reply ? 'reply' : 'silence';
    phase = 'complete';
  }
  renderEpisode();
  if (phase === 'tuning') coarse.focus();
  if (phase === 'echo') voice.playEcho();
  if (phase === 'complete') result.focus();
});

new ResizeObserver(resizeWaveform).observe(canvas);
new IntersectionObserver(([entry]) => {
  waveVisible = entry.isIntersecting;
  updateWaveAnimation();
}).observe(canvas);
document.addEventListener('visibilitychange', updateWaveAnimation);
reducedMotion.addEventListener('change', () => {
  drawWave();
  updateWaveAnimation();
});
window.addEventListener('pagehide', resetEpisode);
populateHistoricalContacts();
resizeWaveform();
renderEpisode();
