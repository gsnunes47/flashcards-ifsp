const ui = Object.fromEntries(
  ['status', 'study', 'deck', 'shuffle', 'position', 'progress-text', 'progress',
    'side', 'question', 'answer', 'flip', 'learn', 'previous', 'next']
    .map(id => [id, document.getElementById(id)])
);

const storageKey = 'flashcards-ifsp-learned-v1';
let learned = new Set();
let decks;
let cards;
let index = 0;

function showCard() {
  const card = cards[index];
  ui.question.textContent = card.question;
  ui.answer.textContent = card.answer;
  setAnswerVisible(false);
  ui.position.textContent = `Cartão ${index + 1} de ${cards.length}`;
  ui.previous.disabled = index === 0;
  ui.next.disabled = index === cards.length - 1;
  showProgress();
}

function setAnswerVisible(visible) {
  ui.answer.hidden = !visible;
  ui.flip.setAttribute('aria-expanded', String(visible));
  ui.flip.textContent = visible ? 'Ocultar resposta' : 'Mostrar resposta';
  ui.side.textContent = visible ? 'Pergunta e resposta' : 'Pergunta';
}

function showProgress() {
  const marked = learned.has(cards[index].id);
  const count = cards.filter(card => learned.has(card.id)).length;
  ui.learn.setAttribute('aria-pressed', String(marked));
  ui.learn.textContent = marked ? '✓ Aprendi' : 'Aprendi';
  ui.progress.max = cards.length;
  ui.progress.value = count;
  ui['progress-text'].textContent = `${count} aprendidos`;
}

function selectDeck() {
  cards = [...decks.find(deck => deck.id === ui.deck.value).cards];
  index = 0;
  showCard();
}

async function start() {
  try {
    const response = await fetch('./cards.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const labs = await response.json();
    const all = labs.flatMap(lab => lab.cards);
    decks = [{ id: 'all', title: 'Todos os cartões', cards: all }, ...labs];
    for (const deck of decks) {
      ui.deck.add(new Option(deck.title, deck.id));
    }
    try {
      learned = new Set(JSON.parse(localStorage.getItem(storageKey) ?? '[]'));
    } catch {
      ui.status.textContent = 'O progresso anterior não pôde ser carregado.';
    }
    if (ui.status.textContent === 'Carregando cartões…') ui.status.hidden = true;
    selectDeck();
    ui.study.hidden = false;
  } catch {
    ui.status.textContent = 'Não foi possível carregar os cartões. Recarregue a página para tentar novamente.';
  }
}

ui.deck.addEventListener('change', selectDeck);
ui.flip.addEventListener('click', () => setAnswerVisible(ui.answer.hidden));
ui.learn.addEventListener('click', () => {
  const id = cards[index].id;
  if (learned.has(id)) learned.delete(id);
  else learned.add(id);
  try {
    localStorage.setItem(storageKey, JSON.stringify([...learned]));
  } catch {
    ui.status.textContent = 'O navegador não conseguiu salvar o progresso. Ele ficará disponível nesta sessão.';
    ui.status.hidden = false;
  }
  showProgress();
});
ui.previous.addEventListener('click', () => {
  index -= 1;
  showCard();
});
ui.next.addEventListener('click', () => {
  index += 1;
  showCard();
});
ui.shuffle.addEventListener('click', () => {
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  index = 0;
  showCard();
});

start();
