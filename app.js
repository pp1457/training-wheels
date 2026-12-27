(function () {
  "use strict";

  const copyButtons = document.querySelectorAll("[data-copy-target]");
  const copyLive = document.getElementById("copy-live");
  const resetTimers = new WeakMap();

  function selectElementText(el) {
    try {
      const range = document.createRange();
      range.selectNodeContents(el);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (_) {
      // Ignore selection errors
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "0";
    ta.style.left = "0";
    ta.style.opacity = "0";
    ta.style.fontSize = "16px";
    document.body.appendChild(ta);
    ta.focus();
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

  copyButtons.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const targetId = btn.getAttribute("data-copy-target");
      const targetEl = document.getElementById(targetId);
      if (!targetEl) return;

      const text = targetEl.textContent;
      let copied = false;

      if (navigator.clipboard && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(text);
          copied = true;
        } catch (_) {
          copied = fallbackCopy(text);
        }
      } else {
        copied = fallbackCopy(text);
      }

      if (!copied) {
        selectElementText(targetEl);
      }

      if (resetTimers.has(btn)) {
        clearTimeout(resetTimers.get(btn));
      }

      btn.textContent = copied ? "已複製" : "已全選請複製";
      btn.classList.toggle("is-copied", copied);
      if (copyLive) {
        copyLive.textContent = copied ? "指令已複製" : "自動複製失敗，已選取文字請手動複製";
      }

      const timeoutId = setTimeout(() => {
        btn.textContent = "複製指令";
        btn.classList.remove("is-copied");
        resetTimers.delete(btn);
      }, 2000);
      resetTimers.set(btn, timeoutId);
    });
  });
})();
