const ui = Object.fromEntries(
  ['status', 'study', 'library', 'decks', 'scope', 'pending', 'shuffle', 'position',
    'progress-text', 'progress', 'card', 'side', 'question', 'answer', 'flip', 'grades',
    'wrong', 'hard', 'learn', 'complete', 'fullscreen'].map(id => [id, document.getElementById(id)])
);

const storageKey = 'flashcards-ifsp-learned-v1';
const counters = [];
let revealed = false;
let nextRevealAt = 0;
const themeKey = 'flashcards-ifsp-theme';

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const light = theme === 'light';
  const toggle = document.getElementById('theme-toggle');
  if (toggle) {
    toggle.textContent = light ? '☾ Escuro' : '☀ Claro';
    toggle.setAttribute('aria-pressed', String(light));
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f6f5f1' : '#12151c');
}

let initialTheme = 'dark';
try { initialTheme = localStorage.getItem(themeKey) === 'light' ? 'light' : 'dark'; } catch {}
applyTheme(initialTheme);
document.getElementById('theme-toggle')?.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
  applyTheme(theme);
  try { localStorage.setItem(themeKey, theme); } catch {}
});
let learned = new Set();
let currentScope;
let queue = [];
let focusTrigger;

function showStatus(message) {
  ui.status.textContent = message;
  ui.status.hidden = false;
}

function setAnswerVisible(visible) {
  revealed = Boolean(visible && queue.length);
  visible = revealed;
  ui.answer.textContent = visible ? queue[0].answer : '';
  ui.card.setAttribute('data-face', visible ? 'answer' : 'question');
  ui.answer.hidden = !visible;
  ui.grades.hidden = !visible;
  ui.flip.setAttribute('aria-expanded', String(visible));
  ui.flip.textContent = visible ? 'Ocultar resposta' : 'Mostrar resposta';
  ui.side.textContent = visible ? 'Pergunta e resposta' : 'Pergunta';
}

function showCard() {
  const card = queue[0];
  ui.position.textContent = queue.length === 1 ? '1 cartão na fila' : `${queue.length} cartões na fila`;
  ui.card.hidden = !card;
  ui.flip.hidden = !card;
  ui.complete.hidden = Boolean(card);
  setAnswerVisible(false);
  if (card) {
    ui.question.textContent = card.question;
    ui.answer.textContent = '';
  }
}

function refreshProgress() {
  for (const { scope, label } of counters) {
    const count = scope.allCards.filter(card => learned.has(card.id)).length;
    label.textContent = `${count}/${scope.allCards.length}`;
  }
  const count = currentScope.allCards.filter(card => learned.has(card.id)).length;
  ui['progress-text'].textContent = `${count}/${currentScope.allCards.length} aprendidos`;
  ui.progress.max = currentScope.allCards.length;
  ui.progress.value = count;
}

function startSession(scope) {
  currentScope = scope;
  ui.scope.textContent = scope.title;
  queue = scope.allCards.filter(card => !ui.pending.checked || !learned.has(card.id));
  refreshProgress();
  showCard();
}

function grade(result) {
  if (!revealed || !queue.length) return;
  setAnswerVisible(false);
  nextRevealAt = performance.now() + 350;
  const card = queue.shift();
  if (result === 'learn') {
    learned.add(card.id);
  } else {
    learned.delete(card.id);
    const position = result === 'hard' ? 5 : queue.length;
    queue.splice(position, 0, card);
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify([...learned]));
  } catch {
    showStatus('O navegador não conseguiu salvar o progresso. Ele ficará disponível nesta sessão.');
  }
  refreshProgress();
  showCard();
  ui.study.scrollIntoView({ block: 'nearest' });
  ui.scope.focus({ preventScroll: true });
}

function enterFocus(trigger) {
  focusTrigger = trigger;
  document.body.classList.add('study-focus');
  ui.fullscreen.textContent = 'Voltar aos baralhos';
  ui.scope.focus();
  if (document.fullscreenEnabled && !document.fullscreenElement) {
    // O navegador pode recusar a tela cheia. Nesse caso, o modo de estudo usa a área disponível.
    document.documentElement.requestFullscreen().catch(() => {});
  }
}

function leaveFocus() {
  document.body.classList.remove('study-focus');
  ui.fullscreen.textContent = 'Tela cheia';
  focusTrigger?.focus();
  if (document.fullscreenElement === document.documentElement) {
    document.exitFullscreen().catch(() => {});
  }
}

function addCounter(container, scope) {
  const count = document.createElement('span');
  count.className = 'count';
  container.append(count);
  counters.push({ scope, label: count });
}

function studyButton(scope, title, showCount = true) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'scope-button';
  const label = document.createElement('span');
  label.textContent = title;
  button.append(label);
  if (showCount) addCounter(button, scope);
  button.addEventListener('click', () => {
    startSession(scope);
    enterFocus(button);
  });
  return button;
}

