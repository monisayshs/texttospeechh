/**
 * TextToSpeechH AI — Production Frontend Controller
 * Domain: https://www.texttospeechh.com
 * Official Instagram: @webxpert.ai
 */

// Global function aliases for inline onclick fallbacks
window.startSynthesis = null;
window.generateVoice = null;
window.clearScriptText = null;

//
// Theme Toggle (Dark/Light Mode)
//
(function initTheme() {
  const html = document.documentElement;
  const current = html.getAttribute('data-theme') || 'light';
  const btn = document.getElementById('theme-toggle');
  if (btn) {
    btn.setAttribute('aria-label', current === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  }
})();

document.addEventListener('click', function themeToggleHandler(e) {
  const btn = e.target.closest('#theme-toggle');
  if (!btn) return;
  const html = document.documentElement;
  const current = html.getAttribute('data-theme') || 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  html.setAttribute('data-theme', next);
  localStorage.setItem('tts_theme', next);
  btn.setAttribute('aria-label', next === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
});

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function(e) {
  if (!localStorage.getItem('tts_theme')) {
    document.documentElement.setAttribute('data-theme', e.matches ? 'dark' : 'light');
  }
});

document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements selection supporting both id naming conventions
  const textInput = document.getElementById('text-input');
  const voiceSelect = document.getElementById('voice-select');
  const speedRange = document.getElementById('speed-range');
  const speedVal = document.getElementById('speed-val');
  const pitchRange = document.getElementById('pitch-range');
  const pitchVal = document.getElementById('pitch-val');
  const emotionSelect = document.getElementById('emotion-select');

  const generateBtn = document.getElementById('generate-btn') || document.getElementById('btn-generate');
  const pauseBtn = document.getElementById('pause-btn') || document.getElementById('btn-pause');
  const stopBtn = document.getElementById('stop-btn') || document.getElementById('btn-stop');
  const downloadBtn = document.getElementById('download-btn') || document.getElementById('btn-download');

  const audioPlayer = document.getElementById('audio-player');
  const soundwave = document.getElementById('soundwave');
  const fileDropzone = document.getElementById('file-dropzone');
  const fileInput = document.getElementById('file-input');

  const wordCountSpan = document.getElementById('word-count') || document.getElementById('char-counter');
  const charCountSpan = document.getElementById('char-count');
  const estTimeSpan = document.getElementById('est-time');

  const progressSection = document.getElementById('progress-section');
  const progressStatusText = document.getElementById('progress-status-text');
  const progressEta = document.getElementById('progress-eta');
  const progressPercentage = document.getElementById('progress-percentage');
  const progressBarFill = document.getElementById('progress-bar-fill');

  let activeJobId = null;
  let activeJobPollTimer = null;
  let pollCounter = 0;
  let currentAudioBlob = null;
  let currentAudioUrl = null;
  let animationTimer = null;

  // GA4 Event Dispatcher Helper (Safe & Non-Blocking, Standard Command Queue, No PII)
  function trackGA4Event(eventName, eventParams = {}) {
    try {
      if (typeof window !== 'undefined') {
        window.dataLayer = window.dataLayer || [];
        window.gtag = window.gtag || function(){ window.dataLayer.push(arguments); };
        window.gtag('event', eventName, eventParams);
      }
    } catch (err) {
      console.warn('[GA4 Event Error]:', err);
    }
  }

  function getTextLengthBucket(length) {
    if (!length || length <= 0) return '0';
    if (length <= 100) return '1-100';
    if (length <= 500) return '101-500';
    if (length <= 2000) return '501-2000';
    return '2001+';
  }

  function setBarPlayState(state) {
    if (!soundwave) return;
    soundwave.querySelectorAll('.bar').forEach(bar => {
      bar.style.animationPlayState = state;
    });
  }

  // Modern Glassmorphic Toast Notification Container
  let toastContainer = document.getElementById('toast-container');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'toast-container';
    toastContainer.style.cssText = 'position:fixed; bottom:24px; right:24px; z-index:9999; display:flex; flex-direction:column; gap:10px; max-width:420px; width:calc(100% - 48px); pointer-events:none;';
    document.body.appendChild(toastContainer);
  }

  function showErrorToast(msg, allowRetry = true) {
    const toast = document.createElement('div');
    toast.style.cssText = 'pointer-events:auto; background:var(--color-surface); border:1px solid var(--color-error); color:var(--color-text); padding:16px 20px; border-radius:12px; font-size:0.95rem; box-shadow:var(--shadow-xl); backdrop-filter:blur(10px); display:flex; align-items:center; justify-content:space-between; gap:12px; animation: slideUp 0.3s ease;';
    
    const content = document.createElement('div');
    content.style.cssText = 'display:flex; align-items:center; gap:10px;';
    content.innerHTML = `<span style="font-size:1.4rem;">⚠️</span> <span>${msg}</span>`;
    
    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex; align-items:center; gap:8px;';
    
    if (allowRetry) {
      const retryBtn = document.createElement('button');
      retryBtn.textContent = 'Retry';
      retryBtn.style.cssText = 'background:var(--color-error); color:var(--color-error-text); border:none; padding:6px 12px; border-radius:6px; font-weight:600; cursor:pointer; font-size:0.85rem;';
      retryBtn.onclick = () => {
        toast.remove();
        startSynthesis();
      };
      actions.appendChild(retryBtn);
    }

    const closeBtn = document.createElement('button');
    closeBtn.textContent = '✖';
    closeBtn.style.cssText = 'background:none; border:none; color:var(--color-text-muted); font-size:1.1rem; cursor:pointer; padding:2px 6px;';
    closeBtn.onclick = () => toast.remove();
    actions.appendChild(closeBtn);

    toast.appendChild(content);
    toast.appendChild(actions);
    toastContainer.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) toast.remove();
    }, 8000);
  }

  // Network Offline / Online Monitoring
  window.addEventListener('offline', () => {
    showErrorToast('Network connection lost. You are currently offline.', true);
  });

  window.addEventListener('online', () => {
    const onlineToast = document.createElement('div');
    onlineToast.style.cssText = 'pointer-events:auto; background:var(--color-surface); border:1px solid var(--color-success); color:var(--color-success-text); padding:14px 18px; border-radius:12px; font-size:0.95rem; box-shadow:var(--shadow-xl); backdrop-filter:blur(10px); display:flex; align-items:center; gap:10px;';
    onlineToast.innerHTML = `<span>✓</span> <span>Network connection restored. Online!</span>`;
    toastContainer.appendChild(onlineToast);
    setTimeout(() => onlineToast.remove(), 4000);
  });

  // Real-Time Character & Word Counter
  function updateTextStats() {
    const text = textInput ? textInput.value || '' : '';
    const charCount = text.length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const estSeconds = Math.ceil(words / 2.5);

    if (wordCountSpan) {
      wordCountSpan.textContent = `${words} words | ${charCount} chars`;
    }
    if (charCountSpan) {
      charCountSpan.textContent = `${charCount} chars`;
    }

    if (estTimeSpan) {
      if (estSeconds < 60) {
        estTimeSpan.textContent = `~${estSeconds} sec audio`;
      } else {
        const mins = Math.floor(estSeconds / 60);
        const secs = estSeconds % 60;
        estTimeSpan.textContent = `~${mins}m ${secs}s audio`;
      }
    }
  }

  const clearBtn = document.getElementById('clear-btn');

  function clearScriptText() {
    if (textInput) {
      textInput.value = '';
      updateTextStats();
      textInput.focus();
    }
  }
  window.clearScriptText = clearScriptText;

  if (textInput) {
    textInput.addEventListener('input', updateTextStats);
    updateTextStats();
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', clearScriptText);
  }

  // Range Slider Feedback Updates
  if (speedRange) {
    speedRange.addEventListener('input', (e) => {
      if (speedVal) speedVal.textContent = `${parseFloat(e.target.value).toFixed(1)}x`;
    });
  }

  if (pitchRange) {
    pitchRange.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      const percent = Math.round((val - 1.0) * 100);
      if (pitchVal) pitchVal.textContent = percent >= 0 ? `+${percent}%` : `${percent}%`;
    });
  }

  function getFormattedRate(speedMultiplier) {
    const mult = parseFloat(speedMultiplier);
    const percent = Math.round((mult - 1.0) * 100);
    return percent >= 0 ? `+${percent}%` : `${percent}%`;
  }

  function getFormattedPitch(pitchMultiplier) {
    const mult = parseFloat(pitchMultiplier);
    const percent = Math.round((mult - 1.0) * 100);
    return percent >= 0 ? `+${percent}%` : `${percent}%`;
  }

  function dataURItoBlob(dataURI) {
    try {
      const parts = dataURI.split(',');
      const byteString = atob(parts[1]);
      const mimeString = parts[0].split(':')[1].split(';')[0];
      const ab = new ArrayBuffer(byteString.length);
      const ia = new Uint8Array(ab);
      for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i);
      }
      return new Blob([ab], { type: mimeString });
    } catch (e) {
      console.error('DataURI conversion error:', e);
      return null;
    }
  }

  // Progress Bar UI Controller
  function updateProgressUI(processed, total, percentage, etaSeconds, statusMsg = '') {
    if (progressSection) progressSection.classList.remove('hidden');
    
    if (progressStatusText) {
      progressStatusText.textContent = statusMsg || `Processing Chunk ${processed || 0}/${total || 1} (${percentage}%)...`;
    }
    if (progressEta) {
      progressEta.textContent = etaSeconds > 0 ? `ETA: ~${etaSeconds}s remaining` : 'Finalizing merged audio...';
    }
    if (progressPercentage) {
      progressPercentage.textContent = `${percentage}%`;
    }
    if (progressBarFill) {
      progressBarFill.style.width = `${percentage}%`;
    }
  }

  function showProgressBar() {
    if (progressSection) progressSection.classList.remove('hidden');
    updateProgressUI(0, 1, 0, 3, 'Initializing AI Neural Model...');
  }

  function hideProgressBar() {
    if (progressSection) {
      progressSection.classList.add('hidden');
    }
  }

  function animateProgressStep(targetPercent, statusText, etaSec, durationMs = 400) {
    return new Promise((resolve) => {
      let currentPercent = parseInt(progressPercentage ? progressPercentage.textContent : '0') || 0;
      const stepTime = 20;
      const totalSteps = Math.max(1, Math.floor(durationMs / stepTime));
      const stepIncrement = (targetPercent - currentPercent) / totalSteps;
      let stepCount = 0;

      if (animationTimer) clearInterval(animationTimer);

      animationTimer = setInterval(() => {
        stepCount++;
        currentPercent = Math.min(100, Math.round(currentPercent + stepIncrement));
        updateProgressUI(1, 1, currentPercent, etaSec, statusText);

        if (stepCount >= totalSteps || currentPercent >= targetPercent) {
          clearInterval(animationTimer);
          animationTimer = null;
          resolve();
        }
      }, stepTime);
    });
  }

  // Document File Upload Handler (.txt, .docx, .pdf)
  async function handleFileUpload(file) {
    if (!file) return;
    const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!['.txt', '.docx', '.pdf'].includes(ext)) {
      showErrorToast('Unsupported file format. Please upload a .txt, .docx, or .pdf document.', false);
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showErrorToast('File size exceeds maximum limit of 10MB.', false);
      return;
    }

    setButtonLoadingState(true, 'Extracting Document Text...');

    try {
      let payload = { filename: file.name };
      if (ext === '.txt') {
        payload.text = await file.text();
      } else {
        const base64DataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = (err) => reject(err);
          reader.readAsDataURL(file);
        });
        const base64String = (typeof base64DataUrl === 'string' && base64DataUrl.includes(','))
          ? base64DataUrl.split(',')[1]
          : base64DataUrl;
        payload.fileData = base64String;
      }

      const response = await fetch('/api/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (response.ok && data.success) {
        if (textInput) textInput.value = data.text;
        updateTextStats();
        trackGA4Event('upload_file', {
          file_type: ext
        });
      } else {
        throw new Error(data.error || 'Document extraction failed.');
      }
    } catch (err) {
      showErrorToast(`File Import Error: ${err.message}`, false);
    } finally {
      setButtonLoadingState(false);
    }
  }

  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        handleFileUpload(e.target.files[0]);
      }
    });
  }

  if (fileDropzone) {
    fileDropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      fileDropzone.classList.add('drag-over');
    });

    fileDropzone.addEventListener('dragleave', () => {
      fileDropzone.classList.remove('drag-over');
    });

    fileDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      fileDropzone.classList.remove('drag-over');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFileUpload(e.dataTransfer.files[0]);
      }
    });

    // Whole dropzone is clickable (2026-10-29, Clarity finding): users kept
    // tapping the dropzone's icon/text expecting the file picker to open —
    // only the small "Browse File" label was clickable, so those taps
    // registered as dead clicks. Clicking the label itself is left alone:
    // the browser opens the picker natively for it, and this handler would
    // otherwise fire a second time from the same tap.
    fileDropzone.style.cursor = 'pointer';
    fileDropzone.addEventListener('click', (e) => {
      if (e.target.closest('.file-label')) return;
      if (fileInput) fileInput.click();
    });
  }

  // Generate Button Click Handler
  async function startSynthesis() {
    console.log('[TextToSpeechH AI] startSynthesis executed');
    const text = textInput ? textInput.value.trim() : '';
    if (!text) {
      showErrorToast('Please enter some script text or upload a document first.', false);
      return;
    }

    if (!navigator.onLine) {
      showErrorToast('No internet connection. Please check your network.', true);
      return;
    }

    // 1. Show Progress Panel Immediately & Disable Controls
    showProgressBar();
    setButtonLoadingState(true, 'TextToSpeechH AI Synthesizing...');
    if (downloadBtn) downloadBtn.disabled = true;
    if (pauseBtn) pauseBtn.disabled = true;
    if (stopBtn) stopBtn.disabled = true;
    // Dead-click fix 2026-12-05: hide player controls again until the new
    // generation succeeds (style.css keeps them display:none without .audio-ready)
    [pauseBtn, stopBtn, downloadBtn].forEach(btn => { if (btn) btn.classList.remove('audio-ready'); });
    if (audioPlayer) audioPlayer.pause();
    resetReadAlong(); // Read-Along: new generation never auto-starts highlighting
    if (soundwave) {
      soundwave.classList.remove('active');
      setBarPlayState('running');
    }

    if (activeJobPollTimer) {
      clearInterval(activeJobPollTimer);
      activeJobPollTimer = null;
    }

    // Show Progress Section immediately & send fetch without artificial pre-delays
    showProgressBar();
    updateProgressUI(0, 1, 20, null, 'Synthesizing TextToSpeechH AI Voice...');

    const payload = {
      text: text,
      voice: voiceSelect ? voiceSelect.value : 'hi-IN-SwaraNeural',
      rate: getFormattedRate(speedRange ? speedRange.value : 1.0),
      pitch: getFormattedPitch(pitchRange ? pitchRange.value : 1.0),
      style: emotionSelect ? emotionSelect.value : 'neutral'
    };

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const contentType = response.headers.get('content-type') || '';

      if (contentType.includes('application/json')) {
        const data = await response.json();
        if (response.ok && data.jobId) {
          activeJobId = data.jobId;

          // If serverless instant audio is returned
          if (data.audioDataUri) {
            const blob = dataURItoBlob(data.audioDataUri);
            if (blob && blob.size >= 1000) {
              updateProgressUI(1, 1, 100, 0, 'Synthesis Complete!');
              
              trackGA4Event('generate_tts', {
                selected_voice: payload.voice || 'unknown',
                text_length_bucket: getTextLengthBucket(text.length),
                tone_style: payload.style || 'neutral'
              });

              playAudioBlob(blob);
              setReadAlongData(data.wordTimings); // Read-Along: enable toggle only if timings came back
              setButtonLoadingState(false);
              setTimeout(hideProgressBar, 1000);
              return;
            }
          }

          pollJobProgress(data.jobId);
        } else {
          throw new Error(data.error || 'Failed to generate voice synthesis.');
        }
      } else if (contentType.includes('audio/')) {
        const audioBlob = await response.blob();
        updateProgressUI(1, 1, 100, 0, 'Synthesis Complete!');
        trackGA4Event('generate_tts', {
          selected_voice: payload.voice || 'unknown',
          text_length_bucket: getTextLengthBucket(text.length),
          tone_style: payload.style || 'neutral'
        });
        playAudioBlob(audioBlob);
        setButtonLoadingState(false);
        setTimeout(hideProgressBar, 1000);
      } else {
        throw new Error('Unexpected server response.');
      }

    } catch (err) {
      console.error('Synthesis error:', err);
      showErrorToast(`Voice Generation Error: ${err.message}`, true);
      setButtonLoadingState(false);
      hideProgressBar();
    }
  }

  // Export globally for inline onclick or console invocation
  window.startSynthesis = startSynthesis;
  window.generateVoice = startSynthesis;

  if (generateBtn) {
    generateBtn.addEventListener('click', startSynthesis);
  }

  // Keyboard shortcut: Ctrl + Enter
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'Enter') {
      e.preventDefault();
      startSynthesis();
    }
  });

  // Poll Job Progress & Live ETA for Async Multi-Chunk Jobs
  // Hardened 2026-10-29: the old version gave up after 15 polls (~15s) even
  // while the job was still progressing, and never checked whether the final
  // audio download actually succeeded — healthy jobs hit a false "timeout"
  // and broken downloads failed silently. Now: poll for up to ~3 minutes,
  // give up only after 60s with no progress change, tolerate up to 5 brief
  // poll errors in a row, and verify + retry the audio download.
  function pollJobProgress(jobId) {
    let lastProgress = -1;
    let lastProgressChangeAt = Date.now();
    let consecutivePollErrors = 0;
    const pollStartedAt = Date.now();

    const stopPolling = () => {
      if (activeJobPollTimer) {
        clearInterval(activeJobPollTimer);
        activeJobPollTimer = null;
      }
    };

    const failWith = (msg) => {
      stopPolling();
      setButtonLoadingState(false);
      hideProgressBar();
      showErrorToast(msg, true);
    };

    const fetchCompletedAudio = async (status) => {
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const audioRes = await fetch(`/api/status?jobId=${jobId}&download=true`);
          if (audioRes.ok) {
            const audioBlob = await audioRes.blob();
            if (audioBlob && audioBlob.size >= 1000) {
              trackGA4Event('generate_tts', {
                selected_voice: voiceSelect ? voiceSelect.value : 'unknown',
                text_length_bucket: getTextLengthBucket(textInput ? textInput.value.length : 0),
                tone_style: emotionSelect ? emotionSelect.value : 'neutral'
              });
              playAudioBlob(audioBlob);
              setReadAlongData(status.wordTimings); // Read-Along: enable toggle only if timings came back
              setButtonLoadingState(false);
              setTimeout(hideProgressBar, 1800);
              return true;
            }
          }
        } catch (e) {
          console.warn('Audio download attempt failed:', e);
        }
        if (attempt < 3) await new Promise(r => setTimeout(r, 1200));
      }
      return false;
    };

    activeJobPollTimer = setInterval(async () => {
      try {
        const res = await fetch(`/api/status?jobId=${jobId}`);
        if (!res.ok) throw new Error('Status poll failed');
        const status = await res.json();
        consecutivePollErrors = 0;

        if (typeof status.progress === 'number' && status.progress !== lastProgress) {
          lastProgress = status.progress;
          lastProgressChangeAt = Date.now();
        }

        updateProgressUI(
          status.processedChunks,
          status.totalChunks,
          status.progress,
          status.etaSeconds,
          `Processing Chunk ${status.processedChunks || 1}/${status.totalChunks || 1} (${status.progress}%)...`
        );

        if (status.state === 'COMPLETED') {
          stopPolling();
          await animateProgressStep(100, 'Finalizing merged audio...', 0, 300);
          const ok = await fetchCompletedAudio(status);
          if (!ok) {
            setButtonLoadingState(false);
            hideProgressBar();
            showErrorToast('Your audio is ready but the download failed. Please tap Retry.', true);
          }
        } else if (status.state === 'FAILED') {
          failWith(`Synthesis Warning: ${status.error || 'Speech synthesis failed. Please retry.'}`);
        } else if (Date.now() - pollStartedAt > 180000) {
          failWith('Synthesis timeout. Please retry with a shorter text segment.');
        } else if (Date.now() - lastProgressChangeAt > 60000) {
          failWith('Synthesis seems stuck. Please retry.');
        }
      } catch (err) {
        console.warn('Status poll warning:', err);
        consecutivePollErrors++;
        if (consecutivePollErrors >= 6) {
          failWith('Status polling failed. Please retry.');
        }
      }
    }, 1000);
  }

  function playAudioBlob(blob) {
    currentAudioBlob = blob;
    if (currentAudioUrl) {
      URL.revokeObjectURL(currentAudioUrl);
    }
    currentAudioUrl = URL.createObjectURL(blob);

    if (audioPlayer) {
      audioPlayer.src = currentAudioUrl;
      audioPlayer.load();

      const playPromise = audioPlayer.play();
      if (playPromise !== undefined) {
        playPromise.then(() => {
          if (soundwave) {
            soundwave.classList.add('active');
            setBarPlayState('running');
          }
          if (pauseBtn) pauseBtn.innerHTML = '<span class="btn-icon">⏸</span> Pause';
        }).catch(err => {
          console.warn('Autoplay prevented by browser:', err);
          if (soundwave) soundwave.classList.remove('active');
          if (pauseBtn) pauseBtn.innerHTML = '<span class="btn-icon">▶</span> Play Audio';
        });
      }
    }

    if (pauseBtn) pauseBtn.disabled = false;
    if (stopBtn) stopBtn.disabled = false;
    if (downloadBtn) downloadBtn.disabled = false;
    // Dead-click fix 2026-12-05: audio exists now — reveal the player controls
    [pauseBtn, stopBtn, downloadBtn].forEach(btn => { if (btn) btn.classList.add('audio-ready'); });
  }

  // === Read-Along: word-by-word highlighting (toggle-gated, hidden by default) ===
  // The highlight box NEVER opens on its own — only when the user clicks the
  // "Read-Along" toggle. Toggle off hides the box and stops highlighting;
  // normal playback/download is untouched.
  const readAlongBtn = document.getElementById('readalong-btn');
  const readAlongBtnLabel = document.getElementById('readalong-btn-label');
  const readAlongBox = document.getElementById('readalong-box');
  const readAlongWords = document.getElementById('readalong-words');

  let currentWordTimings = null; // [{s,e,w}] in ms for the current audio, or null
  let readAlongOn = false;
  let readAlongRafId = null;
  let readAlongActiveIdx = -1;
  let readAlongSpans = [];

  function resetReadAlong() {
    // Called on every new generation: highlighting must NEVER auto-start.
    readAlongOn = false;
    currentWordTimings = null;
    readAlongActiveIdx = -1;
    readAlongSpans = [];
    stopReadAlongLoop();
    if (readAlongBox) readAlongBox.classList.add('hidden');
    if (readAlongWords) readAlongWords.innerHTML = '';
    setReadAlongToggleUI(false);
    if (readAlongBtn) readAlongBtn.classList.add('hidden'); // shown only when timings arrive
  }

  function setReadAlongToggleUI(on) {
    if (readAlongBtnLabel) readAlongBtnLabel.textContent = on ? 'Read-Along: ON' : 'Read-Along: OFF';
    if (readAlongBtn) {
      readAlongBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      readAlongBtn.classList.toggle('is-on', !!on);
    }
  }

  // Called when fresh timings arrive for the current audio (instant or polled path).
  // Shows the toggle button but keeps the box hidden until the user opts in.
  function setReadAlongData(timings) {
    if (Array.isArray(timings) && timings.length > 0 && readAlongBtn) {
      currentWordTimings = timings;
      readAlongBtn.classList.remove('hidden');
    } else {
      currentWordTimings = null;
      if (readAlongBtn) readAlongBtn.classList.add('hidden');
    }
  }

  function buildReadAlongSpans() {
    if (!readAlongWords || !currentWordTimings) return;
    const frag = document.createDocumentFragment();
    readAlongSpans = [];
    currentWordTimings.forEach((t, i) => {
      const span = document.createElement('span');
      span.className = 'rw';
      span.textContent = t.w;
      span.dataset.idx = i;
      frag.appendChild(span);
      frag.appendChild(document.createTextNode(' '));
      readAlongSpans.push(span);
    });
    readAlongWords.innerHTML = '';
    readAlongWords.appendChild(frag);
  }

  function findActiveWordIdx(tMs) {
    // Largest i with timings[i].s <= tMs. The word STAYS highlighted through
    // the pause before the next word (karaoke-style): returning -1 in gaps
    // made the highlight vanish at sentence pauses and after the last word.
    const T = currentWordTimings;
    if (!T || !T.length || tMs < T[0].s) return -1;
    let lo = 0, hi = T.length - 1, ans = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (T[mid].s <= tMs) { ans = mid; lo = mid + 1; } else { hi = mid - 1; }
    }
    return ans;
  }

  function paintReadAlongWord(idx) {
    if (idx === readAlongActiveIdx) return;
    if (readAlongActiveIdx >= 0 && readAlongSpans[readAlongActiveIdx]) {
      readAlongSpans[readAlongActiveIdx].classList.remove('active');
    }
    readAlongActiveIdx = idx;
    if (idx >= 0 && readAlongSpans[idx]) {
      readAlongSpans[idx].classList.add('active');
      // Auto-scroll: keeps the spoken word visible (no-op when already in view)
      try { readAlongSpans[idx].scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
    }
  }

  function clearReadAlongHighlight() {
    paintReadAlongWord(-1);
  }

  function paintReadAlongFromAudio() {
    if (!readAlongOn || !audioPlayer || !currentWordTimings || !currentWordTimings.length) return;
    if (audioPlayer.paused && audioPlayer.currentTime === 0) {
      clearReadAlongHighlight(); // stop pressed → clear highlight
    } else if (!audioPlayer.paused && !audioPlayer.ended) {
      paintReadAlongWord(findActiveWordIdx(audioPlayer.currentTime * 1000));
    }
    // paused mid-way or ended: freeze the last highlight — no change
  }

  function readAlongTick() {
    if (!readAlongOn) return;
    try { paintReadAlongFromAudio(); } catch (e) { /* one bad frame must not kill the loop */ }
    readAlongRafId = requestAnimationFrame(readAlongTick);
  }

  function stopReadAlongLoop() {
    if (readAlongRafId) { cancelAnimationFrame(readAlongRafId); readAlongRafId = null; }
  }

  function setReadAlong(on) {
    if (on && !currentWordTimings) return; // no timings → stay off
    readAlongOn = on;
    setReadAlongToggleUI(on);
    if (on) {
      if (!readAlongSpans.length) buildReadAlongSpans();
      if (readAlongBox) {
        readAlongBox.classList.remove('hidden');
        readAlongBox.scrollTop = 0;
      }
      readAlongActiveIdx = -1;
      stopReadAlongLoop();
      readAlongRafId = requestAnimationFrame(readAlongTick);
      // Start playback so highlighting is live the moment the box opens
      if (audioPlayer && audioPlayer.src && (audioPlayer.paused || audioPlayer.ended)) {
        if (audioPlayer.ended) audioPlayer.currentTime = 0;
        try {
          const p = audioPlayer.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } catch (e) {}
      }
      trackGA4Event('readalong_toggle', { state: 'on' });
    } else {
      stopReadAlongLoop();
      clearReadAlongHighlight();
      if (readAlongBox) readAlongBox.classList.add('hidden');
      trackGA4Event('readalong_toggle', { state: 'off' });
    }
  }

  if (readAlongBtn) {
    readAlongBtn.addEventListener('click', () => setReadAlong(!readAlongOn));
  }

  if (audioPlayer) {
    // Seek support: force re-evaluation on the next animation frame
    audioPlayer.addEventListener('seeked', () => { readAlongActiveIdx = -1; paintReadAlongFromAudio(); });
    // Robustness: paint from timeupdate too (~4x/sec while playing). The rAF
    // loop alone froze in throttled/backgrounded rendering contexts, which
    // users hit in the wild (spotted via Microsoft Clarity recordings,
    // 2026-10-29): audio played but the highlight never moved.
    audioPlayer.addEventListener('timeupdate', paintReadAlongFromAudio);
    // Any (re)play while Read-Along is on revives the loop if it ever stopped.
    audioPlayer.addEventListener('play', () => {
      if (readAlongOn && !readAlongRafId) {
        readAlongRafId = requestAnimationFrame(readAlongTick);
      }
      paintReadAlongFromAudio();
    });
  }

  // Audio Controls & Visualizer State Machine (Idle = Off, Play = Animate, Pause = Freeze, Stop/End = Off)
  if (audioPlayer) {
    audioPlayer.addEventListener('ended', () => {
      console.log('[TextToSpeechH AI] Audio playback ended naturally.');
      if (soundwave) {
        soundwave.classList.remove('active');
      }
      if (pauseBtn) {
        pauseBtn.disabled = false;
        pauseBtn.innerHTML = '<span class="btn-icon">▶</span> Play Audio';
      }
      if (downloadBtn) {
        downloadBtn.disabled = false;
      }
      setButtonLoadingState(false);
    });
  }

  if (pauseBtn) {
    pauseBtn.addEventListener('click', () => {
      if (!audioPlayer) return;
      if (audioPlayer.paused) {
        if (audioPlayer.ended || audioPlayer.currentTime >= (audioPlayer.duration || 0)) {
          audioPlayer.currentTime = 0;
        }
        audioPlayer.play();
        pauseBtn.innerHTML = '<span class="btn-icon">⏸</span> Pause';
        if (soundwave) {
          soundwave.classList.add('active');
          setBarPlayState('running');
        }
      } else {
        audioPlayer.pause();
        pauseBtn.innerHTML = '<span class="btn-icon">▶</span> Resume';
        setBarPlayState('paused');
      }
    });
  }

  if (stopBtn) {
    stopBtn.addEventListener('click', () => {
      if (!audioPlayer) return;
      audioPlayer.pause();
      audioPlayer.currentTime = 0;
      if (soundwave) {
        soundwave.classList.remove('active');
      }
      if (pauseBtn) {
        pauseBtn.disabled = false;
        pauseBtn.innerHTML = '<span class="btn-icon">▶</span> Play Audio';
      }
    });
  }

  if (downloadBtn) {
    downloadBtn.addEventListener('click', () => {
      if (currentAudioBlob) {
        trackGA4Event('download_audio', {
          selected_voice: voiceSelect ? voiceSelect.value : 'unknown'
        });
        const url = URL.createObjectURL(currentAudioBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `TextToSpeechH_AI_${activeJobId || Date.now()}.mp3`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }, 200);
      } else if (activeJobId) {
        trackGA4Event('download_audio', {
          selected_voice: voiceSelect ? voiceSelect.value : 'unknown'
        });
        window.location.href = `/api/status?jobId=${activeJobId}&download=true`;
      } else {
        showErrorToast('No audio available to download yet. Generate audio first.', false);
      }
    });
  }

  function setButtonLoadingState(isLoading, text = 'Processing...') {
    if (!generateBtn) return;
    if (isLoading) {
      generateBtn.disabled = true;
      generateBtn.innerHTML = `<span class="spinner"></span> ${text}`;
    } else {
      generateBtn.disabled = false;
      generateBtn.innerHTML = `<span class="btn-icon">⚡</span> Generate Voice Audio`;
    }
  }

  // Cookie Consent Preferences Handler
  const cookieBanner = document.getElementById('cookie-banner');
  const acceptCookiesBtn = document.getElementById('accept-cookies-btn');

  if (cookieBanner && acceptCookiesBtn) {
    if (!localStorage.getItem('tts_cookie_consent')) {
      cookieBanner.classList.remove('hidden');
    }
    acceptCookiesBtn.addEventListener('click', () => {
      localStorage.setItem('tts_cookie_consent', 'accepted');
      cookieBanner.classList.add('hidden');
    });
  }

  // --- Search Modal Functionality ---
  const searchTrigger = document.getElementById('search-trigger');
  const searchModal = document.getElementById('search-modal');
  const searchModalClose = document.getElementById('search-modal-close');
  const searchInput = document.getElementById('search-input');

  // --- Site Search matcher (pure function, unit-testable) ---
  // __TTS_SEARCH_MATCH_BEGIN__
  function ttsSearchMatch(links, query) {
    const tokens = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!tokens.length) return [];
    const scored = [];
    for (const link of links) {
      const text = (link.text || '').toLowerCase();
      const href = (link.href || '').toLowerCase();
      const hay = text + ' ' + href;
      if (!tokens.every(t => hay.includes(t))) continue;
      let score = 0;
      if (tokens.every(t => text.includes(t))) score += 2;
      if (text.startsWith(tokens[0])) score += 1;
      scored.push({ href: link.href, text: link.text, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 8);
  }
  // __TTS_SEARCH_MATCH_END__
  window.__ttsSearchMatch = ttsSearchMatch;

  let searchResultsWrap = null;
  let searchResultsList = null;

  function openSearchModal() {
    if (searchModal) {
      searchModal.classList.add('active');
      document.body.style.overflow = 'hidden';
      if (searchInput) {
        setTimeout(() => searchInput.focus(), 100);
      }
    }
  }

  function closeSearchModal() {
    if (searchModal) {
      searchModal.classList.remove('active');
      document.body.style.overflow = '';
      if (searchInput) searchInput.value = '';
      if (searchResultsWrap) searchResultsWrap.hidden = true;
    }
  }

  if (searchTrigger && searchModal) {
    searchTrigger.addEventListener('click', openSearchModal);
  }

  if (searchModalClose && searchModal) {
    searchModalClose.addEventListener('click', closeSearchModal);
  }

  if (searchModal) {
    searchModal.addEventListener('click', (e) => {
      if (e.target === searchModal) {
        closeSearchModal();
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && searchModal && searchModal.classList.contains('active')) {
      closeSearchModal();
    }
  });

  // FIX (2026-11-05, Team 5 SXO): Enter previously navigated to
  // /search?q=... — a route that does not exist (verified 404 on the dev
  // server), stranding every search user on an error page. Search now
  // filters the site's own links, harvested live from the current page
  // (nav, tool cards, guide cards, footer), and renders matches inside
  // the modal. No server route needed.
  function harvestSearchLinks() {
    const seen = new Map();
    document.querySelectorAll('a[href^="/"]').forEach(a => {
      const href = a.getAttribute('href');
      const text = (a.textContent || '').replace(/\s+/g, ' ').trim();
      if (!href) return;
      if (text.length < 3 || text.length > 80) return;
      if (!seen.has(href)) seen.set(href, { href, text });
    });
    return [...seen.values()];
  }

  function ensureSearchResultsUI() {
    if (searchResultsWrap || !searchModal) return;
    const content = searchModal.querySelector('.search-modal-content');
    const inputWrapper = searchModal.querySelector('.search-input-wrapper');
    if (!content || !inputWrapper) return;
    searchResultsWrap = document.createElement('div');
    searchResultsWrap.className = 'search-suggestions';
    searchResultsWrap.id = 'search-results';
    searchResultsWrap.hidden = true;
    searchResultsWrap.innerHTML = '<h3 class="search-suggestions-title">Results</h3><ul class="search-suggestions-list"></ul>';
    content.insertBefore(searchResultsWrap, inputWrapper.nextSibling);
    searchResultsList = searchResultsWrap.querySelector('ul');
  }

  function renderSearchResults(query) {
    ensureSearchResultsUI();
    if (!searchResultsWrap || !searchResultsList) return;
    const q = (query || '').trim();
    if (!q) {
      searchResultsWrap.hidden = true;
      searchResultsList.innerHTML = '';
      return;
    }
    const matches = ttsSearchMatch(harvestSearchLinks(), q);
    searchResultsList.innerHTML = '';
    if (!matches.length) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = '/text-to-speech/blog';
      a.textContent = 'No exact match — browse the Blog & Guides hub';
      li.appendChild(a);
      searchResultsList.appendChild(li);
    } else {
      for (const m of matches) {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = m.href;
        a.textContent = m.text;
        li.appendChild(a);
        searchResultsList.appendChild(li);
      }
    }
    searchResultsWrap.hidden = false;
  }

  if (searchInput) {
    searchInput.addEventListener('input', () => renderSearchResults(searchInput.value));
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const q = searchInput.value.trim();
        if (!q) return;
        renderSearchResults(q);
        const first = searchResultsList ? searchResultsList.querySelector('a') : null;
        if (first) window.location.href = first.getAttribute('href');
      }
    });
  }

  // --- Keyboard Shortcuts Modal ---
  // FIX (2026-11-05, Team 5 SXO): the "Shortcuts" pill carries
  // cursor:pointer and a hover lift but no click handler existed anywhere,
  // and the modal's own close button was equally dead — a textbook
  // Clarity dead click. Wire trigger, close button, overlay and Esc.
  const shortcutTrigger = document.getElementById('shortcut-trigger');
  const shortcutModal = document.getElementById('shortcut-modal');
  const closeModalBtn = document.getElementById('close-modal-btn');

  function openShortcutModal() {
    if (shortcutModal) shortcutModal.classList.remove('hidden');
  }

  function closeShortcutModal() {
    if (shortcutModal) shortcutModal.classList.add('hidden');
  }

  if (shortcutTrigger && shortcutModal) {
    shortcutTrigger.addEventListener('click', openShortcutModal);
    shortcutTrigger.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openShortcutModal();
      }
    });
  }

  if (closeModalBtn) {
    closeModalBtn.addEventListener('click', closeShortcutModal);
  }

  if (shortcutModal) {
    shortcutModal.addEventListener('click', (e) => {
      if (e.target === shortcutModal) closeShortcutModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && shortcutModal && !shortcutModal.classList.contains('hidden')) {
      closeShortcutModal();
    }
  });

  // --- Mobile Hamburger Menu Functionality ---
  const mobileMenuToggle = document.getElementById('mobile-menu-toggle');
  const topUtilityNav = document.getElementById('top-utility-nav');

  function toggleMobileMenu() {
    if (mobileMenuToggle && topUtilityNav) {
      const isOpen = topUtilityNav.classList.toggle('mobile-open');
      mobileMenuToggle.setAttribute('aria-expanded', isOpen);
      const hamburgerIcon = mobileMenuToggle.querySelector('.hamburger-icon');
      const closeIcon = mobileMenuToggle.querySelector('.close-icon');
      if (hamburgerIcon && closeIcon) {
        hamburgerIcon.style.display = isOpen ? 'none' : 'block';
        closeIcon.style.display = isOpen ? 'block' : 'none';
      }
    }
  }

  function closeMobileMenu() {
    if (topUtilityNav && topUtilityNav.classList.contains('mobile-open')) {
      topUtilityNav.classList.remove('mobile-open');
      if (mobileMenuToggle) {
        mobileMenuToggle.setAttribute('aria-expanded', 'false');
        const hamburgerIcon = mobileMenuToggle.querySelector('.hamburger-icon');
        const closeIcon = mobileMenuToggle.querySelector('.close-icon');
        if (hamburgerIcon && closeIcon) {
          hamburgerIcon.style.display = 'block';
          closeIcon.style.display = 'none';
        }
      }
    }
  }

  if (mobileMenuToggle) {
    mobileMenuToggle.addEventListener('click', toggleMobileMenu);
  }

  document.addEventListener('click', (e) => {
    if (topUtilityNav && topUtilityNav.classList.contains('mobile-open')) {
      if (!topUtilityNav.contains(e.target) && !mobileMenuToggle.contains(e.target)) {
        closeMobileMenu();
      }
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && topUtilityNav && topUtilityNav.classList.contains('mobile-open')) {
      closeMobileMenu();
    }
  });

  // Close mobile menu when a nav link is clicked
  if (topUtilityNav) {
    topUtilityNav.addEventListener('click', (e) => {
      if (e.target.tagName === 'A') {
        closeMobileMenu();
      }
    });
  }

  // --- Ambient Particle Background Generator ---
  // Performance (2026-10-31): 15 large gradient blobs animating forever on a
  // fixed full-screen layer is a classic scroll-jank + battery drain on
  // low-end phones. Create them only where the hardware can afford it:
  // skip on small screens, few-core devices, Data Saver and reduced motion.
  const particleBg = document.getElementById('particle-bg');
  const canAffordParticles = !(window.matchMedia('(max-width: 820px)').matches
    || window.matchMedia('(prefers-reduced-motion: reduce)').matches
    || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4)
    || (navigator.connection && navigator.connection.saveData));
  if (particleBg && canAffordParticles) {
    for (let i = 0; i < 15; i++) {
      const particle = document.createElement('div');
      particle.className = 'particle';
      const size = Math.random() * 80 + 40;
      particle.style.width = `${size}px`;
      particle.style.height = `${size}px`;
      particle.style.left = `${Math.random() * 100}vw`;
      particle.style.top = `${Math.random() * 100}vh`;
      particle.style.animationDelay = `${Math.random() * 6}s`;
      particle.style.animationDuration = `${Math.random() * 8 + 8}s`;
      particleBg.appendChild(particle);
    }
  }

  // --- Animated Stat Counters ---
  const statNumbers = document.querySelectorAll('.stat-number[data-target]');
  if (statNumbers.length > 0 && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const el = entry.target;
          const target = parseInt(el.getAttribute('data-target') || '0', 10);
          if (target > 0) {
            let count = 0;
            const step = Math.ceil(target / 40);
            const timer = setInterval(() => {
              count += step;
              if (count >= target) {
                count = target;
                clearInterval(timer);
              }
              if (target >= 1000000) {
                el.innerText = `${(count / 1000000).toFixed(0)}M+`;
              } else if (target === 100) {
                el.innerText = `${count}%`;
              } else {
                el.innerText = `${count}+`;
              }
            }, 30);
          }
          observer.unobserve(el);
        }
      });
    }, { threshold: 0.5 });

    statNumbers.forEach(num => observer.observe(num));
  }

  // --- Accordion FAQ Section Toggle Logic ---
  const accordionHeaders = document.querySelectorAll('.accordion-header');
  if (accordionHeaders.length > 0) {

    function closeAll() {
      document.querySelectorAll('.accordion-item').forEach(item => {
        item.classList.remove('active');
        const btn = item.querySelector('.accordion-header');
        if (btn) btn.setAttribute('aria-expanded', 'false');
      });
    }

    function openItem(item) {
      item.classList.add('active');
      const btn = item.querySelector('.accordion-header');
      if (btn) btn.setAttribute('aria-expanded', 'true');
    }

    accordionHeaders.forEach(header => {
      // Click handler
      header.addEventListener('click', () => {
        const item = header.parentElement;
        const isActive = item.classList.contains('active');
        closeAll();
        if (!isActive) openItem(item);
      });

      // Keyboard handler — Enter / Space
      header.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          header.click();
        }
      });
    });
  }

  // --- Contact Form Handler ---
  const contactForm = document.getElementById('contact-form');
  if (contactForm) {
    const nameInput = document.getElementById('contact-name');
    const emailInput = document.getElementById('contact-email');
    const subjectInput = document.getElementById('contact-subject');
    const messageInput = document.getElementById('contact-message');
    const submitBtn = document.getElementById('contact-submit-btn');
    const btnText = document.getElementById('contact-btn-text');
    const btnSpinner = document.getElementById('contact-btn-spinner');
    const successDiv = document.getElementById('contact-success');
    const errorDiv = document.getElementById('contact-error');
    const errorText = document.getElementById('contact-error-text');

    function showFieldError(inputId, errorId, message) {
      const input = document.getElementById(inputId);
      const error = document.getElementById(errorId);
      if (input) input.classList.add('error');
      if (error) { error.textContent = message; error.style.display = 'block'; }
    }

    function clearFieldError(inputId, errorId) {
      const input = document.getElementById(inputId);
      const error = document.getElementById(errorId);
      if (input) input.classList.remove('error');
      if (error) { error.textContent = ''; error.style.display = 'none'; }
    }

    function validateEmail(email) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    }

    function validateForm() {
      let valid = true;
      clearFieldError('contact-name', 'name-error');
      clearFieldError('contact-email', 'email-error');
      clearFieldError('contact-subject', 'subject-error');
      clearFieldError('contact-message', 'message-error');

      if (!nameInput.value.trim() || nameInput.value.trim().length < 2) {
        showFieldError('contact-name', 'name-error', 'Name is required (min 2 characters).');
        valid = false;
      }
      if (!emailInput.value.trim() || !validateEmail(emailInput.value.trim())) {
        showFieldError('contact-email', 'email-error', 'A valid email address is required.');
        valid = false;
      }
      if (!subjectInput.value.trim()) {
        showFieldError('contact-subject', 'subject-error', 'Subject is required.');
        valid = false;
      }
      if (!messageInput.value.trim() || messageInput.value.trim().length < 5) {
        showFieldError('contact-message', 'message-error', 'Message is required (min 5 characters).');
        valid = false;
      }
      return valid;
    }

    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!validateForm()) return;

      if (successDiv) successDiv.style.display = 'none';
      if (errorDiv) errorDiv.style.display = 'none';
      if (btnText) btnText.style.display = 'none';
      if (btnSpinner) btnSpinner.style.display = 'inline-flex';
      if (submitBtn) submitBtn.disabled = true;

      try {
        const response = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: nameInput.value.trim(),
            email: emailInput.value.trim(),
            subject: subjectInput.value.trim(),
            message: messageInput.value.trim()
          })
        });

        const data = await response.json();
        if (response.ok && data.success) {
          if (successDiv) successDiv.style.display = 'block';
          trackGA4Event('contact_submit', {
            form_name: 'contact_form'
          });
          contactForm.reset();
        } else {
          if (errorText) errorText.textContent = data.error || 'Failed to send message.';
          if (errorDiv) errorDiv.style.display = 'block';
        }
      } catch (err) {
        if (errorText) errorText.textContent = 'Network error. Please check your connection and try again.';
        if (errorDiv) errorDiv.style.display = 'block';
      } finally {
        if (btnText) btnText.style.display = 'inline';
        if (btnSpinner) btnSpinner.style.display = 'none';
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }
});
