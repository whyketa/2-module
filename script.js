const byId = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const tune = byId('tune');
const advance = byId('advance');
const mute = byId('mute');
const hint = byId('hint');
const voice = createVoiceQuestion(render);
const channels = ['station', 'family', 'keys'].map(name => {
  const clip = new Audio('assets/' + name + '.wav');
  clip.loop = true;
  return clip;
});
let phase = 'idle';
let muted = false;
let typing;
let previousHint;
let drag;
let pauseTimer;
const distance = () => Math.abs(tune.valueAsNumber - 63);

function silence() {
  for (const clip of channels) {
    clip.pause();
    clip.currentTime = 0;
  }
}
function play(clip) {
  clip.play().catch(error => {
    if (error.name !== 'AbortError') byId('subtitle').textContent = 'Звук недоступен. Продолжайте по субтитрам.';
  });
}
function mix() {
  const clarity = Math.max(0, 1 - distance()/35);
  channels[0].volume = (1-clarity)*(tune.valueAsNumber < 40 ? .52 : .22);
  channels[1].volume = .12+.76*clarity;
  channels[2].volume = (1-clarity)*(tune.valueAsNumber > 75 ? .52 : .26);
}
function setMuted(value) {
  muted = value;
  for (const clip of [...channels,byId('echo-player')]) clip.muted = value;
  mute.textContent = value ? 'включить звук' : 'выключить звук';
}
function typeHint(text, animate) {
  if (text === previousHint) return;
  previousHint = text;
  clearInterval(typing);
  hint.textContent = text;
  if (!animate || reduced.matches) return;
  let index = 0;
  hint.textContent = '';
  typing = setInterval(()=>{
    hint.textContent = text.slice(0, ++index);
    if (index >= text.length) clearInterval(typing);
  },32);
}
function render() {
  const locked = phase === 'locked';
  const tuning = phase === 'tuning';
  const fragment = distance()<16 ? '«Сейчас, я тоже… в кадр…»' :
    tune.valueAsNumber<45 ? '«На второй путь…»   «…ключи…»   «Сейчас…»' : '«Ключи на полке…»   «…путь…»';
  const states = {
    idle:['Эфир','«Сейчас, я тоже встану в кадр…»','Найдите в шуме продолжение этой фразы.','Настроить приёмник'],
    tuning:['Поиск',fragment,'Ведите по ручке вправо или влево. Чем чище голос, тем ближе вы к его частоте.',''],
    locked:['✓ Частота найдена','«Сейчас, я тоже встану в кадр. Подожди меня!»','Запишите своё обращение. Если оно дойдёт, вы услышите его эхом.',voice.hasRecording ? 'Передать запись' : ''],
    echo:['Эхо','Звучит ваше обращение.','Сейчас вы слышите повтор обращения. Дальше приёмник переключится на приём.','Перейти на приём'],
    waiting:['Приём','В эфире тихо…','Собеседник сам решает, откликнуться ли на вызов.',''],
    silent:['Приём','Ответа пока нет.','В демо личная запись возвращается только эхом.','Попробовать ещё раз']
  };
  const [mode, subtitle, instruction, action] = states[phase];
  byId('demo').dataset.state = phase;
  byId('mode').textContent = mode;
  if (byId('subtitle').textContent !== subtitle) byId('subtitle').textContent = subtitle;
  typeHint(instruction, locked);
  tune.disabled = !tuning && !locked || voice.busy || voice.hasRecording;
  byId('frequency').textContent = phase === 'idle' ? '' : (96+tune.valueAsNumber*.03).toFixed(2).replace('.',',');
  byId('needle').style.left = tune.value + '%';
  tune.parentElement.style.setProperty('--angle', (tune.valueAsNumber*2.7-135)+'deg');
  byId('exit').hidden = mute.hidden = phase === 'idle';
  byId('record-note').hidden = !locked;
  voice.setPhase(locked ? 'tuning' : phase);
  advance.hidden = !action || voice.busy;
  advance.textContent = action;
  draw();
}
function change(next) {
  clearTimeout(pauseTimer);
  silence();
  phase = next;
  if (phase === 'idle' || phase === 'tuning') {
    voice.reset();
    tune.value = 15;
    setMuted(false);
  }
  if (phase === 'tuning') {
    channels[1].loop = true;
    mix();
    channels.forEach(play);
  }
  if (phase === 'echo') voice.playEcho();
  if (phase === 'waiting') {
    voice.reset();
    pauseTimer = setTimeout(()=>change('silent'),2200);
  }
  render();
  if (phase === 'tuning') tune.focus({preventScroll:true});
}
advance.onclick = () => {
  if (phase === 'locked') {
    if (voice.hasRecording) change('echo');
  }
  else if (phase === 'echo') change('waiting');
  else change('tuning');
};
mute.onclick = ()=>setMuted(!muted);
byId('exit').onclick = ()=>change('idle');
byId('record-question').addEventListener('click', silence, true);
function adjust(value) {
  if (tune.disabled) return;
  const before = tune.valueAsNumber;
  const crossed = (before-63)*(value-63) <= 0;
  tune.value = Math.round(value);
  if (drag && phase === 'tuning' && (crossed || distance() <= 4)) {
    tune.value = 63;
    drag = null;
  }
  mix();
  if (distance()<=4 && phase === 'tuning') {
    phase = 'locked';
    channels[0].pause();
    channels[2].pause();
    channels[1].currentTime = 0;
    channels[1].loop = false;
    play(channels[1]);
  } else if (distance()>4 && phase === 'locked') {
    phase = 'tuning';
    channels[1].loop = true;
    channels.forEach(play);
  }
  render();
}
tune.oninput = ()=>adjust(tune.valueAsNumber);
tune.onpointerdown = event=>{
  if (tune.disabled) return;
  event.preventDefault();
  tune.focus({preventScroll:true});
  tune.setPointerCapture(event.pointerId);
  drag = {x:event.clientX,y:event.clientY,start:tune.valueAsNumber};
};
tune.onpointermove = event=>{
  if (drag) adjust(drag.start+(event.clientX-drag.x+drag.y-event.clientY)/2);
};
tune.onpointerup = event=>{
  if (!drag || Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>4) return;
  const rect=tune.getBoundingClientRect();
  const x=event.clientX-rect.left-rect.width/2;
  const y=event.clientY-rect.top-rect.height/2;
  if (Math.hypot(x,y)<rect.width*.12) return;
  const angle=Math.atan2(x,-y)*180/Math.PI;
  adjust((angle+135)/2.7);
};
tune.onlostpointercapture = ()=>{drag=null;};
tune.onkeydown = event=>{
  if (event.key === 'Escape') change('idle');
};
function drawInterference(ctx, width, height, time) {
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#19aca6b0';
  const layers = 7;
  const amplitude = Math.min(height * .46, width * .31);
  for (let layer = 0; layer < layers; layer++) {
    const offset = layer * 19 / (layers - 1);
    ctx.beginPath();
    for (let x = 0; x <= width; x += .5) {
      const u = x / width;
      const chord = .6 * Math.sin(u * 24 - time * 2 + offset * .2)
        + .32 * Math.sin(u * 45 + time + offset * .25);
      const envelope = Math.sin(Math.PI * u) * (.65 + .32 * Math.cos(10 * u + time));
      const y = chord * envelope + (offset - 9.5) * .034;
      ctx.lineTo(x, height / 2 + amplitude * y);
    }
    ctx.stroke();
  }
}

