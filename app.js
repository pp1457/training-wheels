(function () {
  "use strict";

  const DURATION_MS = 90000;
  const BAR_COUNT = 28;

  const COLOR_BASELINE = "#E4E1D6";
  const COLOR_ACCENT = "#2F5D50";

  const SAMPLES = {
    bio: {
      transcript:
        "「這一節講光合作用分兩步，光反應在葉綠體照光把水分解產生氧氣跟 ATP；再來碳反應不用照光，所以在晚上把二氧化碳合成葡萄糖，而且溫度越高反應就會越快。」",
      blindspot:
        "你把碳反應講成「在晚上進行」了。它雖然不直接照光，但必須消耗光反應剛做好的 ATP 與 NADPH，沒有光就斷料，所以白天有光時才會持續運作。",
      exception:
        "課本右下角的溫度曲線圖沒提到：碳反應靠酵素催化，超過約 40°C 酵素會變性失活。如果考題問「把溫度從 35°C 拉高到 55°C 產氧與固碳速率怎麼變」，答案是驟降而不是變快。"
    },
    phys: {
      transcript:
        "「動量守恆就是兩個東西撞在一起的時候，撞之前的總動量 mv 加起來，一定會等於撞完之後的總動量。不管怎麼撞、有沒有爆炸，只要列 m₁v₁ + m₂v₂ 就會對。」",
      blindspot:
        "漏了最重要的成立前提：「系統所受外力總和為零」。如果滑塊在粗糙桌面上慢慢滑撞、或撞擊過程有外力持續推它，總動量就不會守恆。",
      exception:
        "段考很愛考「單一方向守恆」的例外：例如砲彈在空中最高點水平炸開，鉛直方向有重力（外力不為零），只有「水平方向」動量守恆。遇到斜向拋射爆炸題還會一樣嗎？"
    }
  };

  const REVIEW_PROMPT = [
    "請當我的讀書對答案夥伴。我剛剛把課本蓋起來，用 90 秒口述了這四頁的重點。",
    "等一下我會附上課本頁面照片和我的口述內容（或逐字稿）。",
    "請不要幫我寫整篇摘要，只回我這兩件事：",
    "1. 抓出 1 個最關鍵的觀念盲點（或我漏掉的成立前提）。",
    "2. 補上 1 題段考常考的例外或圖表陷阱，直接問我先不要給答案。"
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
    btnRecord.textContent = "再錄一次 90 秒";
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
        ? "時間到，翻開課本對照剛剛漏掉的地方"
        : "已停止計時，翻開課本對照看看";
      btnPlay.hidden = true;
      btnDownload.hidden = true;
    } else {
      recStatus.textContent = autoEnded
        ? "90 秒到，重聽剛剛卡住的地方吧"
        : "已停止錄音，重聽剛剛卡住的地方吧";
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
    btnPlay.textContent = "重聽剛剛講的";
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
        recStatus.textContent = "錄音中，照自己的話講就好";
      } catch (_) {
        cleanupMediaTracks();
        timerOnlyMode = true;
        recStatus.textContent = "未開啟麥克風・90 秒盲測計時中";
      }
    } else {
      timerOnlyMode = true;
      recStatus.textContent = "未開啟麥克風・90 秒盲測計時中";
    }

    isRecording = true;
    endTimeMs = Date.now() + DURATION_MS;
    recTimer.textContent = "01:30";
    recorderCard.classList.add("is-recording");
    btnRecord.textContent = "先講到這裡，停止";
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
    btnPlay.textContent = "重聽剛剛講的";
    revokeAudioUrl();
    timerOnlyMode = false;
    recorderCard.classList.remove("is-recording");
    recTimer.textContent = "01:30";
    recStatus.textContent = "先把課本蓋上，準備好再按";
    btnRecord.textContent = "按下開始錄音";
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
        recHint.textContent = "瀏覽器暫時無法播放音檔，可以點旁邊下載來聽。";
      });
      btnPlay.textContent = "暫停播放";
    } else {
      recAudio.pause();
      btnPlay.textContent = "重聽剛剛講的";
    }
  });

  recAudio.addEventListener("ended", () => {
    btnPlay.textContent = "重聽剛剛講的";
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
      ? "已複製批改指令，打開 ChatGPT 或 Gemini 貼上並附上課本頁面即可。"
      : "無法自動複製，請改用長按選取文字。";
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
