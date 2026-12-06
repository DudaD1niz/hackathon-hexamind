const AVATARS = {
  pato: "PA",
  raposa: "RA",
  coruja: "CO",
  gato: "GA",
  capivara: "CA",
  lontra: "LO",
  panda: "PD",
  coelho: "CH",
  urso: "UR",
};

const HABITS = [
  ["Faço compras frequentes na internet", "Lojas falsas e ofertas enganosas"],
  ["Vejo muita notícia em grupos de conversa", "Links maliciosos e notícias falsas"],
  ["Uso muito Instagram", "Perfis falsos e promoções fraudulentas"],
  ["Uso WhatsApp todos os dias", "Falsos contatos e pedidos de dinheiro"],
  ["Faço Pix e uso aplicativos de banco", "Fraudes bancárias e falsos atendentes"],
  ["Procuro emprego ou renda extra online", "Vagas falsas e golpes de tarefas"],
  ["Uso sites de namoro ou redes de amizade", "Golpes de relacionamento"],
  ["Jogo online ou compro itens de jogos", "Falsas vendas e roubo de contas"],
];

const SOLUTION_OPTIONS = [
  ["pix_transferencia", "Golpes financeiros e Pix", "Falso parente, transferência ou falsa central bancária."],
  ["whatsapp_clonado", "Conta invadida ou WhatsApp clonado", "Roubo de conta, código SMS ou pedidos em seu nome."],
  ["golpe_amor_chantagem", "Falso perfil ou chantagem", "Golpe afetivo, ameaça ou pedido de dinheiro."],
  ["compra_boleto_falso", "Compras, sites e boletos falsos", "Loja falsa, boleto suspeito ou cobrança indevida."],
];

const APPEARANCE_MODES = {
  dark: {
    className: "dark-mode",
    label: "Modo escuro",
    storageKey: "alerta_lila_dark_mode",
  },
  contrast: {
    className: "high-contrast",
    label: "Alto contraste",
    storageKey: "alerta_lila_high_contrast",
  },
};

const state = {
  currentStep: 1,
  alias: "Anônimo",
  selectedAvatar: "raposa",
  currentUser: null,
  selectedType: "pix_transferencia",
  minutesAgo: 20,
  screenshotFile: null,
  analysis: null,
  relation: "filho(a)",
  storyFilterMatch: false,
  previousStepBeforeStories: 1,
  previousStepBeforeNotifications: 1,
  femaleVoice: null,
  lilaStarted: false,
  lastLilaMessage: "",
  suggestedScamType: null,
  homeSearchStories: [],
  homeSearchError: "",
  homeSearchRequestId: 0,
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

  let payload = null;
  try {
    payload = await response.json();
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }

  if (!response.ok) {
    const message =
      payload?.error ||
      (response.status === 404
        ? "A API não foi encontrada. Inicie o Alerta Lila com `python3 app/app.py`."
        : `Erro HTTP ${response.status} ao comunicar com o servidor.`);
    throw new Error(message);
  }

  return payload;
}

function showToast(message) {
  const toast = el("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.hidden = true;
  }, 3200);
}

/* ---------------- VOZ E ACESSIBILIDADE ---------------- */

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
  if (!btn) return;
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

