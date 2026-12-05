const state = {
  currentStep: 1,
  alias: "CorujaAtenta",
  selectedType: "pix_transferencia",
  minutesAgo: 20,
  screenshotFile: null,
  analysis: null,
  relation: "filho(a)",
  storyFilterMatch: true,
  previousStepBeforeStories: 1,
};

const el = (id) => document.getElementById(id);

function showToast(message) {
  const toast = el("toast");
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.hidden = true;
  }, 3200);
}

function stopSpeaking() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  const btn = el("btnSpeakScreen");
  btn.classList.remove("is-speaking");
  btn.textContent = "🔊 Ouvir esta tela";
}

function speakText(text) {
  if (!("speechSynthesis" in window)) {
    showToast("Seu navegador não tem leitura por voz.");
    return;
  }
  if (window.speechSynthesis.speaking) {
    stopSpeaking();
    return;
  }
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "pt-BR";
  utterance.rate = 0.92;
  utterance.pitch = 1.0;

  const btn = el("btnSpeakScreen");
  btn.classList.add("is-speaking");
  btn.textContent = "⏹️ Parar voz";
  utterance.onend = stopSpeaking;
  utterance.onerror = stopSpeaking;

  window.speechSynthesis.speak(utterance);
}

function getScreenNarrationText() {
  const active = el(`step-${state.currentStep}`);
  if (!active) return "";
  return active.innerText.replace(/\s+/g, " ").trim();
}

function updateBottomTabs(stepNumber) {
  const activeTab =
    stepNumber === 1
      ? "home"
      : stepNumber === 2 || stepNumber === 3
        ? "rescue"
        : stepNumber === 4
          ? "help"
          : "stories";

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.tab === activeTab);
  });
}

function goToStep(stepNumber) {
  stopSpeaking();
  state.currentStep = stepNumber;

  document.querySelectorAll(".step-card").forEach((section) => {
    section.hidden = Number(section.dataset.step) !== stepNumber;
  });

  const progressWrap = el("progressWrap");
  if (stepNumber === 1) {
    progressWrap.hidden = true;
  } else {
    progressWrap.hidden = false;
    el("progressLabel").textContent = `Passo ${stepNumber} de 5`;
    el("progressFill").style.width = `${stepNumber * 20}%`;
  }
  updateBottomTabs(stepNumber);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function initAnonymousSession() {
  try {
    const res = await fetch("/api/session", { method: "POST" });
    const data = await res.json();
    if (data.alias) {
      state.alias = data.alias;
      el("aliasBadge").textContent = `Você está segura e anônima como: ${data.alias}`;
      el("storyAliasPreview").textContent = data.alias;
    }
  } catch {
    el("aliasBadge").textContent = `Modo anônimo ativo (${state.alias})`;
  }
}

function startVoiceDictation(targetTextarea, buttonEl, labelEl) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    showToast("Ditado por voz disponível no Chrome/Edge. Você pode digitar abaixo.");
    targetTextarea.focus();
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = "pt-BR";
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  if (buttonEl) buttonEl.classList.add("is-listening");
  if (labelEl) labelEl.textContent = "Estou ouvindo... pode falar";

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    targetTextarea.value = targetTextarea.value
      ? `${targetTextarea.value} ${transcript}`
      : transcript;
    showToast("Áudio transformado em texto!");
  };

  recognition.onerror = () => {
    showToast("Não consegui ouvir agora. Tente novamente ou escreva abaixo.");
  };

  recognition.onend = () => {
    if (buttonEl) buttonEl.classList.remove("is-listening");
    if (labelEl) labelEl.textContent = "Falar pelo microfone";
  };

  recognition.start();
}

function renderAnalysis(data) {
  state.analysis = data;
  state.selectedType = data.scam_type;

  el("urgentMedBanner").hidden = !data.urgent_med_window;
  el("resultTitle").textContent = data.title;
  el("welcomeText").textContent = data.welcome_message;
  el("immediateActionText").textContent = data.immediate_action;
  el("bankScriptText").textContent = data.bank_script;
  el("boDraftText").textContent = data.bo_draft;
  el("secondScamText").textContent = data.second_scam_warning;

  const glossaryList = el("glossaryList");
  glossaryList.innerHTML = "";
  (data.glossary || []).forEach((item) => {
    const div = document.createElement("div");
    div.className = "glossary-item";
    const strong = document.createElement("strong");
    strong.textContent = `${item.term}: `;
    div.appendChild(strong);
    div.appendChild(document.createTextNode(item.simple));
    glossaryList.appendChild(div);
  });

  const checklist = el("checklistItems");
  checklist.innerHTML = "";
  (data.checklist || []).forEach((stepText, idx) => {
    const label = document.createElement("label");
    label.className = "check-item";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = `chk-${idx}`;
    const span = document.createElement("span");
    span.textContent = stepText;
    label.appendChild(checkbox);
    label.appendChild(span);
    checkbox.addEventListener("change", () => {
      label.classList.toggle("is-done", checkbox.checked);
    });
    checklist.appendChild(label);
  });

  updateWhatsappMessage();
}