const visible = new Set();
let frame;
function draw(time=performance.now()) {
  cancelAnimationFrame(frame);
  for (const canvas of visible) {
    const ctx = canvas.getContext('2d');
    const w=canvas.clientWidth, h=canvas.clientHeight;
    const dpr=Math.min(devicePixelRatio,2);
    if (!w || !h) continue;
    if (canvas.width!==Math.round(w*dpr) || canvas.height!==Math.round(h*dpr)) {
      canvas.width=Math.round(w*dpr);
      canvas.height=Math.round(h*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    const multi=canvas.id==='interference';
    const samples=multi || reduced.matches ? null : voice.getSamples();
    const t=reduced.matches ? 0 : time/1000;
    const noise=phase==='tuning' ? Math.min(.8,distance()/38) : .03;
    const quiet=phase==='waiting'||phase==='silent';
    ctx.lineJoin = 'round';
    if (multi) {
      drawInterference(ctx, w, h, t);
      continue;
    }
    ctx.beginPath();
    for (let x=0;x<=w;x+=2) {
      const u=x/w;
      const chord=.6*Math.sin(u*35-t*2)+.32*Math.sin(u*66+t);
      let y=chord*(1-noise)+noise*Math.sin(x*12.77+t*5)*Math.cos(x*3.1-t);
      if (samples) y=Math.max(-1,Math.min(1,(samples[Math.floor(u*(samples.length-1))]-128)/52));
      else if (quiet) y=0;
      ctx.lineTo(x,h*(.5+.46*y));
    }
    ctx.lineWidth=2;
    ctx.strokeStyle='#40d8ce';
    ctx.stroke();
  }
  if (visible.size && !reduced.matches && !document.hidden) frame=requestAnimationFrame(draw);
}
const observer = new IntersectionObserver(entries=>{
  for (const entry of entries) {
    if (entry.isIntersecting) visible.add(entry.target);
    else visible.delete(entry.target);
  }
  draw();
});
observer.observe(byId('interference'));
observer.observe(byId('waveform'));
window.addEventListener('resize',()=>draw());
reduced.addEventListener('change',()=>draw());
document.addEventListener('visibilitychange',()=>{
  if (document.hidden && phase!=='idle') {
    setMuted(true);
    if (voice.busy) {voice.reset();render();}
  }
  draw();
});
window.addEventListener('pagehide',()=>change('idle'));
new IntersectionObserver(([entry])=>{
  if (!entry.isIntersecting && phase!=='idle') change('idle');
}).observe(byId('demo'));
render();

const dateField = byId('date');
const hourField = byId('hour');
const calendar = byId('calendar');
const times = byId('times');
const form = byId('request');
const ticket = byId('ticket');
const formatDay = date => date.toLocaleDateString('ru-RU',{dateStyle:'long'});
let chosenDate;
let month;

function earliestDay() {
  const today = new Date();
  return new Date(today.getFullYear(),today.getMonth(),today.getDate()+1);
}

function showMonth() {
  const first = earliestDay();
  const year = month.getFullYear();
  const index = month.getMonth();
  byId('month').textContent = month.toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
  byId('prev').disabled = month <= first;
  const days = byId('days');
  days.replaceChildren();
  const count = new Date(year,index+1,0).getDate();
  for (let day=1;day<=count;day++) {
    const date = new Date(year,index,day);
    const button = document.createElement('button');
    button.textContent = day;
    button.disabled = date < first;
    button.setAttribute('aria-label',formatDay(date));
    button.setAttribute('aria-pressed',String(date.getTime() === chosenDate?.getTime()));
    if (day === 1) button.style.gridColumnStart = (date.getDay()+6)%7+1;
    button.onclick = ()=>{
      chosenDate = date;
      dateField.textContent = formatDay(date);
      dateField.setAttribute('aria-label','Дата сеанса, '+dateField.textContent);
      dateField.classList.add('selected');
      calendar.close();
    };
    days.append(button);
  }
}
dateField.onclick = ()=>{
  const first = earliestDay();
  const selected = chosenDate >= first ? chosenDate : first;
  month = new Date(selected.getFullYear(),selected.getMonth(),1);
  showMonth();
  calendar.showModal();
  calendar.querySelector('#days [aria-pressed=true]:enabled, #days button:enabled')?.focus();
};
byId('prev').onclick = ()=>{month.setMonth(month.getMonth()-1);showMonth();};
byId('next').onclick = ()=>{month.setMonth(month.getMonth()+1);showMonth();};
hourField.onclick = ()=>times.showModal();
for (const slot of times.querySelectorAll('.slots button')) {
  slot.onclick = ()=>{
    for (const option of times.querySelectorAll('.slots button')) {
      option.setAttribute('aria-pressed',String(option === slot));
    }
    hourField.value = slot.textContent;
    hourField.textContent = slot.textContent+' МСК';
    hourField.setAttribute('aria-label','Время сеанса, '+hourField.textContent);
    hourField.classList.add('selected');
    times.close();
  };
}
for (const dialog of [calendar,times]) {
  dialog.querySelector('.cancel').onclick = ()=>dialog.close();
  dialog.onclick = event=>{
    const rect=dialog.getBoundingClientRect();
    if (event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom) {
      if (event.target===dialog) dialog.close();
    }
  };
}
form.onsubmit = async event=>{
  event.preventDefault();
  if (!chosenDate || chosenDate < earliestDay()) return dateField.click();
  if (!hourField.value) return hourField.click();
  const fullName = byId('name').value.trim()+' '+byId('surname').value.trim();
  const submit = form.querySelector('[type=submit], .pill');
  submit.disabled = true;
  try {
    await prepareTicket(fullName, formatDay(chosenDate), hourField.textContent);
  } finally {
    submit.disabled = false;
  }
  form.hidden=true;
  ticket.hidden=false;
  ticket.focus();
};
byId('edit').onclick=()=>{
  clearTicket();
  form.hidden=false;
  ticket.hidden=true;
  byId('name').focus();
};
