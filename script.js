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
const echo = document.querySelector('.demo blockquote').textContent;
const tuningHint = hint.textContent;
const episode = {
  echo: { message: `Эхо посетителя · ${echo}`, action: 'Закрыть свой канал', next: 'listening', wave: 0.62, hint: 'Это только эхо. Закройте передачу, чтобы перейти на приём.' },
  listening: { message: 'Тишина · открыт только приём', action: 'Прочитать реплику', next: 'complete', wave: null, hint: 'Вопрос уже передан. Можно задержаться здесь или продолжить.' },
  complete: { message: 'Входящая реплика · «Я снимала».', wave: 1, hint: 'Иллюстрация ответа из сценария.' }
};
let phase = 'tuning';

function drawWave(coherence) {
  if (!context) return;

  const { width, height } = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.scale(scale, scale);
  const spectrum = context.createLinearGradient(0, 0, width, 0);
  spectrum.addColorStop(0, '#b8bcff');
  spectrum.addColorStop(0.55, '#ffc1ec');
  spectrum.addColorStop(1, '#ffe1bc');
  context.strokeStyle = spectrum;
  context.lineWidth = 1.4;
  context.beginPath();

  if (coherence === null) {
    context.moveTo(0, height / 2);
    context.lineTo(width, height / 2);
    context.stroke();
    return;
  }

  const points = 190;
  for (let point = 0; point <= points; point += 1) {
    const time = point / points;
    const envelope = Math.sin(Math.PI * time) * (0.7 + 0.3 * Math.cos(time * 31));
    const signal = Math.sin(time * 135) * envelope;
    const noise = Math.sin(point * 47.31 + coarse.valueAsNumber) * Math.sin(point * 17.12 + fine.valueAsNumber);
    const sample = signal * coherence + noise * (1 - coherence);
    const x = time * width;
    const y = height / 2 + sample * height * 0.4;

    if (point === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }

  context.stroke();
}

function renderEpisode() {
  const coarseDistance = Math.abs(coarse.valueAsNumber - 65);
  const fineDistance = Math.abs(fine.valueAsNumber - 35);
  const hasFrequency = coarseDistance <= 5;
  const tuned = hasFrequency && fineDistance <= 4;
  const tuning = phase === 'tuning';
  const state = episode[phase];
  const complete = phase === 'complete';
  const signalMessage = tuned ? 'Волна найдена · можно передать вопрос' : hasFrequency ? 'Сигнал рядом · нужна тонкая настройка' : 'Помехи · найдите волну';

  coarseValue.value = coarse.value;
  fineValue.value = fine.value;
  coarse.disabled = !tuning;
  fine.disabled = !tuning;
  advance.disabled = tuning && !tuned;
  advance.hidden = complete;
  advance.textContent = tuning ? 'Передать вопрос' : state.action || '';
  result.hidden = !complete;
  hint.textContent = tuning ? tuningHint : state.hint;
  display.dataset.phase = phase;
  const message = tuning ? signalMessage : state.message;
  if (status.textContent !== message) status.textContent = message;
  display.classList.toggle('is-clear', complete);

  const coherence = tuning ? Math.max(0, 0.76 - coarseDistance / 28 - fineDistance / 140) : state.wave;
  drawWave(coherence);
}

function resetEpisode() {
  phase = 'tuning';
  coarse.value = coarse.defaultValue;
  fine.value = fine.defaultValue;
  renderEpisode();
}

coarse.addEventListener('input', renderEpisode);
fine.addEventListener('input', renderEpisode);
document.querySelector('#reset-demo').addEventListener('click', resetEpisode);
document.querySelector('#exit-demo').addEventListener('click', resetEpisode);
advance.addEventListener('click', () => {
  if (advance.disabled || advance.hidden) return;
  phase = phase === 'tuning' ? 'echo' : episode[phase].next;
  renderEpisode();
  if (phase === 'complete') result.focus();
});

new ResizeObserver(() => renderEpisode()).observe(canvas);
renderEpisode();