async function updateWhatsappMessage() {
  try {
    const res = await fetch("/api/whatsapp-message", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scam_type: state.selectedType,
        recipient_label: state.relation,
        recipient_name: el("recipientName").value,
      }),
    });
    const data = await res.json();
    el("waMessagePreview").textContent = data.message;
    el("btnOpenWhatsapp").href = data.whatsapp_url;
  } catch {
    showToast("Não foi possível atualizar a mensagem agora.");
  }
}

async function loadStories() {
  const query = state.storyFilterMatch ? `?scam_type=${encodeURIComponent(state.selectedType)}` : "";
  const listEl = el("storiesList");
  listEl.innerHTML = "<p>Carregando histórias de apoio...</p>";

  try {
    const res = await fetch(`/api/stories${query}`);
    const data = await res.json();
    const stories = data.stories || [];
    listEl.innerHTML = "";

    if (stories.length === 0) {
      listEl.innerHTML = "<p>Ainda não há relatos aqui. Seja a primeira a deixar um abraço!</p>";
      return;
    }

    stories.forEach((story) => {
      const card = document.createElement("article");
      card.className = "story-card";

      const meta = document.createElement("div");
      meta.className = "story-meta";
      const aliasSpan = document.createElement("span");
      aliasSpan.className = "story-alias";
      aliasSpan.textContent = story.alias;
      const ageSpan = document.createElement("span");
      ageSpan.className = "story-age";
      ageSpan.textContent = story.age_band;
      meta.appendChild(aliasSpan);
      meta.appendChild(ageSpan);

      const body = document.createElement("p");
      body.textContent = story.message;

      const hugBtn = document.createElement("button");
      hugBtn.type = "button";
      hugBtn.className = "btn-hug";
      const hugCountSpan = document.createElement("span");
      hugCountSpan.className = "hug-count";
      hugCountSpan.textContent = String(story.hugs);
      hugBtn.appendChild(document.createTextNode("🤗 Mandar abraço ("));
      hugBtn.appendChild(hugCountSpan);
      hugBtn.appendChild(document.createTextNode(")"));

      hugBtn.addEventListener("click", async () => {
        hugBtn.disabled = true;
        try {
          const hugRes = await fetch(`/api/stories/${story.id}/hug`, { method: "POST" });
          const hugData = await hugRes.json();
          if (hugData.story) {
            hugCountSpan.textContent = String(hugData.story.hugs);
            showToast("Abraço enviado com carinho!");
          }
        } finally {
          hugBtn.disabled = false;
        }
      });

      card.appendChild(meta);
      card.appendChild(body);
      card.appendChild(hugBtn);
      listEl.appendChild(card);
    });
  } catch {
    listEl.innerHTML = "<p>Não foi possível carregar os relatos agora.</p>";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initAnonymousSession();

  el("btnFontToggle").addEventListener("click", (e) => {
    const isLarge = document.body.classList.toggle("large-font");
    e.currentTarget.setAttribute("aria-pressed", String(isLarge));
    e.currentTarget.textContent = isLarge ? "A- Letra Normal" : "A+ Letra Maior";
  });

  el("btnSpeakScreen").addEventListener("click", () => {
    speakText(getScreenNarrationText());
  });

  el("btnSpeakScript").addEventListener("click", () => {
    speakText(el("bankScriptText").textContent);
  });

  el("btnStartNow").addEventListener("click", () => goToStep(2));

  el("btnJumpStories").addEventListener("click", () => {
    state.previousStepBeforeStories = 1;
    state.storyFilterMatch = false;
    el("btnFilterMatch").classList.remove("is-selected");
    el("btnFilterAll").classList.add("is-selected");
    goToStep(5);
    loadStories();
  });

  el("btnDictate").addEventListener("click", () => {
    startVoiceDictation(el("descriptionInput"), el("btnDictate"), el("dictateLabel"));
  });

  el("btnDictateStory").addEventListener("click", () => {
    startVoiceDictation(el("storyMessageInput"));
  });

  el("screenshotInput").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    state.screenshotFile = file;
    el("screenshotName").textContent = file.name;
    const reader = new FileReader();
    reader.onload = () => {
      el("screenshotPreview").src = reader.result;
      el("screenshotPreviewWrap").hidden = false;
    };
    reader.readAsDataURL(file);
  });

  el("btnRemoveScreenshot").addEventListener("click", () => {
    state.screenshotFile = null;
    el("screenshotInput").value = "";
    el("screenshotName").textContent = "Conversa, Pix ou boleto suspeito";
    el("screenshotPreviewWrap").hidden = true;
  });

  document.querySelectorAll(".scam-tile").forEach((tile) => {
    tile.addEventListener("click", () => {
      document.querySelectorAll(".scam-tile").forEach((t) => t.classList.remove("is-selected"));
      tile.classList.add("is-selected");
      state.selectedType = tile.dataset.type;
    });
  });

  document.querySelectorAll(".time-pills .pill-btn").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll(".time-pills .pill-btn").forEach((p) => p.classList.remove("is-selected"));
      pill.classList.add("is-selected");
      state.minutesAgo = Number(pill.dataset.minutes);
    });
  });

  el("btnGenerateKit").addEventListener("click", async () => {
    const btn = el("btnGenerateKit");
    btn.disabled = true;
    btn.textContent = "Preparando seu passo a passo...";

    try {
      const formData = new FormData();
      formData.append("description", el("descriptionInput").value);
      formData.append("scam_type", state.selectedType);
      formData.append("minutes_ago", String(state.minutesAgo));
      if (state.screenshotFile) {
        formData.append("screenshot", state.screenshotFile);
      }

      const res = await fetch("/api/analyze", { method: "POST", body: formData });
      const data = await res.json();
      renderAnalysis(data);
      goToStep(3);
    } catch {
      showToast("Erro ao gerar seu kit. Tente novamente.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Montar meu passo a passo →";
    }
  });

  document.querySelectorAll("[data-prev]").forEach((btn) => {
    btn.addEventListener("click", () => goToStep(Number(btn.dataset.prev)));
  });

  document.querySelectorAll("[data-next]").forEach((btn) => {
    btn.addEventListener("click", () => goToStep(Number(btn.dataset.next)));
  });

  document.querySelectorAll(".btn-copy").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const target = el(btn.dataset.copyTarget);
      if (!target) return;
      try {
        await navigator.clipboard.writeText(target.textContent.trim());
        showToast("Texto copiado! Agora é só colar.");
      } catch {
        showToast("Selecione o texto e copie manualmente.");
      }
    });
  });

  document.querySelectorAll("#relationPills .pill-btn").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll("#relationPills .pill-btn").forEach((p) => p.classList.remove("is-selected"));
      pill.classList.add("is-selected");
      state.relation = pill.dataset.relation;
      updateWhatsappMessage();
    });
  });

  el("recipientName").addEventListener("input", () => {
    clearTimeout(updateWhatsappMessage._timer);
    updateWhatsappMessage._timer = setTimeout(updateWhatsappMessage, 250);
  });

  el("btnGoToStories").addEventListener("click", () => {
    state.previousStepBeforeStories = 4;
    state.storyFilterMatch = true;
    el("btnFilterMatch").classList.add("is-selected");
    el("btnFilterAll").classList.remove("is-selected");
    goToStep(5);
    loadStories();
  });

  el("btnFilterMatch").addEventListener("click", () => {
    state.storyFilterMatch = true;
    el("btnFilterMatch").classList.add("is-selected");
    el("btnFilterAll").classList.remove("is-selected");
    loadStories();
  });

  el("btnFilterAll").addEventListener("click", () => {
    state.storyFilterMatch = false;
    el("btnFilterAll").classList.add("is-selected");
    el("btnFilterMatch").classList.remove("is-selected");
    loadStories();
  });

  el("btnPublishStory").addEventListener("click", async () => {
    const message = el("storyMessageInput").value.trim();
    if (message.length < 10) {
      showToast("Escreva ou dite uma mensagem com pelo menos 10 letras.");
      return;
    }

    const btn = el("btnPublishStory");
    btn.disabled = true;
    try {
      const res = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alias: state.alias,
          scam_type: state.selectedType,
          age_band: el("storyAgeSelect").value,
          message,
        }),
      });
      if (res.ok) {
        el("storyMessageInput").value = "";
        showToast("Seu relato anônimo foi compartilhado com carinho!");
        await loadStories();
      } else {
        const err = await res.json();
        showToast(err.error || "Não foi possível publicar.");
      }
    } finally {
      btn.disabled = false;
    }
  });

  el("btnBackFromStories").addEventListener("click", () => {
    goToStep(state.previousStepBeforeStories || 1);
  });

  el("btnRestart").addEventListener("click", () => goToStep(1));

  document.querySelectorAll(".tab-btn").forEach((tab) => {
    tab.addEventListener("click", async () => {
      const target = tab.dataset.tab;
      if (target === "home") {
        goToStep(1);
      } else if (target === "rescue") {
        goToStep(state.analysis ? 3 : 2);
      } else if (target === "help") {
        if (!state.analysis) {
          const res = await fetch("/api/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              scam_type: state.selectedType,
              minutes_ago: state.minutesAgo,
              description: el("descriptionInput").value,
            }),
          });
          renderAnalysis(await res.json());
        }
        goToStep(4);
      } else if (target === "stories") {
        state.previousStepBeforeStories = state.currentStep;
        goToStep(5);
        loadStories();
      }
    });
  });

  setupPwaInstall();
});

let deferredInstallPrompt = null;

function setupPwaInstall() {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }

  const installBtn = el("btnInstallApp");
  const iosBox = el("iosInstallBox");
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);

  if (!isStandalone && isIos && iosBox) {
    iosBox.hidden = false;
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (installBtn && !isStandalone) {
      installBtn.hidden = false;
    }
  });

  if (installBtn) {
    installBtn.addEventListener("click", async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome === "accepted") {
        installBtn.hidden = true;
        showToast("Ampara instalado na tela do celular!");
      }
      deferredInstallPrompt = null;
    });
  }
}
