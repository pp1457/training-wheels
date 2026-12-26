(function () {
  "use strict";

  // -----------------------------
  // Data: Mode Steps & Self-Audit
  // -----------------------------
  const MODE_DATA = {
    concept: {
      steps: [
        {
          title: "讀 2～3 頁（不抄粗體字）",
          body: "正常看講義，別邊看邊抄字以免變成視覺尋寶。讀完先停 15 秒深呼吸清空短期殘影。"
        },
        {
          title: "蓋上書，黑筆輸出 90 秒",
          body: "只看小節大標題，機制畫「帶條件箭頭」、對比畫「十字表」。真想不起來的斷層先猜一下，還是卡住就標 [?]。"
        },
        {
          title: "翻開書，紅筆 ❌ / ★ 抓漏",
          body: "對照下面 3 問自己抓漏；考前複習時把格子遮住，只針對紅字在廢紙上重默一次（別只用眼睛看紅字）。"
        }
      ],
      checks: [
        "每條箭頭上都寫清楚「成立條件／動詞」了嗎？（不是只畫一條空箭頭）",
        "這 2～3 頁的角落圖表橫縱軸、比較表或「例外情況」，我有寫出來嗎？",
        "我有把高信心寫錯的地方標成 ❌、漏掉的補成 ★ 嗎？"
      ]
    },
    stem: {
      steps: [
        {
          title: "打開看「範例」，圈出觸發詞",
          body: "看懂詳解每一步是被題目哪幾個字觸發的（例如「光滑→f=0」「恰脫離→N=0」）。"
        },
        {
          title: "遮住範例，黑筆算「類題」到底",
          body: "畫簡圖列條件、列主式，並親手化簡算到最後答案（檢查會不會 0=0 少列式、正負號與單位對不對）。卡死超過 90 秒才拉開看第一行，並立刻換紅筆標 ★ 算完。"
        },
        {
          title: "紅筆寫一句「改條件變形」",
          body: "問自己「如果題目把某個條件改掉，剛剛哪一條式子會失效？」寫在旁邊。"
        }
      ],
      checks: [
        "我有確實算出最後的簡化式或數字，確認沒有少列條件、正負號或單位出錯嗎？",
        "哪一句中文題幹觸發了哪條公式，我有用紅筆圈出來嗎？",
        "我有自己寫出一句「如果條件 X 改掉，哪一條式子要改」嗎？"
      ]
    }
  };

  // -----------------------------
  // Data: Dynamic AI Prompts
  // -----------------------------
  const PROMPTS = {
    concept: {
      lv1: `你現在是我的「短期讀書輔助輪教練（Lv.1 新手期）」。
這張照片裡有我剛畫的【手寫筆記（黑筆是闔書盲測，❌/★ 或紅筆是卡關標記）】和旁邊對應的【講義頁面】。

請嚴格遵守以下規則，回覆盡量精簡不廢話（120 字內）：
1. 第一行固定寫「【讀圖確認】」，用 1～2 句簡短列出你看到我的黑筆重點／箭頭方向與 [?] 標記，並加一句：「如果有看錯你的字或箭頭方向，請直接糾正我！」（避免你看錯誤導我）。
2. 指路不給答案：找出我漏掉的關鍵前提條件、或跟講義相反的因果，只告訴我該看講義照片的「哪個標題／哪張圖表／哪個角落」，叫我自己翻看並用紅筆補上 ★。絕不要直接幫我寫完整摘要！
3. 段考級突襲 1 題：針對講義角落的圖表座標軸、專有名詞陷阱或例外情況，出 1 題短問句考我。`,

      lv2: `你現在是我的「短期讀書輔助輪教練（Lv.2 轉移期）」。
照片裡有【我的手寫筆記（黑筆＝闔書盲測，紅筆 ❌/★＝我自己先翻書自檢抓出來的漏）】和旁邊的【講義頁面】。

這階段我要練習「自己抓漏的雷達」，請嚴格遵守以下規則（120 字內）：
1. 第一行固定寫「【讀圖確認】」，簡短列出你辨識到的黑筆架構與我用 ❌/★ 自己補上的紅筆內容，並提醒我：「若辨識有誤請糾正我」。
2. 評分我的自檢雷達：肯定我已經自己抓對的漏洞，再指出講義裡「我連自檢都沒注意到的 1 個盲點或圖表例外」（只指路，不幫我寫答案）。
3. 最後問我 1 題：如果這一小節要考成段考陷阱題，你會考我哪個容易搞混的條件？`,

      lv3: `你現在是我的「短期讀書輔助輪教練（Lv.3 畢業路考）」。
我已經離線把這一整章的四格紙全部完成，並自己用紅筆 ❌/★ 做完自檢了（如照片）。

請不要重複摘要或幫我重寫筆記：
1. 第一行固定寫「【讀圖確認】」，列出你看到的 4 個小節主題（若字太小看不清請直接問我，不要硬猜）。
2. 直接考我 3 題「跨小節綜合陷阱題」（專門考不同小節之間的因果混淆、圖表判讀或邊界條件例外），一次列完等我回答，不要先給解答。
3. 等我作答完再給我簡短講評，判斷我這一章能不能順利「拆掉輔助輪畢業」。`
    },

    stem: {
      lv1: `你現在是我的「數理化讀書輔助輪教練（Lv.1 新手期）」。
這張照片裡有【講義的範例／類題】以及【我遮住範例自己算的類題手寫過程】（紅筆 ❌/★ 是我卡住或改寫的地方）。

請嚴格遵守以下規則（120 字內）：
1. 第一行固定寫「【讀圖確認】」，列出你讀到的我的已知條件與最後列的方程式（注意：不要因為我手機斜拍就挑剔手繪力圖或幾何圖的精準角度！），並提醒「若符號或正負號看錯請告訴我」。
2. 抓破洞不給詳解：檢查我有沒有漏掉隱含條件、少列方程式、單位換算或化簡時的符號漏洞；只點出「卡在哪一步／哪個中文條件沒翻成式子」，叫我自己重看並用紅筆補 ★。
3. 條件變形突襲 1 題：把這題的某一個關鍵條件改掉（例如光滑改粗糙、等速改加速、限量試劑換另一邊），問我「原本列的哪一條式子會失效、要怎麼改？」（不用叫我算出最終數字）。`,

      lv2: `你現在是我的「數理化讀書輔助輪教練（Lv.2 轉移期）」。
照片裡有【講義題目】和【我的類題完整算式】，旁邊紅筆 ★ 是我自己寫的「改條件變形」與自檢。

請嚴格遵守以下規則（120 字內）：
1. 第一行固定寫「【讀圖確認】」，簡短複述我的關鍵列式、最後答案與我自己寫的那句「改條件變形」（不要挑剔斜拍的圖形角度，看錯符號請叫我糾正）。
2. 檢查我的雷達：先確認我的計算結果與單位有沒有盲點；接著重點評分我寫的那句「改條件變形」有沒有抓到這題的核心命門。
3. 如果我的變形太表面，給一個更狠的段考變形追問（只問哪條式子要改，不給答案）。`,

      lv3: `你現在是我的「數理化讀書輔助輪教練（Lv.3 畢業路考）」。
這張照片是我離線完成這一整章 4 個小節的 A4 四格算題紀錄。

請不要重講基本觀念或給長篇詳解：
1. 第一行固定寫「【讀圖確認】」，簡短列出你看到我練了哪幾個題型（若看不清請直接問我，不要硬猜）。
2. 直接出 3 題「跨小節變形陷阱題」考我（只要我說出「圖怎麼畫／第一條關鍵式怎麼列／哪個條件要注意」就好），等我回答後再講評。`
    }
  };

  // -----------------------------
  // 1. Demo Tab Switcher
  // -----------------------------
  const tabButtons = document.querySelectorAll(".tab-btn");
  const tabPanels = document.querySelectorAll(".tab-panel");

  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-tab");
      tabButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      tabPanels.forEach((panel) => {
        const isMatch = panel.id === `panel-${target}`;
        panel.classList.toggle("is-active", isMatch);
        panel.hidden = !isMatch;
      });
    });
  });

  // -----------------------------
  // 2. Challenge Mode & Checklist
  // -----------------------------
  const modeButtons = document.querySelectorAll(".mode-btn");
  const stepsList = document.getElementById("steps-list");
  const checklistItems = document.getElementById("checklist-items");
  const btnResetChecks = document.getElementById("btn-reset-checks");
  let currentMode = "concept";

  function renderMode(mode) {
    currentMode = mode;
    const data = MODE_DATA[mode];

    stepsList.innerHTML = "";
    data.steps.forEach((step, idx) => {
      const li = document.createElement("li");
      li.className = "step-card";
      li.innerHTML = `
        <span class="step-num">${idx + 1}</span>
        <h3>${step.title}</h3>
        <p>${step.body}</p>
      `;
      stepsList.appendChild(li);
    });

    checklistItems.innerHTML = "";
    data.checks.forEach((text, idx) => {
      const label = document.createElement("label");
      label.className = "check-row";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.id = `check-${mode}-${idx}`;
      input.addEventListener("change", () => {
        label.classList.toggle("is-checked", input.checked);
      });
      const span = document.createElement("span");
      span.textContent = text;
      label.appendChild(input);
      label.appendChild(span);
      checklistItems.appendChild(label);
    });

    modeButtons.forEach((btn) => {
      const active = btn.getAttribute("data-mode") === mode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  modeButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      renderMode(btn.getAttribute("data-mode"));
    });
  });

  btnResetChecks.addEventListener("click", () => {
    renderMode(currentMode);
  });

  renderMode("concept");

  // -----------------------------
  // 3. Embedded Focus Timer
  // -----------------------------
  const timerPhaseEl = document.getElementById("timer-phase");
  const timerDisplayEl = document.getElementById("timer-display");
  const timerBarFill = document.getElementById("timer-bar-fill");
  const timerMute = document.getElementById("timer-mute");
  const btnStartFull = document.getElementById("btn-start-full");
  const btnStart90 = document.getElementById("btn-start-90");
  const btnPause = document.getElementById("btn-pause");
  const btnReset = document.getElementById("btn-reset");

  let audioCtx = null;
  let wakeLock = null;
  let rafId = null;
  let timerState = {
    running: false,
    paused: false,
    phase: "idle", // "idle" | "buffer" | "recall" | "done"
    hasBuffer: true,
    totalMs: 105000,
    phaseDurationMs: 15000,
    remainingMs: 105000,
    endTimeMs: 0
  };

  function formatTime(ms) {
    const clamped = Math.max(0, Math.ceil(ms / 1000));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function playChime(freq, durationSec) {
    if (timerMute.checked) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      if (!audioCtx) audioCtx = new AudioContextClass();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.14, audioCtx.currentTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + durationSec);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + durationSec + 0.02);
    } catch (_) {
      // Ignore audio restrictions silently
    }
  }

  async function requestWakeLock() {
    try {
      if ("wakeLock" in navigator && !wakeLock) {
        wakeLock = await navigator.wakeLock.request("screen");
        wakeLock.addEventListener("release", () => {
          wakeLock = null;
        });
      }
    } catch (_) {
      // Safe no-op on unsupported browsers/WebViews
    }
  }

  function releaseWakeLock() {
    try {
      if (wakeLock) {
        wakeLock.release();
        wakeLock = null;
      }
    } catch (_) {
      wakeLock = null;
    }
  }

  function updateBar(progress01, phase) {
    timerBarFill.style.width = `${Math.min(100, Math.max(0, progress01 * 100))}%`;
    timerBarFill.classList.toggle("is-buffer", phase === "buffer");
    timerBarFill.classList.toggle("is-recall", phase === "recall");
  }

  function stopLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function startRecallPhase() {
    timerState.phase = "recall";
    timerState.phaseDurationMs = 90000;
    timerState.remainingMs = 90000;
    timerState.endTimeMs = Date.now() + 90000;
    timerPhaseEl.textContent = "黑筆盲測中！卡住先猜，真的忘了標 [?]";
    playChime(660, 0.35);
  }

  function finishTimer() {
    stopLoop();
    timerState.running = false;
    timerState.paused = false;
    timerState.phase = "done";
    timerState.remainingMs = 0;
    timerDisplayEl.textContent = "00:00";
    timerPhaseEl.textContent = "時間到！翻開書，拿紅筆用 ❌ / ★ 抓漏吧。";
    updateBar(1, "recall");
    btnPause.disabled = true;
    btnPause.textContent = "暫停";
    playChime(880, 0.55);
    releaseWakeLock();
  }

  function tick() {
    if (!timerState.running || timerState.paused) return;
    const now = Date.now();
    const left = timerState.endTimeMs - now;

    if (left <= 0) {
      if (timerState.phase === "buffer") {
        startRecallPhase();
      } else {
        finishTimer();
        return;
      }
    } else {
      timerState.remainingMs = left;
    }

    timerDisplayEl.textContent = formatTime(timerState.remainingMs);
    const phaseElapsed = timerState.phaseDurationMs - timerState.remainingMs;
    updateBar(phaseElapsed / timerState.phaseDurationMs, timerState.phase);
    rafId = requestAnimationFrame(tick);
  }

  function startTimer(withBuffer) {
    stopLoop();
    timerState.running = true;
    timerState.paused = false;
    timerState.hasBuffer = withBuffer;
    btnPause.disabled = false;
    btnPause.textContent = "暫停";
    requestWakeLock();

    if (withBuffer) {
      timerState.phase = "buffer";
      timerState.totalMs = 105000;
      timerState.phaseDurationMs = 15000;
      timerState.remainingMs = 15000;
      timerState.endTimeMs = Date.now() + 15000;
      timerDisplayEl.textContent = formatTime(15000);
      timerPhaseEl.textContent = "深呼吸沉澱中，先把書蓋上…";
      updateBar(0, "buffer");
      playChime(440, 0.25);
    } else {
      startRecallPhase();
      timerDisplayEl.textContent = formatTime(90000);
      updateBar(0, "recall");
    }

    rafId = requestAnimationFrame(tick);
  }

  btnStartFull.addEventListener("click", () => startTimer(true));
  btnStart90.addEventListener("click", () => startTimer(false));

  btnPause.addEventListener("click", () => {
    if (!timerState.running) return;
    if (!timerState.paused) {
      timerState.paused = true;
      timerState.remainingMs = Math.max(0, timerState.endTimeMs - Date.now());
      stopLoop();
      btnPause.textContent = "繼續";
      timerPhaseEl.textContent = "已暫停";
      releaseWakeLock();
    } else {
      timerState.paused = false;
      timerState.endTimeMs = Date.now() + timerState.remainingMs;
      btnPause.textContent = "暫停";
      timerPhaseEl.textContent =
        timerState.phase === "buffer"
          ? "深呼吸沉澱中，先把書蓋上…"
          : "黑筆盲測中！卡住先猜，真的忘了標 [?]";
      requestWakeLock();
      rafId = requestAnimationFrame(tick);
    }
  });

  btnReset.addEventListener("click", () => {
    stopLoop();
    releaseWakeLock();
    timerState = {
      running: false,
      paused: false,
      phase: "idle",
      hasBuffer: true,
      totalMs: 105000,
      phaseDurationMs: 15000,
      remainingMs: 105000,
      endTimeMs: 0
    };
    timerDisplayEl.textContent = "01:45";
    timerPhaseEl.textContent = "準備好就把書放在手邊，按下去開始。";
    updateBar(0, "idle");
    btnPause.disabled = true;
    btnPause.textContent = "暫停";
  });

  // -----------------------------
  // 4. AI Prompt Builder & Copy
  // -----------------------------
  const subjectPills = document.querySelectorAll("[data-prompt-subject]");
  const levelPills = document.querySelectorAll("[data-prompt-level]");
  const promptOutput = document.getElementById("prompt-output");
  const btnCopyPrompt = document.getElementById("btn-copy-prompt");
  const copyFeedback = document.getElementById("copy-feedback");

  let promptSubject = "concept";
  let promptLevel = "lv1";

  function renderPrompt() {
    promptOutput.textContent = PROMPTS[promptSubject][promptLevel];
    copyFeedback.textContent = "";
  }

  subjectPills.forEach((btn) => {
    btn.addEventListener("click", () => {
      promptSubject = btn.getAttribute("data-prompt-subject");
      subjectPills.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      renderPrompt();
    });
  });

  levelPills.forEach((btn) => {
    btn.addEventListener("click", () => {
      promptLevel = btn.getAttribute("data-prompt-level");
      levelPills.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      renderPrompt();
    });
  });

  function fallbackCopyText(text) {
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
    const text = promptOutput.textContent;
    let copied = false;

    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch (_) {
        copied = fallbackCopyText(text);
      }
    } else {
      copied = fallbackCopyText(text);
    }

    if (copied) {
      copyFeedback.textContent = "已複製！打開 ChatGPT 或 Gemini 貼上並傳 1 張同框照即可";
    } else {
      copyFeedback.textContent = "這支手機瀏覽器擋住自動複製了，請直接長按上方黑框文字複製。";
    }
  });

  renderPrompt();

  // -----------------------------
  // 5. Print A4 Worksheet
  // -----------------------------
  const btnPrintSheet = document.getElementById("btn-print-sheet");
  btnPrintSheet.addEventListener("click", () => {
    window.print();
  });
})();