function startVoiceDictation(targetInput, buttonEl, labelEl, defaultLabel = "Falar pelo microfone") {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    showToast("Ditado por voz disponível no Chrome/Edge. Você pode digitar abaixo.");
    targetInput.focus();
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
    targetInput.value = targetInput.value ? `${targetInput.value} ${transcript}` : transcript;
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

/* ---------------- AUTENTICAÇÃO E ONBOARDING ---------------- */

function setAccessError(message = "") {
  const err = el("accessError");
  if (!err) return;
  err.textContent = message;
  err.hidden = !message;
  if (message) {
    const active = document.querySelector(".access-form:not([hidden])");
    if (active) active.append(err);
    err.scrollIntoView({ block: "nearest" });
  }
}

function showAccessPanel(panelId) {
  document.querySelectorAll(".access-form").forEach((panel) => {
    panel.hidden = panel.id !== panelId;
  });
  setAccessError("");
  window.scrollTo(0, 0);
}

function renderAvatarContent(container, isGuest, avatarKey) {
  if (!container) return;
  if (isGuest) {
    container.textContent = "AL";
  } else {
    container.textContent = AVATARS[avatarKey] || "AL";
  }
}

function renderProfile() {
  const user = state.currentUser || { alias: "Anônimo", avatar: "anonimo", mode: "guest", habits: [] };
  const isGuest = user.mode === "guest";
  renderAvatarContent(el("profileAvatar"), isGuest, user.avatar);
  renderAvatarContent(el("menuAvatar"), isGuest, user.avatar);

  const displayName = isGuest ? "Anônimo" : user.alias;
  el("profileName").textContent = displayName;
  el("menuName").textContent = displayName;
  el("profileToggle").classList.toggle("guest", isGuest);
  document.querySelector(".profile-heading")?.classList.toggle("guest", isGuest);
  el("menuStatus").textContent = isGuest ? "Visitante anônimo" : "Seu perfil protegido";

  const myStoriesBtn = document.querySelector('[data-profile="stories"]');
  if (myStoriesBtn) myStoriesBtn.hidden = isGuest;

  el("profileMenu").hidden = true;
  el("profileToggle").setAttribute("aria-expanded", "false");

  const habitBanner = el("homeHabitBanner");
  if (habitBanner) {
    const selectedHabits = Array.isArray(user.habits) ? user.habits : [];
    if (selectedHabits.length > 0) {
      const risks = selectedHabits
        .map((idx) => HABITS[idx]?.[1])
        .filter(Boolean)
        .slice(0, 3);
      habitBanner.innerHTML = `<strong>Seu radar de atenção:</strong> ${risks.join(" · ")}`;
      habitBanner.hidden = false;
    } else {
      habitBanner.hidden = true;
    }
  }
}

function enterApp(user, initialStep = 1) {
  state.currentUser = user;
  state.alias = user.alias || "Anônimo";
  renderProfile();

  const aliasText = user.mode === "guest" ? "Modo anônimo e seguro" : `Anônima como ${user.alias}`;
  el("aliasBadge").textContent = aliasText;
  el("storyAliasPreview").textContent = user.mode === "guest" ? "Anônima (pseudônimo aleatório)" : user.alias;

  el("accessArea").hidden = true;
  el("appArea").hidden = false;
  goToStep(initialStep);
}

async function rollAlias() {
  const btn = el("rollAlias");
  btn.disabled = true;
  try {
    const data = await fetchJson("/api/auth/alias");
    el("generatedAlias").value = data.alias;
  } catch (err) {
    setAccessError(err.message);
  } finally {
    btn.disabled = false;
  }
}

/* ---------------- NAVEGAÇÃO ---------------- */

function updateBottomTabs(stepNumber) {
  const activeTab =
    {
      5: "community",
      6: "lila",
      7: "notifications",
      8: "protection",
      9: "report",
    }[stepNumber] || "home";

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

  if (stepNumber === 2 || stepNumber === 3 || stepNumber === 4) {
    const flowIndex = stepNumber - 1;
    progressWrap.hidden = false;
    el("progressLabel").textContent = `Etapa ${flowIndex} de 3 · Apoio pós-golpe`;
    el("progressFill").style.width = `${Math.round((flowIndex / 3) * 100)}%`;
  } else {
    progressWrap.hidden = true;
  }

  if (topBack) {
    topBack.hidden = ![2, 3, 4, 7, 10, 11].includes(stepNumber);
  }

  updateBottomTabs(stepNumber);
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------------- TRIAGEM E KIT DE RESGATE ---------------- */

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

async function generateRescueKit(nextStep = 3) {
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
    showToast(error instanceof Error ? error.message : "Erro ao gerar seu kit. Tente novamente.");
  } finally {
    btn.disabled = false;
    if (labelSpan) labelSpan.textContent = "Montar meu plano com a Lila";
  }
}

/* ---------------- CHAT GUIADO DA LILA ---------------- */

function addLilaBubble(text, who = "lila") {
  const lm = el("lilaMessages");
  const bubble = document.createElement("div");
  bubble.className = "lila-bubble" + (who === "user" ? " user" : "");
  bubble.textContent = text;
  lm.append(bubble);
  lm.scrollTop = lm.scrollHeight;
}

function renderLilaChoices(items) {
  const lc = el("lilaChoices");
  lc.replaceChildren();
  (items || []).forEach(({ id, label }) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = label;
    btn.onclick = () => {
      addLilaBubble(label, "user");
      lc.replaceChildren();
      handleLilaChoice(id);
    };
    lc.append(btn);
  });
}

function startLilaChat() {
  const lm = el("lilaMessages");
  lm.replaceChildren();
  state.lilaStarted = true;
  state.suggestedScamType = null;
  addLilaBubble("Oi! Eu sou a Lila, sua guia de segurança digital. Estou aqui para ajudar, sem julgamentos.");
  addLilaBubble("Você quer conferir se sofreu um golpe ou tirar alguma dúvida?");
  renderLilaChoices([
    { id: "yes", label: "Sim, quero conferir um possível golpe" },
    { id: "no", label: "Não, preciso de outra orientação" },
  ]);
}

function openLilaChat() {
  goToStep(6);
  if (!state.lilaStarted) startLilaChat();
}

function selectScamTile(scamType) {
  if (!scamType) return;
  const tiles = document.querySelectorAll(".scam-tile");
  let matched = false;
  tiles.forEach((t) => {
    const isMatch = t.dataset.type === scamType;
    t.classList.toggle("is-selected", isMatch);
    if (isMatch) matched = true;
  });
  if (matched) state.selectedType = scamType;
}

async function handleLilaChoice(choiceId) {
  if (choiceId === "open_rescue") {
    if (state.suggestedScamType) selectScamTile(state.suggestedScamType);
    if (state.lastLilaMessage && !el("descriptionInput").value.trim()) {
      el("descriptionInput").value = state.lastLilaMessage;
    }
    goToStep(2);
    return;
  }
  if (choiceId === "visit_community") {
    openCommunity(false);
    return;
  }
  if (choiceId === "visit_registry") {
    openCommunity(true);
    return;
  }

  try {
    const data = await fetchJson("/api/lila-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic: choiceId }),
    });
    if (data.suggested_scam_type) state.suggestedScamType = data.suggested_scam_type;
    (data.messages || []).forEach((msg) => addLilaBubble(msg, "lila"));
    renderLilaChoices(data.choices || []);
  } catch (err) {
    showToast(err.message);
  }
}

