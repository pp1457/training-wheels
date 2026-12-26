(function () {
  "use strict";

  const DURATION_MS = 90000;
  const BAR_COUNT = 28;

  const COLOR_BASELINE = "#E4E1D6";
  const COLOR_ACCENT = "#2F5D50";

  const SAMPLES = {
    bio: {
      transcript:
        "「光合作用分兩步。光反應在葉綠體照光，把水分解出氧氣跟 ATP。碳反應不用照光，所以是晚上把二氧化碳做成葡萄糖，而且溫度越高反應越快。」",
      blindspot:
        "你把碳反應講成「晚上才做」了。它雖然不直接照光，但要吃光反應剛做好的 ATP 跟 NADPH；一沒光就斷料，所以白天有光才會一直跑。",
      exception:
        "課本右下角那張溫度曲線圖你沒提：碳反應靠酵素幫忙，超過 40°C 酵素就壞了。如果題目把溫度從 35°C 拉到 55°C，固碳速率會變快還是直接掉下來？"
    },
    phys: {
      transcript:
        "「動量守恆就是兩個東西互撞時，撞前 mv 加起來一定等於撞後 mv 加起來。不管怎麼撞或半路爆炸，直接列 m₁v₁ + m₂v₂ 就會對。」",
      blindspot:
        "你漏掉成立條件：「系統不受外力，或外力剛好抵銷」。要是滑塊在粗糙桌面上慢慢磨過去互撞，動量根本不會守恆。",
      exception:
        "段考很愛考「只有一邊守恆」：砲彈飛到最高點炸開時，上下方向有重力拉著，只有水平方向動量守恆。如果改成斜向飛到一半炸開，鉛直方向能列動量守恆嗎？"
    }
  };

  const REVIEW_PROMPT = [
    "我剛讀完四頁課本，把書蓋起來講了 90 秒。",
    "等一下我會傳課本照片，還有我剛講的內容（音檔或文字）。",
    "不用幫我整理長篇筆記，只告訴我兩件事就好：",
    "1. 抓出 1 個我講錯或漏掉的關鍵前提。",
    "2. 挑 1 個課本裡段考很愛考的圖表細節或例外直接問我，先別給答案。"
  ].join("\n");

  // -----------------------------
  // DOM References
  // -----------------------------
  const heroCta = document.getElementById("hero-cta");
  const recorderCard = document.getElementById("recorder-card");
  const recStatus = document.getElementById("rec-status");
  const recTimer = document.getElementById("rec-timer");
  const waveformCanvas = document.getElementById("waveform-canvas");
  const btnRecord = document.getElementById("btn-record");
  const recAfter = document.getElementById("rec-after");
  const recAudio = document.getElementById("rec-audio");
  const btnPlay = document.getElementById("btn-play");
  const btnDownload = document.getElementById("btn-download");
  const btnCopyPrompt = document.getElementById("btn-copy-prompt");
  const btnReset = document.getElementById("btn-reset");
  const recHint = document.getElementById("rec-hint");

  const sampleTranscript = document.getElementById("sample-transcript");
  const sampleBlindspot = document.getElementById("sample-blindspot");
  const sampleException = document.getElementById("sample-exception");
  const subjectTabs = document.querySelectorAll(".subject-tab");

  // -----------------------------
  // Canvas Waveform Setup
  // -----------------------------
  const ctx = waveformCanvas.getContext("2d");
  const barHeights = new Array(BAR_COUNT).fill(0.14);
  let canvasWidth = 320;
  let canvasHeight = 44;

  function resizeCanvas() {
    const rect = waveformCanvas.getBoundingClientRect();
    const width = Math.max(180, Math.round(rect.width || 320));
    const height = Math.round(rect.height || 44);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvasWidth = width;
    canvasHeight = height;
    waveformCanvas.width = Math.round(width * dpr);
    waveformCanvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBars(0, false);
  }

  function drawBars(progress01, active) {
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    const gap = 4;
    const totalGap = gap * (BAR_COUNT - 1);
    const barWidth = Math.max(2, (canvasWidth - totalGap) / BAR_COUNT);
    const maxH = canvasHeight - 4;

    for (let i = 0; i < BAR_COUNT; i += 1) {
      const x = i * (barWidth + gap);
      const ratio = Math.max(0.12, Math.min(1, barHeights[i]));
      const h = Math.max(4, ratio * maxH);
      const y = (canvasHeight - h) / 2;

      if (active) {
        const isLit = timerOnlyMode ? i / BAR_COUNT <= progress01 : true;
        ctx.fillStyle = isLit ? COLOR_ACCENT : COLOR_BASELINE;
      } else {
        ctx.fillStyle = COLOR_BASELINE;
      }

      ctx.beginPath();
      if (typeof ctx.roundRect === "function") {
        ctx.roundRect(x, y, barWidth, h, 2);
      } else {
        ctx.rect(x, y, barWidth, h);
      }
      ctx.fill();
    }
  }

  // -----------------------------
  // Recorder & 90s Timer State
  // -----------------------------
  let isRecording = false;
  let timerOnlyMode = false;
  let endTimeMs = 0;
  let rafId = null;

  let mediaStream = null;
  let mediaRecorder = null;
  let recordedChunks = [];
  let audioUrl = null;
  let audioCtx = null;
  let analyser = null;
  let frequencyData = null;

  function formatTime(ms) {
    const clamped = Math.max(0, Math.ceil(ms / 1000));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function pickMimeType() {
    if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) {
      return "";
    }
    const candidates = [
      "audio/webm;codecs=opus",
      "audio/webm",
      "audio/mp4"
    ];
    for (let i = 0; i < candidates.length; i += 1) {
      if (MediaRecorder.isTypeSupported(candidates[i])) {
        return candidates[i];
      }
    }
    return "";
  }

  function cleanupMediaTracks() {
    if (mediaStream) {
      mediaStream.getTracks().forEach((track) => track.stop());
      mediaStream = null;
    }
    if (audioCtx) {
      try {
        audioCtx.close();
      } catch (_) {
        // Ignore close errors
      }
      audioCtx = null;
      analyser = null;
      frequencyData = null;
    }
  }

  function revokeAudioUrl() {
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      audioUrl = null;
    }
    recAudio.removeAttribute("src");
    recAudio.load();
    btnDownload.hidden = true;
    btnDownload.removeAttribute("href");
    btnPlay.hidden = true;
  }

  function stopAnimationLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function finishSession(autoEnded) {
    if (!isRecording) return;
    isRecording = false;
    stopAnimationLoop();
    recorderCard.classList.remove("is-recording");
    btnRecord.textContent = "再講一次";
    recTimer.textContent = autoEnded ? "00:00" : recTimer.textContent;

    if (mediaRecorder && mediaRecorder.state !== "inactive") {
      try {
        mediaRecorder.stop();
      } catch (_) {
        cleanupMediaTracks();
      }
    } else {
      cleanupMediaTracks();
    }

    for (let i = 0; i < BAR_COUNT; i += 1) {
      barHeights[i] = 0.14;
    }
    drawBars(0, false);

    if (timerOnlyMode) {
      recStatus.textContent = autoEnded
        ? "時間到，翻開課本對答案吧"
        : "停好了，翻開課本對答案吧";
      btnPlay.hidden = true;
      btnDownload.hidden = true;
    } else {
      recStatus.textContent = autoEnded
        ? "時間到，重聽看看剛剛哪裡卡關"
        : "停好了，重聽看看剛剛哪裡卡關";
      btnPlay.hidden = false;
    }

    recHint.textContent = "";
    recAfter.hidden = false;
  }

  function tick() {
    if (!isRecording) return;
    const now = Date.now();
    const remaining = endTimeMs - now;

    if (remaining <= 0) {
      finishSession(true);
      return;
    }

    const progress01 = 1 - remaining / DURATION_MS;
    recTimer.textContent = formatTime(remaining);

    if (analyser && frequencyData) {
      analyser.getByteFrequencyData(frequencyData);
      for (let i = 0; i < BAR_COUNT; i += 1) {
        const idx = Math.floor((i / BAR_COUNT) * Math.min(frequencyData.length, BAR_COUNT));
        const target = 0.14 + (frequencyData[idx] / 255) * 0.86;
        barHeights[i] = barHeights[i] * 0.7 + target * 0.3;
      }
    } else {
      const t = now / 320;
      for (let i = 0; i < BAR_COUNT; i += 1) {
        const wave = 0.18 + 0.18 * Math.abs(Math.sin(t + i * 0.35));
        barHeights[i] = i / BAR_COUNT <= progress01 ? wave + 0.14 : 0.14;
      }
    }

    drawBars(progress01, true);
    rafId = requestAnimationFrame(tick);
  }

  async function startSession() {
    if (isRecording) return;

    recAudio.pause();
    btnPlay.textContent = "重聽錄音";
    revokeAudioUrl();
    recordedChunks = [];
    recAfter.hidden = true;
    recHint.textContent = "";
    timerOnlyMode = false;

    const canRecord =
      Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) &&
      typeof MediaRecorder !== "undefined";

    if (canRecord) {
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });

        const mimeType = pickMimeType();
        mediaRecorder = mimeType
          ? new MediaRecorder(mediaStream, { mimeType })
          : new MediaRecorder(mediaStream);

        mediaRecorder.addEventListener("dataavailable", (event) => {
          if (event.data && event.data.size > 0) {
            recordedChunks.push(event.data);
          }
        });

        mediaRecorder.addEventListener("stop", () => {
          const finalType = (mediaRecorder && mediaRecorder.mimeType) || "audio/webm";
          cleanupMediaTracks();
          if (recordedChunks.length > 0) {
            const blob = new Blob(recordedChunks, { type: finalType });
            audioUrl = URL.createObjectURL(blob);
            recAudio.src = audioUrl;
            btnPlay.hidden = false;
            btnDownload.href = audioUrl;
            btnDownload.download = finalType.includes("mp4")
              ? "blind-recall-90s.m4a"
              : "blind-recall-90s.webm";
            btnDownload.hidden = false;
          }
        });

        try {
          const AudioContextClass = window.AudioContext || window.webkitAudioContext;
          if (AudioContextClass) {
            audioCtx = new AudioContextClass();
            const source = audioCtx.createMediaStreamSource(mediaStream);
            analyser = audioCtx.createAnalyser();
            analyser.fftSize = 64;
            source.connect(analyser);
            frequencyData = new Uint8Array(analyser.frequencyBinCount);
          }
        } catch (_) {
          analyser = null;
          frequencyData = null;
        }

        mediaRecorder.start();
        recStatus.textContent = "錄音中，像教同學一樣講出來";
      } catch (_) {
        cleanupMediaTracks();
        timerOnlyMode = true;
        recStatus.textContent = "沒開麥克風，直接計時 90 秒";
      }
    } else {
      timerOnlyMode = true;
      recStatus.textContent = "沒開麥克風，直接計時 90 秒";
    }

    isRecording = true;
    endTimeMs = Date.now() + DURATION_MS;
    recTimer.textContent = "01:30";
    recorderCard.classList.add("is-recording");
    btnRecord.textContent = "講完了，停";
    rafId = requestAnimationFrame(tick);
  }

  function resetSession() {
    if (isRecording) {
      isRecording = false;
      stopAnimationLoop();
      if (mediaRecorder && mediaRecorder.state !== "inactive") {
        try {
          mediaRecorder.stop();
        } catch (_) {
          cleanupMediaTracks();
        }
      } else {
        cleanupMediaTracks();
      }
    }
    recAudio.pause();
    btnPlay.textContent = "重聽錄音";
    revokeAudioUrl();
    timerOnlyMode = false;
    recorderCard.classList.remove("is-recording");
    recTimer.textContent = "01:30";
    recStatus.textContent = "先把課本蓋上，準備好就開始";
    btnRecord.textContent = "開始錄音";
    recAfter.hidden = true;
    recHint.textContent = "";
    for (let i = 0; i < BAR_COUNT; i += 1) {
      barHeights[i] = 0.14;
    }
    drawBars(0, false);
  }

  heroCta.addEventListener("click", () => {
    const rect = recorderCard.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > window.innerHeight) {
      recorderCard.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (!isRecording) {
      startSession();
    } else {
      btnRecord.focus();
    }
  });

  btnRecord.addEventListener("click", () => {
    if (isRecording) {
      finishSession(false);
    } else {
      startSession();
    }
  });

  btnPlay.addEventListener("click", () => {
    if (!audioUrl) return;
    if (recAudio.paused) {
      recAudio.play().catch(() => {
        recHint.textContent = "瀏覽器播不了音檔，點旁邊存成音檔就能聽。";
      });
      btnPlay.textContent = "暫停";
    } else {
      recAudio.pause();
      btnPlay.textContent = "重聽錄音";
    }
  });

  recAudio.addEventListener("ended", () => {
    btnPlay.textContent = "重聽錄音";
  });

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (_) {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  btnCopyPrompt.addEventListener("click", async () => {
    let copied = false;
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(REVIEW_PROMPT);
        copied = true;
      } catch (_) {
        copied = fallbackCopy(REVIEW_PROMPT);
      }
    } else {
      copied = fallbackCopy(REVIEW_PROMPT);
    }
    recHint.textContent = copied
      ? "指令複製好了。貼到 ChatGPT 或 Gemini，再傳課本照片就行。"
      : "瀏覽器擋住自動複製，請手動複製。";
  });

  btnReset.addEventListener("click", resetSession);

  // -----------------------------
  // Subject Comparison Switcher
  // -----------------------------
  function renderSample(key) {
    const sample = SAMPLES[key];
    if (!sample) return;
    sampleTranscript.textContent = sample.transcript;
    sampleBlindspot.textContent = sample.blindspot;
    sampleException.textContent = sample.exception;

    subjectTabs.forEach((tab) => {
      const active = tab.getAttribute("data-sample") === key;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });
  }

  subjectTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      renderSample(tab.getAttribute("data-sample"));
    });
  });

  renderSample("bio");
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
})();
