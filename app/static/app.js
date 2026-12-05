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
  femaleVoice: null,
};

const el = (id) => document.getElementById(id);

async function fetchJson(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("Não foi possível conectar ao servidor. Inicie o Alerta Lila com `python3 app/app.py`.");
    }
    throw error;
  }

  if (!response.ok) {
    let payload = null;
    try {
      payload = await response.json();
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
    const message =
      payload?.error ||
      (response.status === 404
        ? "A API não foi encontrada. O Preview estático do VS Code não executa o backend; inicie o Alerta Lila com `python3 app/app.py`."
        : `O servidor respondeu com erro HTTP ${response.status}. Verifique o terminal do Flask e tente novamente.`);
    throw new Error(message);
  }

  try {
    return await response.json();
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error("O servidor respondeu em um formato inválido. Confirme se o Flask está ativo.");
    }
    throw error;
  }
}

function showToast(message) {
  const toast = el("toast");
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.hidden = true;
  }, 3200);
}

function pickFemalePtVoice() {
  if (!("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  const femaleHints = [
    "luciana",
    "fernanda",
    "maria",
    "francisca",
    "thalita",
    "camila",
    "vitoria",
    "vitória",
    "raquel",
    "leticia",
    "letícia",
    "sofia",
    "joana",
    "helga",
    "paola",
    "heloisa",
    "heloísa",
    "google português",
    "female",
    "feminina",
    "mulher",
  ];
  const maleHints = [
    "felipe",
    "daniel",
    "antonio",
    "antônio",
    "tiago",
    "ricardo",
    "jorge",
    "duarte",
    "male",
  ];

  let bestVoice = null;
  let bestScore = -100;

  voices.forEach((voice) => {
    const lang = (voice.lang || "").toLowerCase();
    const name = (voice.name || "").toLowerCase();
    if (!lang.startsWith("pt")) return;

    let score = lang === "pt-br" ? 20 : 10;
    if (femaleHints.some((hint) => name.includes(hint))) score += 50;
    if (maleHints.some((hint) => name.includes(hint))) score -= 60;
    if (voice.localService) score += 2;

    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  });

  state.femaleVoice = bestVoice;
  return bestVoice;
}

function setSpeakButtonState(speaking) {
  const btn = el("btnSpeakScreen");
  btn.classList.toggle("is-speaking", speaking);
  const label = btn.querySelector(".voice-label");
  if (label) {
    label.textContent = speaking ? "Parar voz" : "Ouvir Lila";
  }
}

function stopSpeaking() {
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
  setSpeakButtonState(false);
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
  const voice = state.femaleVoice || pickFemalePtVoice();
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = "pt-BR";
  }
  utterance.rate = 0.94;
  utterance.pitch = 1.08;

  setSpeakButtonState(true);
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
      : stepNumber === 2
        ? "rescue"
        : stepNumber === 3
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
  const topBack = el("btnTopBack");
  if (stepNumber === 1) {
    progressWrap.hidden = true;
    if (topBack) topBack.hidden = true;
  } else {
    progressWrap.hidden = false;
    if (topBack) topBack.hidden = false;
    el("progressLabel").textContent = `Etapa ${stepNumber} de 4`;
    el("progressFill").style.width = `${stepNumber * 25}%`;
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
      el("aliasBadge").textContent = `Anônima como ${data.alias}`;
      el("storyAliasPreview").textContent = data.alias;
    }
  } catch {
    el("aliasBadge").textContent = `Modo anônimo ativo (${state.alias})`;
  }
}

function startVoiceDictation(targetTextarea, buttonEl, labelEl, defaultLabel = "Falar com a Lila") {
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
    showToast("Áudio transformado em texto.");
  };

  recognition.onerror = () => {
    showToast("Não consegui ouvir agora. Tente novamente ou escreva abaixo.");
  };

  recognition.onend = () => {
    if (buttonEl) buttonEl.classList.remove("is-listening");
    if (labelEl) labelEl.textContent = defaultLabel;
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
    const data = await fetchJson("/api/whatsapp-message", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scam_type: state.selectedType,
        recipient_label: state.relation,
        recipient_name: el("recipientName").value,
      }),
    });
    el("waMessagePreview").textContent = data.message;
    el("btnOpenWhatsapp").href = data.whatsapp_url;
  } catch (error) {
    showToast(error instanceof Error ? error.message : "Não foi possível atualizar a mensagem agora.");
  }
}

function createHeartSvg() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.9");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute(
    "d",
    "M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"
  );
  svg.appendChild(path);
  return svg;
}

async function loadStories() {
  const query = state.storyFilterMatch ? `?scam_type=${encodeURIComponent(state.selectedType)}` : "";
  const listEl = el("storiesList");
  listEl.innerHTML = "<p>Carregando histórias de apoio...</p>";

  try {
    const data = await fetchJson(`/api/stories${query}`);
    const stories = data.stories || [];
    listEl.innerHTML = "";

    if (stories.length === 0) {
      listEl.innerHTML = "<p>Ainda não há relatos aqui. Seja a primeira a deixar um apoio.</p>";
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
      hugBtn.appendChild(createHeartSvg());
      hugBtn.appendChild(document.createTextNode("Mandar abraço ("));
      hugBtn.appendChild(hugCountSpan);
      hugBtn.appendChild(document.createTextNode(")"));

      hugBtn.addEventListener("click", async () => {
        hugBtn.disabled = true;
        try {
          const hugData = await fetchJson(`/api/stories/${story.id}/hug`, { method: "POST" });
          if (hugData.story) {
            hugCountSpan.textContent = String(hugData.story.hugs);
            showToast("Abraço enviado com carinho.");
          }
        } catch (error) {
          showToast(error instanceof Error ? error.message : "Não foi possível enviar o apoio.");
        } finally {
          hugBtn.disabled = false;
        }
      });

      card.appendChild(meta);
      card.appendChild(body);
      card.appendChild(hugBtn);
      listEl.appendChild(card);
    });
  } catch (error) {
    const message = document.createElement("p");
    message.textContent =
      error instanceof Error ? error.message : "Não foi possível carregar os relatos agora.";
    listEl.replaceChildren(message);
  }
}