/* ---------------- COMUNIDADE: RELATOS, REGISTRO, CURTIDAS E COMENTÁRIOS ---------------- */

function createHeartSvg() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute(
    "d",
    "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"
  );
  svg.appendChild(path);
  return svg;
}

function createReplySvg() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.6-4A8.5 8.5 0 1 1 21 11.5Z");
  svg.appendChild(path);
  return svg;
}

function renderCommentElement(comment) {
  const row = document.createElement("div");
  row.className = "reply";

  const av = document.createElement("span");
  av.className = "community-avatar";
  av.textContent = comment.alias?.trim().slice(0, 2).toLocaleUpperCase("pt-BR") || "AL";

  const content = document.createElement("div");
  const author = document.createElement("strong");
  author.className = "story-alias";
  author.textContent = comment.alias;
  if (comment.is_author) {
    const tag = document.createElement("small");
    tag.textContent = " · Autora";
    author.appendChild(tag);
  }
  const msg = document.createElement("p");
  msg.textContent = comment.message;

  content.append(author, msg);
  row.append(av, content);
  return row;
}

function makeCommunityCard(story) {
  const card = document.createElement("article");
  card.className = "story-card";
  card.dataset.storyId = String(story.id);

  const meta = document.createElement("div");
  meta.className = "community-meta";

  const av = document.createElement("span");
  av.className = "community-avatar";
  av.textContent = story.alias?.trim().slice(0, 2).toLocaleUpperCase("pt-BR") || "AL";

  const metaText = document.createElement("div");
  const alias = document.createElement("strong");
  alias.className = "story-alias";
  alias.textContent = story.alias;

  const sub = document.createElement("small");
  const subtitleParts = [story.time_label || "Comunidade", story.age_band || "Apoio"];
  sub.textContent = subtitleParts.filter(Boolean).join(" · ");

  metaText.append(alias, sub);
  meta.append(av, metaText);
  card.append(meta);

  if (story.title) {
    const h3 = document.createElement("h3");
    h3.className = "story-title";
    h3.textContent = story.title;
    card.append(h3);
  }

  const body = document.createElement("p");
  body.textContent = story.message;
  card.append(body);

  if (story.indicator) {
    const indicator = document.createElement("p");
    indicator.className = "reported-link";
    indicator.textContent = story.indicator;
    card.append(indicator);
  }

  if (story.lila_verdict) {
    const verdict = document.createElement("div");
    verdict.className = "lila-verdict";
    const strong = document.createElement("strong");
    strong.textContent = "Lila · Central de segurança";
    const vp = document.createElement("p");
    vp.textContent = story.lila_verdict;
    verdict.append(strong, vp);
    card.append(verdict);
  }

  const comments = Array.isArray(story.comments) ? story.comments : [];
  const details = document.createElement("details");
  details.className = "reply-thread";
  const summary = document.createElement("summary");
  summary.textContent = `Ver respostas (${comments.length})`;
  details.append(summary);
  comments.forEach((c) => details.append(renderCommentElement(c)));
  if (comments.length === 0) details.hidden = true;
  card.append(details);

  const actions = document.createElement("div");
  actions.className = "report-actions";

  let count = Number(story.likes || story.hugs || 0);
  const likeBtn = document.createElement("button");
  likeBtn.type = "button";
  likeBtn.className = "heart-action";
  likeBtn.setAttribute("aria-pressed", "false");
  likeBtn.setAttribute("aria-label", "Enviar abraço / curtir relato");
  likeBtn.appendChild(createHeartSvg());
  const tally = document.createElement("span");
  tally.textContent = String(count);
  likeBtn.appendChild(tally);

  likeBtn.onclick = async () => {
    if (likeBtn.getAttribute("aria-pressed") === "true") {
      showToast("Você já enviou carinho para este relato.");
      return;
    }
    likeBtn.disabled = true;
    try {
      const res = await fetchJson(`/api/stories/${story.id}/hug`, { method: "POST" });
      if (res.story) {
        count = Number(res.story.likes || res.story.hugs || count + 1);
        tally.textContent = String(count);
        likeBtn.setAttribute("aria-pressed", "true");
        showToast("Abraço enviado com carinho.");
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      likeBtn.disabled = false;
    }
  };

  const replyBtn = document.createElement("button");
  replyBtn.type = "button";
  replyBtn.appendChild(createReplySvg());
  const replyLabel = document.createElement("span");
  replyLabel.textContent = "Comentar";
  replyBtn.appendChild(replyLabel);

  const commentWrap = document.createElement("div");
  commentWrap.hidden = true;
  const commentForm = document.createElement("form");
  commentForm.className = "comment-form";
  const commentInput = document.createElement("input");
  commentInput.placeholder = "Escreva uma palavra de apoio...";
  commentInput.maxLength = 500;
  commentInput.setAttribute("aria-label", "Comentário");
  const sendBtn = document.createElement("button");
  sendBtn.type = "submit";
  sendBtn.textContent = "Enviar";
  commentForm.append(commentInput, sendBtn);
  commentWrap.append(commentForm);

  replyBtn.onclick = () => {
    commentWrap.hidden = !commentWrap.hidden;
    if (!commentWrap.hidden) commentInput.focus();
  };

  commentForm.onsubmit = async (e) => {
    e.preventDefault();
    const text = commentInput.value.trim();
    if (!text) return;
    sendBtn.disabled = true;
    try {
      const res = await fetchJson(`/api/stories/${story.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alias: state.currentUser?.mode === "guest" ? "Anônimo" : state.alias,
          message: text,
        }),
      });
      if (res.comment) {
        details.hidden = false;
        details.open = true;
        details.append(renderCommentElement(res.comment));
        const total = details.querySelectorAll(".reply").length;
        summary.textContent = `Ver respostas (${total})`;
        commentInput.value = "";
        showToast("Resposta publicada!");
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      sendBtn.disabled = false;
    }
  };

  actions.append(likeBtn, replyBtn);
  card.append(actions, commentWrap);
  return card;
}

async function loadStories() {
  const query = state.storyFilterMatch
    ? `?kind=stories&scam_type=${encodeURIComponent(state.selectedType)}`
    : "?kind=stories";
  const listEl = el("storiesList");
  listEl.innerHTML = "<p>Carregando relatos da comunidade...</p>";

  try {
    const data = await fetchJson(`/api/stories${query}`);
    const items = data.stories || [];
    listEl.replaceChildren();
    if (items.length === 0) {
      listEl.innerHTML = "<p>Ainda não há relatos nessa categoria. Seja a primeira a compartilhar!</p>";
      return;
    }
    items.forEach((story) => listEl.append(makeCommunityCard(story)));
  } catch (err) {
    listEl.innerHTML = `<p>${err.message}</p>`;
  }
}

async function loadRegistry() {
  const listEl = el("registryList");
  listEl.innerHTML = "<p>Carregando registros de sites e números...</p>";

  try {
    const data = await fetchJson("/api/stories?kind=registry");
    const items = data.stories || [];
    listEl.replaceChildren();
    if (items.length === 0) {
      listEl.innerHTML = "<p>Nenhum site ou número registrado ainda.</p>";
      return;
    }
    items.forEach((item) => listEl.append(makeCommunityCard(item)));
  } catch (err) {
    listEl.innerHTML = `<p>${err.message}</p>`;
  }
}

function showCommunityRegistry(show) {
  el("communityStories").hidden = show;
  el("communityRegistry").hidden = !show;
  el("communityStoriesTab").setAttribute("aria-selected", String(!show));
  el("communityRegistryTab").setAttribute("aria-selected", String(show));
  if (show) {
    return loadRegistry();
  }
  return loadStories();
}

function openCommunity(showRegistry = false) {
  if (state.currentStep !== 5) {
    state.previousStepBeforeStories = state.currentStep;
  }
  goToStep(5);
  return showCommunityRegistry(showRegistry);
}

function renderHomeStorySearchResults() {
  const results = el("homeSearchResults");
  if (state.homeSearchError) {
    results.textContent = state.homeSearchError;
    return;
  }

  const query = el("homeStorySearch").value.trim().toLocaleLowerCase("pt-BR");
  const matches = state.homeSearchStories.filter((story) =>
    [story.title, story.message, story.alias, story.scam_type, story.age_band]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase("pt-BR")
      .includes(query),
  );
  results.replaceChildren();

  if (!matches.length) {
    const empty = document.createElement("p");
    empty.textContent = query
      ? "Nenhum relato encontrado. Tente outro assunto."
      : "Ainda não há relatos publicados.";
    results.append(empty);
    return;
  }

  matches.forEach((story) => {
    const button = document.createElement("button");
    button.className = "story-search-result";
    button.type = "button";

    const title = document.createElement("strong");
    title.textContent = story.title || "Relato da comunidade";

    const excerpt = document.createElement("span");
    const message = story.message || "";
    excerpt.textContent = message.length > 150 ? `${message.slice(0, 150)}…` : message;

    const meta = document.createElement("small");
    meta.textContent = [story.alias, story.time_label || "Comunidade"].filter(Boolean).join(" · ");

    button.append(title, excerpt, meta);
    button.addEventListener("click", () => openCommunityStory(story.id));
    results.append(button);
  });
}

async function loadHomeStorySearch() {
  const results = el("homeSearchResults");
  const requestId = ++state.homeSearchRequestId;
  state.homeSearchError = "";
  results.setAttribute("aria-busy", "true");
  results.textContent = "Carregando relatos da comunidade...";

  try {
    const data = await fetchJson("/api/stories?kind=stories");
    if (requestId !== state.homeSearchRequestId) return;
    state.homeSearchStories = data.stories || [];
    renderHomeStorySearchResults();
  } catch (error) {
    if (requestId !== state.homeSearchRequestId) return;
    state.homeSearchError = error.message;
    renderHomeStorySearchResults();
  } finally {
    if (requestId === state.homeSearchRequestId) {
      results.setAttribute("aria-busy", "false");
    }
  }
}

async function openCommunityStory(storyId) {
  state.storyFilterMatch = false;
  el("btnFilterAll").classList.add("is-selected");
  el("btnFilterMatch").classList.remove("is-selected");
  await openCommunity(false);

  const card = [...el("storiesList").querySelectorAll(".story-card")].find(
    (item) => item.dataset.storyId === String(storyId),
  );
  if (!card) {
    showToast("Este relato não está disponível na comunidade agora.");
    return;
  }

  card.tabIndex = -1;
  card.focus({ preventScroll: true });
  card.scrollIntoView({ behavior: "smooth", block: "center" });
}

async function generateSolutionKit(scamType, button) {
  button.disabled = true;
  state.selectedType = scamType;
  try {
    const data = await fetchJson("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scam_type: scamType,
        minutes_ago: 9999,
        description: "",
      }),
    });
    renderAnalysis(data);
    goToStep(3);
  } catch (error) {
    showToast(error.message);
  } finally {
    button.disabled = false;
  }
}

/* ---------------- PERFIL MODAL, PROTEÇÃO E NOTIFICAÇÕES ---------------- */

function openProfileDialog(kind) {
  const user = state.currentUser || { mode: "guest", alias: "Anônimo" };
  if (kind === "stories" && user.mode === "guest") return;

  el("profileMenu").hidden = true;
  el("profileToggle").setAttribute("aria-expanded", "false");

  const body = el("profileDialogBody");
  body.replaceChildren();

  const titles = {
    settings: "Configurações e Acessibilidade",
    stories: "Meus relatos",
    support: "Suporte e ajuda",
  };
  el("profileDialogTitle").textContent = titles[kind] || "Perfil";

  const addPara = (txt) => {
    const p = document.createElement("p");
    p.textContent = txt;
    body.append(p);
  };

  if (kind === "settings") {
    addPara("Ajuste o tamanho da letra ou ouça a leitura da tela em voz alta:");
    body.append(el("btnFontToggle"), el("btnSpeakScreen"));
    addPara("Seu pseudônimo e avatar ajudam a proteger sua identidade dentro da comunidade.");
  } else if (kind === "stories") {
    addPara("Carregando seus relatos publicados...");
    fetchJson("/api/stories?mine=1")
      .then((data) => {
        body.replaceChildren();
        const mine = data.stories || [];
        if (!mine.length) {
          addPara("Você ainda não publicou nenhum relato. Compartilhe sua experiência na aba Relatar quando quiser.");
          return;
        }
        mine.forEach((x) => {
          const card = document.createElement("article");
          card.className = "story-card";
          if (x.title) {
            const h = document.createElement("strong");
            h.textContent = x.title;
            card.append(h);
          }
          const p = document.createElement("p");
          p.textContent = x.message;
          card.append(p);
          body.append(card);
        });
      })
      .catch(() => {
        body.replaceChildren();
        addPara("Não foi possível carregar seus relatos agora.");
      });
  } else {
    addPara("Precisa de ajuda imediata? Use o fluxo 'Sofri um golpe' na tela inicial para gerar roteiros do banco e B.O., ou converse com a Lila.");
    addPara("Em situações de emergência policial, ligue 190. Para denúncias de violência contra a mulher, ligue 180.");
    addPara("Este protótipo oferece orientações informativas e não substitui canais oficiais de bancos ou autoridades.");
  }

  el("profileAppearance").hidden = kind !== "settings";
  el("profileDialog").showModal();
}

function restoreUtilitiesToTopbar() {
  const actions = document.querySelector(".topbar-actions");
  const notifBtn = el("notificationBtn");
  if (actions && notifBtn) {
    actions.insertBefore(el("btnFontToggle"), notifBtn);
    actions.insertBefore(el("btnSpeakScreen"), notifBtn);
  }
}

function setupProtectionToggles() {
  const pairs = [
    ["blockSites", "siteStatus", "alerta_lila_block_sites"],
    ["blockCalls", "callStatus", "alerta_lila_block_calls"],
  ];
  pairs.forEach(([inputId, statusId, storageKey]) => {
    const checkbox = el(inputId);
    const status = el(statusId);
    if (!checkbox || !status) return;
    const saved = localStorage.getItem(storageKey) === "true";
    checkbox.checked = saved;
    status.hidden = !saved;
    checkbox.onchange = () => {
      localStorage.setItem(storageKey, String(checkbox.checked));
      status.hidden = !checkbox.checked;
    };
  });
}

function syncAppearanceControls() {
  const darkMode = document.body.classList.contains(APPEARANCE_MODES.dark.className);
  const highContrast = document.body.classList.contains(APPEARANCE_MODES.contrast.className);

  document.querySelectorAll("[data-appearance-mode]").forEach((button) => {
    const mode = APPEARANCE_MODES[button.dataset.appearanceMode];
    if (!mode) return;
    const enabled = document.body.classList.contains(mode.className);
    button.setAttribute("aria-pressed", String(enabled));
    button.textContent = `${mode.label}: ${enabled ? "ativado" : "desativado"}`;
  });

  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) {
    themeColor.content = darkMode ? (highContrast ? "#000000" : "#14121a") : highContrast ? "#ffffff" : "#6925c9";
  }
}

function setupAppearanceControls() {
  Object.values(APPEARANCE_MODES).forEach((mode) => {
    document.body.classList.toggle(mode.className, localStorage.getItem(mode.storageKey) === "true");
  });

  document.querySelectorAll("[data-appearance-mode]").forEach((button) => {
    button.addEventListener("click", () => {
      const mode = APPEARANCE_MODES[button.dataset.appearanceMode];
      if (!mode) return;
      const enabled = !document.body.classList.contains(mode.className);
      document.body.classList.toggle(mode.className, enabled);
      localStorage.setItem(mode.storageKey, String(enabled));
      syncAppearanceControls();
    });
  });

  syncAppearanceControls();
}

/* ---------------- PWA INSTALL ---------------- */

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

/* ---------------- INICIALIZAÇÃO DOM ---------------- */

document.addEventListener("DOMContentLoaded", () => {
  setupAppearanceControls();

  // Avatares e hábitos do onboarding
  Object.entries(AVATARS).forEach(([name, symbol]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "avatar-option";
    b.textContent = symbol;
    b.title = name;
    b.setAttribute("aria-label", name);
    b.setAttribute("aria-pressed", String(name === state.selectedAvatar));
    b.onclick = () => {
      state.selectedAvatar = name;
      document.querySelectorAll(".avatar-option").forEach((x) => {
        x.setAttribute("aria-pressed", String(x === b));
      });
    };
    el("avatarCatalog").append(b);
  });

  HABITS.forEach(([label], idx) => {
    const lbl = document.createElement("label");
    lbl.className = "habit";
    const chk = document.createElement("input");
    chk.type = "checkbox";
    chk.value = String(idx);
    const span = document.createElement("span");
    span.textContent = label;
    chk.onchange = () => {
      const count = document.querySelectorAll("#habits input:checked").length;
      el("interestCount").textContent = `${count} selecionados`;
    };
    lbl.append(chk, span);
    el("habits").append(lbl);
  });

  // Olho da senha
  document.querySelectorAll(".password-eye").forEach((btn) => {
    btn.onclick = () => {
      const field = el(btn.dataset.password);
      const visible = field.type === "password";
      field.type = visible ? "text" : "password";
      btn.setAttribute("aria-pressed", String(visible));
      btn.setAttribute("aria-label", visible ? "Ocultar senha" : "Mostrar senha");
    };
  });

  el("showRegister").onclick = () => {
    showAccessPanel("registerPanel");
    rollAlias();
  };
  el("showLogin").onclick = () => showAccessPanel("loginPanel");
  el("rollAlias").onclick = rollAlias;

  el("loginForm").onsubmit = async (e) => {
    e.preventDefault();
    setAccessError("");
    try {
      const user = await fetchJson("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alias: el("loginAlias").value.trim(),
          password: el("loginPassword").value,
        }),
      });
      enterApp(user);
    } catch (err) {
      setAccessError(err.message);
    }
  };

  el("registerForm").onsubmit = async (e) => {
    e.preventDefault();
    setAccessError("");
    const pw = el("newPassword").value;
    const confirm = el("confirmPassword").value;
    if (pw && pw !== confirm) {
      setAccessError("As senhas não conferem.");
      return;
    }
    try {
      const user = await fetchJson("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alias: el("generatedAlias").value.trim(),
          avatar: state.selectedAvatar,
          password: pw,
        }),
      });
      state.currentUser = user;
      showAccessPanel("mappingPanel");
    } catch (err) {
      setAccessError(err.message);
    }
  };

  el("mappingForm").onsubmit = async (e) => {
    e.preventDefault();
    setAccessError("");
    const selected = [...document.querySelectorAll("#habits input:checked")].map((c) => Number(c.value));
    try {
      const res = await fetchJson("/api/auth/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          age: el("ageRange").value,
          gender: el("gender").value,
          habits: selected,
        }),
      });
      if (res.user) state.currentUser = res.user;
      el("riskPreview").textContent = selected.length
        ? "Atenção especial: " + selected.map((i) => HABITS[i][1]).join(" · ")
        : "Você receberá orientações gerais de prevenção.";
      showAccessPanel("readyPanel");
    } catch (err) {
      setAccessError(err.message);
    }
  };

  el("tutorialYes").onclick = () => showAccessPanel("tutorialPanel");
  ["tutorialNo", "tutorialPlay", "tutorialSkip"].forEach((id) => {
    el(id).onclick = () => enterApp(state.currentUser || { alias: "Anônimo", avatar: "anonimo", mode: "guest" });
  });

  el("guestBtn").onclick = async () => {
    setAccessError("");
    try {
      const user = await fetchJson("/api/auth/guest", { method: "POST" });
      enterApp(user, 1);
    } catch (err) {
      setAccessError(err.message);
    }
  };

  el("urgentGuestBtn").onclick = async () => {
    setAccessError("");
    try {
      const user = await fetchJson("/api/auth/guest", { method: "POST" });
      enterApp(user, 2);
    } catch (err) {
      setAccessError(err.message);
    }
  };

  el("logoutBtn").onclick = async () => {
    await fetchJson("/api/auth/logout", { method: "POST" }).catch(() => {});
    el("appArea").hidden = true;
    el("accessArea").hidden = false;
    showAccessPanel("loginPanel");
  };

  // Perfil e Notificações
  el("profileToggle").onclick = () => {
    const menu = el("profileMenu");
    menu.hidden = !menu.hidden;
    el("profileToggle").setAttribute("aria-expanded", String(!menu.hidden));
  };

  document.addEventListener("click", (e) => {
    if (!e.target.closest("#profileMenu, #profileToggle")) {
      el("profileMenu").hidden = true;
      el("profileToggle").setAttribute("aria-expanded", "false");
    }
  });

  document.querySelectorAll("[data-profile]").forEach((btn) => {
    btn.onclick = () => openProfileDialog(btn.dataset.profile);
  });

  el("closeProfile").onclick = () => el("profileDialog").close();
  el("profileDialog").addEventListener("close", restoreUtilitiesToTopbar);

  el("notificationBtn").onclick = () => {
    state.previousStepBeforeNotifications = state.currentStep;
    const badge = el("notifBadge");
    if (badge) badge.hidden = true;
    goToStep(7);
  };
  el("btnNotifCommunity").onclick = () => openCommunity(false);
  el("btnNotifLila").onclick = openLilaChat;

  // Acessibilidade e Voz
  if ("speechSynthesis" in window) {
    pickFemalePtVoice();
    window.speechSynthesis.addEventListener("voiceschanged", pickFemalePtVoice);
  }

  el("btnFontToggle").onclick = (e) => {
    const isLarge = document.body.classList.toggle("large-font");
    e.currentTarget.setAttribute("aria-pressed", String(isLarge));
    e.currentTarget.textContent = isLarge ? "A- Letra normal" : "A+ Letra maior";
  };

  el("btnSpeakScreen").onclick = () => speakText(getScreenNarrationText());

  el("btnSpeakWelcome").onclick = () => {
    speakText(
      "Olá, eu sou a Lila, sua guia de segurança digital no Alerta Lila. " +
        "Você não está sozinha e a culpa não é sua. Você pode conversar comigo para tirar dúvidas " +
        "ou tocar em Sofri um golpe para montar seu plano de proteção agora."
    );
  };

  el("btnSpeakScript").onclick = () => speakText(el("bankScriptText").textContent);

  // Botão Voltar na Topbar
  el("btnTopBack").onclick = () => {
    if (state.currentStep === 7) {
      goToStep(state.previousStepBeforeNotifications || 1);
    } else if ([10, 11].includes(state.currentStep)) {
      goToStep(1);
    } else if (state.currentStep > 1) {
      goToStep(state.currentStep - 1);
    }
  };

  // Navegação Home -> Fluxos
  el("btnStartNow").onclick = () => goToStep(2);
  el("openLila").onclick = openLilaChat;
  el("btnJumpStories").onclick = () => openCommunity(false);
  el("homePhoto").onclick = () => {
    goToStep(2);
    el("screenshotInput").click();
  };
  el("homeSimilarStories").onclick = () => {
    el("homeStorySearch").value = "";
    goToStep(11);
    loadHomeStorySearch();
  };
  el("homeStorySearch").oninput = renderHomeStorySearchResults;
  el("homeAllStories").onclick = () => openCommunity(false);
  el("homeSolutions").onclick = () => goToStep(10);

  SOLUTION_OPTIONS.forEach(([scamType, title, description]) => {
    const button = document.createElement("button");
    button.className = "solution-option";
    button.type = "button";
    const heading = document.createElement("strong");
    heading.textContent = title;
    const detail = document.createElement("small");
    detail.textContent = description;
    button.append(heading, detail);
    button.addEventListener("click", () => generateSolutionKit(scamType, button));
    el("solutionOptions").append(button);
  });

  // Triagem Multimodal (Passo 2)
  el("btnDictate").onclick = () => {
    startVoiceDictation(el("descriptionInput"), el("btnDictate"), el("dictateLabel"), "Falar pelo microfone");
  };

  el("screenshotInput").onchange = (e) => {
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
  };

  el("btnRemoveScreenshot").onclick = () => {
    state.analysis = null;
    state.screenshotFile = null;
    el("screenshotInput").value = "";
    el("screenshotName").textContent = "Conversa, Pix ou boleto suspeito";
    el("screenshotPreviewWrap").hidden = true;
  };

  document.querySelectorAll(".scam-tile").forEach((tile) => {
    tile.onclick = () => {
      document.querySelectorAll(".scam-tile").forEach((t) => t.classList.remove("is-selected"));
      tile.classList.add("is-selected");
      state.selectedType = tile.dataset.type;
      state.analysis = null;
    };
  });

  document.querySelectorAll(".time-pills .pill-btn").forEach((pill) => {
    pill.onclick = () => {
      document.querySelectorAll(".time-pills .pill-btn").forEach((p) => p.classList.remove("is-selected"));
      pill.classList.add("is-selected");
      state.minutesAgo = Number(pill.dataset.minutes);
      state.analysis = null;
    };
  });

  el("descriptionInput").oninput = () => {
    state.analysis = null;
  };

  el("btnGenerateKit").onclick = () => generateRescueKit(3);

  document.querySelectorAll("[data-prev]").forEach((btn) => {
    btn.onclick = () => goToStep(Number(btn.dataset.prev));
  });

  document.querySelectorAll("[data-next]").forEach((btn) => {
    btn.onclick = () => goToStep(Number(btn.dataset.next));
  });

  // Copiar roteiros
  document.querySelectorAll(".btn-copy").forEach((btn) => {
    btn.onclick = async () => {
      const target = el(btn.dataset.copyTarget);
      if (!target) return;
      try {
        await navigator.clipboard.writeText(target.textContent.trim());
        showToast("Texto copiado! Agora é só colar.");
      } catch {
        showToast("Selecione o texto e copie manualmente.");
      }
    };
  });

  // WhatsApp apoio
  document.querySelectorAll("#relationPills .pill-btn").forEach((pill) => {
    pill.onclick = () => {
      document.querySelectorAll("#relationPills .pill-btn").forEach((p) => p.classList.remove("is-selected"));
      pill.classList.add("is-selected");
      state.relation = pill.dataset.relation;
      updateWhatsappMessage();
    };
  });

  el("recipientName").oninput = () => {
    clearTimeout(updateWhatsappMessage._timer);
    updateWhatsappMessage._timer = setTimeout(updateWhatsappMessage, 250);
  };

  el("btnGoToStories").onclick = () => {
    state.storyFilterMatch = true;
    el("btnFilterMatch").classList.add("is-selected");
    el("btnFilterAll").classList.remove("is-selected");
    openCommunity(false);
  };

  // Comunidade (Passo 5)
  el("communityStoriesTab").onclick = () => showCommunityRegistry(false);
  el("communityRegistryTab").onclick = () => showCommunityRegistry(true);

  el("btnFilterMatch").onclick = () => {
    state.storyFilterMatch = true;
    el("btnFilterMatch").classList.add("is-selected");
    el("btnFilterAll").classList.remove("is-selected");
    loadStories();
  };

  el("btnFilterAll").onclick = () => {
    state.storyFilterMatch = false;
    el("btnFilterAll").classList.add("is-selected");
    el("btnFilterMatch").classList.remove("is-selected");
    loadStories();
  };

  el("btnCommunityWrite").onclick = () => {
    el("reportType").value = state.selectedType || "pix_transferencia";
    el("reportIndicator").hidden = true;
    goToStep(9);
  };

  el("btnRegistryReport").onclick = () => {
    el("reportType").value = "site";
    el("reportIndicator").hidden = false;
    goToStep(9);
  };

  el("btnBackFromStories").onclick = () => goToStep(state.previousStepBeforeStories || 1);
  el("btnRestart").onclick = () => goToStep(1);

  // Chat da Lila (Passo 6)
  el("resetLila").onclick = startLilaChat;
  el("lilaForm").onsubmit = async (e) => {
    e.preventDefault();
    const input = el("lilaText");
    const text = input.value.trim();
    if (!text) return;

    state.lastLilaMessage = text;
    addLilaBubble(text, "user");
    input.value = "";
    el("lilaChoices").replaceChildren();

    try {
      const data = await fetchJson("/api/lila-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      if (data.suggested_scam_type) state.suggestedScamType = data.suggested_scam_type;
      (data.messages || []).forEach((msg) => addLilaBubble(msg, "lila"));
      renderLilaChoices(data.choices || []);
    } catch (err) {
      showToast(err.message);
    }
  };

  el("lilaPhoto").onclick = () => {
    goToStep(2);
    showToast("Envie o print aqui para a Lila analisar.");
  };

  el("lilaAudio").onclick = () => {
    startVoiceDictation(el("lilaText"), el("lilaAudio"), null);
  };

  // Proteção Digital (Passo 8)
  setupProtectionToggles();
  el("openRegistry").onclick = () => openCommunity(true);

  // Relatar / Denunciar (Passo 9)
  el("reportType").onchange = () => {
    const isRegistry = ["site", "numero"].includes(el("reportType").value);
    el("reportIndicator").hidden = !isRegistry;
  };

  el("btnDictateStory").onclick = () => {
    startVoiceDictation(el("storyMessageInput"), el("btnDictateStory"), el("btnDictateStory").querySelector("span"), "Ditar relato");
  };

  el("btnPublishStory").onclick = async () => {
    const type = el("reportType").value;
    const isRegistry = ["site", "numero"].includes(type);
    const title = el("reportTitle").value.trim();
    const message = el("storyMessageInput").value.trim();
    const indicator = el("reportValue").value.trim();

    if (!title || message.length < 10 || (isRegistry && !indicator)) {
      showToast("Preencha o título, um relato com pelo menos 10 caracteres e, se aplicável, o site ou número.");
      return;
    }

    const btn = el("btnPublishStory");
    btn.disabled = true;
    try {
      await fetchJson("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scam_type: type,
          title,
          message,
          indicator,
          age_band: isRegistry
            ? type === "site"
              ? "Site denunciado"
              : "Ligação suspeita"
            : el("storyAgeSelect").value,
        }),
      });
      el("reportTitle").value = "";
      el("storyMessageInput").value = "";
      el("reportValue").value = "";
      showToast("Publicado com segurança na comunidade!");
      openCommunity(isRegistry);
    } catch (err) {
      showToast(err.message);
    } finally {
      btn.disabled = false;
    }
  };

  // Bottom Navigation (5 abas)
  document.querySelectorAll(".tab-btn").forEach((tab) => {
    tab.onclick = () => {
      const target = tab.dataset.tab;
      if (target === "home") {
        goToStep(1);
      } else if (target === "lila") {
        openLilaChat();
      } else if (target === "community") {
        openCommunity(false);
      } else if (target === "report") {
        goToStep(9);
      } else if (target === "protection") {
        goToStep(8);
      }
    };
  });

  setupPwaInstall();

  // Verifica sessão existente
  fetchJson("/api/auth/me")
    .then((user) => {
      if (user && user.mode) {
        state.currentUser = user;
        if (user.pending) {
          showAccessPanel("mappingPanel");
        } else {
          enterApp(user);
        }
      }
    })
    .catch(() => {});
});
