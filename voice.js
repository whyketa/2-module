function createVoiceQuestion(onChange) {
  const panel = document.querySelector('#voice-question');
  const echoPanel = document.querySelector('#voice-echo');
  const recordButton = document.querySelector('#record-question');
  const discardButton = document.querySelector('#discard-question');
  const status = document.querySelector('#voice-status');
  const player = document.querySelector('#echo-player');
  const supported = Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  const labels = {
    idle: 'Записать вопрос',
    requesting: 'Отменить запрос',
    recording: 'Остановить запись',
    stopping: 'Подготовка записи',
    ready: 'Перезаписать вопрос'
  };
  const defaultMessage = supported
    ? 'Можно также использовать вопрос героя.'
    : 'В этом браузере запись недоступна. Можно передать вопрос героя.';
  let state = 'idle';
  let attempt = 0;
  let recorder;
  let timer;
  let recordingUrl;
  let audioContext;
  let microphone;
  let analyser;
  let samples;
  let output;

  function showState(message) {
    recordButton.textContent = labels[state];
    recordButton.disabled = !supported || state === 'stopping';
    recordButton.dataset.recording = String(state === 'recording');
    discardButton.hidden = !recordingUrl;
    if (message !== undefined) status.textContent = message;
  }

  function stopTracks(stream) {
    stream.getTracks().forEach(track => track.stop());
  }

  function stopEcho() {
    if (output) output.gain.value = 0;
    player.pause();
    if (player.hasAttribute('src')) {
      player.removeAttribute('src');
      player.load();
    }
  }

  function reset() {
    attempt += 1;
    clearTimeout(timer);
    stopMeter();
    if (recorder) {
      if (recorder.state !== 'inactive') recorder.stop();
      stopTracks(recorder.stream);
      recorder = undefined;
    }
    stopEcho();
    if (recordingUrl) URL.revokeObjectURL(recordingUrl);
    recordingUrl = undefined;
    state = 'idle';
    showState(defaultMessage);
  }

  function update(nextState, message) {
    state = nextState;
    showState(message);
    onChange();
  }

  function finishCapture() {
    if (recorder?.state !== 'recording') return;
    clearTimeout(timer);
    stopMeter();
    update('stopping', 'Готовим запись.');
    recorder.stop();
  }

  async function record() {
    reset();
    const request = attempt;
    let stream;
    update('requesting', 'Разрешите браузеру доступ к микрофону.');
    try {
      resumeAudioContext();
    } catch {
      // Recording is available even when Web Audio cannot start.
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (request !== attempt) {
        stopTracks(stream);
        return;
      }

      const capture = new MediaRecorder(stream);
      recorder = capture;
      const chunks = [];
      capture.addEventListener('dataavailable', event => {
        if (request === attempt && event.data.size) chunks.push(event.data);
      });
      capture.addEventListener('stop', () => {
        stopTracks(stream);
        if (request !== attempt) return;
        recorder = undefined;
        stopMeter();
        clearTimeout(timer);
        if (!chunks.length) {
          update('idle', 'Запись получилась пустой. Попробуйте ещё раз или передайте вопрос героя.');
          return;
        }
        recordingUrl = URL.createObjectURL(new Blob(chunks, { type: capture.mimeType || chunks[0].type }));
        update('ready', 'Вопрос записан. Эхо прозвучит, если вызов пройдёт.');
      }, { once: true });
      capture.addEventListener('error', () => {
        if (request !== attempt) return;
        reset();
        update('idle', 'Запись прервалась. Можно попробовать ещё раз или передать вопрос героя.');
      }, { once: true });
      capture.start();
      startMeter(stream);
      timer = setTimeout(finishCapture, 20_000);
      update('recording', 'Идёт запись. Задайте вопрос и остановите запись.');
    } catch (error) {
      if (stream) stopTracks(stream);
      if (request !== attempt) return;
      reset();
      const message = error.name === 'NotAllowedError'
        ? 'Доступ к микрофону закрыт. Можно передать вопрос героя.'
        : 'Не удалось начать запись. Проверьте микрофон или передайте вопрос героя.';
      update('idle', message);
    }
  }

  function resumeAudioContext() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!audioContext && Context) audioContext = new Context();
    if (audioContext?.state !== 'running') audioContext?.resume().catch(() => {});
  }

  function startMeter(stream) {
    if (!audioContext) return;
    try {
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 512;
      samples = new Uint8Array(analyser.fftSize);
      microphone = audioContext.createMediaStreamSource(stream);
      microphone.connect(analyser);
    } catch {
      stopMeter();
    }
  }

  function stopMeter() {
    microphone?.disconnect();
    microphone = undefined;
    analyser = undefined;
    samples = undefined;
  }

  function preparePlayback() {
    resumeAudioContext();
    if (audioContext && !output) {
      const dry = audioContext.createGain();
      const delay = audioContext.createDelay();
      const wet = audioContext.createGain();
      const feedback = audioContext.createGain();
      output = audioContext.createGain();
      dry.gain.value = 0.62;
      delay.delayTime.value = 0.27;
      wet.gain.value = 0.37;
      feedback.gain.value = 0.24;
      const source = audioContext.createMediaElementSource(player);
      source.connect(dry).connect(output);
      source.connect(delay).connect(wet).connect(output);
      delay.connect(feedback).connect(delay);
      output.connect(audioContext.destination);
    }
    if (output) output.gain.value = 1;
  }

  function playEcho() {
    if (!recordingUrl) return;
    player.src = recordingUrl;
    try {
      preparePlayback();
    } catch {
      // The audio control can still play the recording in browsers without effects.
    }
    player.play().catch(() => {});
  }

  recordButton.addEventListener('click', () => {
    if (state === 'recording') finishCapture();
    else if (state === 'requesting') {
      reset();
      onChange();
    } else if (state !== 'stopping') record();
  });
  discardButton.addEventListener('click', () => {
    reset();
    onChange();
    recordButton.focus();
  });
  player.addEventListener('play', () => {
    if (audioContext?.state !== 'running') audioContext?.resume().catch(() => {});
  });
  showState(defaultMessage);

  return {
    get hasRecording() { return Boolean(recordingUrl); },
    get busy() { return ['requesting', 'recording', 'stopping'].includes(state); },
    getSamples() {
      if (!analyser || audioContext.state !== 'running') return null;
      analyser.getByteTimeDomainData(samples);
      return samples;
    },
    setPhase(phase) {
      panel.hidden = phase !== 'tuning';
      echoPanel.hidden = phase !== 'echo' || !recordingUrl;
    },
    reset,
    playEcho
  };
}