function addTopic(parent, topic) {
  const row = document.createElement('div');
  row.className = 'topic';
  row.append(studyButton(topic, topic.title));
  for (const nested of topic.topics) addTopic(row, nested);
  parent.append(row);
}

function addLab(lab) {
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  const title = document.createElement('span');
  title.textContent = lab.title;
  summary.append(title);
  addCounter(summary, lab);
  details.append(summary, studyButton(lab, 'Estudar LAB completo', false));
  for (const topic of lab.topics) addTopic(details, topic);
  ui.decks.append(details);
}

function addLabPicker(labs) {
  const fieldset = document.createElement('fieldset');
  fieldset.style.cssText = 'border:1px solid var(--border);border-radius:.65rem;padding:.75rem;margin:0 0 .75rem;min-width:0';
  const legend = document.createElement('legend');
  legend.textContent = 'Combinar LABs';
  fieldset.append(legend);
  const selections = [];
  const controls = document.createElement('div');
  controls.style.cssText = 'display:flex;gap:.5rem;flex-wrap:wrap;margin:.4rem 0';
  const selectAll = document.createElement('button');
  selectAll.type = 'button';
  selectAll.textContent = 'Selecionar todos';
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.textContent = 'Limpar';
  controls.append(selectAll, clear);
  fieldset.append(controls);
  for (const lab of labs) {
    const label = document.createElement('label');
    label.className = 'pending';
    label.style.cssText = 'display:flex;cursor:pointer';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = lab.id;
    const title = document.createElement('span');
    title.textContent = lab.title;
    label.append(input, title);
    fieldset.append(label);
    selections.push({ lab, input });
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'scope-button primary';
  const selected = () => selections.filter(({ input }) => input.checked).map(({ lab }) => lab);
  const cardsFor = chosen => [...new Map(chosen.flatMap(lab => lab.allCards).map(card => [card.id, card])).values()];
  function refreshSelection() {
    const chosen = selected();
    const count = cardsFor(chosen).length;
    button.disabled = !chosen.length;
    button.textContent = chosen.length ? `Estudar seleção (${chosen.length} LABs · ${count} cartões)` : 'Selecione os LABs para estudar';
  }
  for (const { input } of selections) input.addEventListener('change', refreshSelection);
  selectAll.addEventListener('click', () => {
    for (const { input } of selections) input.checked = true;
    refreshSelection();
  });
  clear.addEventListener('click', () => {
    for (const { input } of selections) input.checked = false;
    refreshSelection();
  });
  button.addEventListener('click', () => {
    const chosen = selected();
    if (!chosen.length) return;
    startSession({ title: chosen.map(lab => lab.title).join(' + '), allCards: cardsFor(chosen) });
    enterFocus(button);
  });
  fieldset.append(button);
  refreshSelection();
  ui.decks.append(fieldset);
}

function collectCards(scope) {
  scope.allCards = [...scope.cards, ...scope.topics.flatMap(collectCards)];
  return scope.allCards;
}

async function start() {
  try {
    const response = await fetch('./cards.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const decks = await response.json();
    const all = { title: 'Todos os cartões', allCards: decks.flatMap(collectCards) };
    const labs = decks.filter(deck => !deck.standalone);
    const allLabs = { title: 'Todos os LABs', allCards: labs.flatMap(lab => lab.allCards) };
    addLabPicker(labs);
    ui.decks.append(studyButton(allLabs, allLabs.title));
    for (const deck of decks) {
      if (deck.standalone) ui.decks.append(studyButton(deck, deck.title));
      else addLab(deck);
    }
    ui.decks.append(studyButton(all, all.title));
    ui.status.hidden = true;
    try {
      learned = new Set(JSON.parse(localStorage.getItem(storageKey) ?? '[]'));
    } catch {
      showStatus('O progresso anterior não pôde ser carregado.');
    }
    startSession(allLabs);
    ui.study.hidden = false;
    ui.library.hidden = false;
  } catch {
    showStatus('Não foi possível carregar os cartões. Recarregue a página para tentar novamente.');
  }
}

ui.fullscreen.addEventListener('click', () => {
  if (document.body.classList.contains('study-focus')) leaveFocus();
  else enterFocus(ui.fullscreen);
});
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && document.body.classList.contains('study-focus')) leaveFocus();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !document.fullscreenElement && document.body.classList.contains('study-focus')) {
    leaveFocus();
  }
});
ui.pending.addEventListener('change', () => startSession(currentScope));
ui.flip.addEventListener('click', event => {
  if (!queue.length || (event.detail > 0 && performance.now() < nextRevealAt)) return;
  setAnswerVisible(!revealed);
});
for (const result of ['wrong', 'hard', 'learn']) {
  ui[result].addEventListener('click', () => grade(result));
}
ui.shuffle.addEventListener('click', () => {
  for (let i = queue.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  showCard();
});

start();