async function generateRescueKit(nextStep = 2) {
  const btn = el("btnGenerateKit");
  const labelSpan = btn.querySelector("span");
  btn.disabled = true;
  if (labelSpan) labelSpan.textContent = "Lila está preparando seu plano...";

  try {
    const formData = new FormData();
    formData.append("description", el("descriptionInput").value);
    formData.append("scam_type", state.selectedType);
    formData.append("minutes_ago", String(state.minutesAgo));
    if (state.screenshotFile) {
      formData.append("screenshot", state.screenshotFile);
    }

    const data = await fetchJson("/api/analyze", { method: "POST", body: formData });
    renderAnalysis(data);
    goToStep(nextStep);
  } catch (error) {
    console.error("Não foi possível gerar o plano de proteção.", error);
    showToast(error instanceof Error ? error.message : "Erro ao gerar seu kit. Tente novamente.");
  } finally {
    btn.disabled = false;
    if (labelSpan) labelSpan.textContent = "Montar meu plano com a Lila";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initAnonymousSession();

  if ("speechSynthesis" in window) {
    pickFemalePtVoice();
    window.speechSynthesis.addEventListener("voiceschanged", pickFemalePtVoice);
  }

  el("btnTopBack").addEventListener("click", () => {
    if (state.currentStep === 4) {
      goToStep(state.previousStepBeforeStories || 1);
    } else if (state.currentStep > 1) {
      goToStep(state.currentStep - 1);
    }
  });

  el("btnFontToggle").addEventListener("click", (e) => {
    const isLarge = document.body.classList.toggle("large-font");
    e.currentTarget.setAttribute("aria-pressed", String(isLarge));
    e.currentTarget.textContent = isLarge ? "A- Letra normal" : "A+ Letra maior";
  });

  el("btnSpeakScreen").addEventListener("click", () => {
    speakText(getScreenNarrationText());
  });

  el("btnSpeakWelcome").addEventListener("click", () => {
    speakText(
      "Olá, eu sou a Lila, sua agente de proteção do Alerta Lila. Você não está sozinha e a culpa não é sua. " +
        "Você pode falar comigo pelo microfone, enviar um print ou escolher uma opção logo abaixo que eu monto seu plano na hora."
    );
  });

  el("btnSpeakScript").addEventListener("click", () => {
    speakText(el("bankScriptText").textContent);
  });

  el("btnJumpStories").addEventListener("click", () => {
    state.previousStepBeforeStories = 1;
    state.storyFilterMatch = false;
    el("btnFilterMatch").classList.remove("is-selected");
    el("btnFilterAll").classList.add("is-selected");
    goToStep(4);
    loadStories();
  });

  el("btnDictate").addEventListener("click", () => {
    startVoiceDictation(el("descriptionInput"), el("btnDictate"), el("dictateLabel"), "Falar com a Lila");
  });

  el("btnDictateStory").addEventListener("click", () => {
    startVoiceDictation(el("storyMessageInput"));
  });

  el("screenshotInput").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    state.analysis = null;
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
    state.analysis = null;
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
      state.analysis = null;
    });
  });

  document.querySelectorAll(".time-pills .pill-btn").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll(".time-pills .pill-btn").forEach((p) => p.classList.remove("is-selected"));
      pill.classList.add("is-selected");
      state.minutesAgo = Number(pill.dataset.minutes);
      state.analysis = null;
    });
  });

  el("descriptionInput").addEventListener("input", () => {
    state.analysis = null;
  });

  el("btnGenerateKit").addEventListener("click", () => generateRescueKit());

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
        showToast("Texto copiado. Agora é só colar.");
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
    state.previousStepBeforeStories = 3;
    state.storyFilterMatch = true;
    el("btnFilterMatch").classList.add("is-selected");
    el("btnFilterAll").classList.remove("is-selected");
    goToStep(4);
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
      await fetchJson("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alias: state.alias,
          scam_type: state.selectedType,
          age_band: el("storyAgeSelect").value,
          message,
        }),
      });
      el("storyMessageInput").value = "";
      showToast("Seu relato anônimo foi compartilhado com carinho.");
      await loadStories();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não foi possível publicar.");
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
        if (state.analysis) {
          goToStep(2);
        } else {
          await generateRescueKit();
        }
      } else if (target === "help") {
        if (state.analysis) {
          goToStep(3);
        } else {
          await generateRescueKit(3);
        }
      } else if (target === "stories") {
        state.previousStepBeforeStories = state.currentStep;
        goToStep(4);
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
        showToast("Alerta Lila instalado na tela do celular.");
      }
      deferredInstallPrompt = null;
    });
  }
}
