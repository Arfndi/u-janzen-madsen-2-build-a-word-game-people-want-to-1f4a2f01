"use strict";

// Tile Tide game flow: trace a word, score it, then chain from its last
// letter while the board refills. Reach the target within the word budget.
const TARGET_SCORE = 260;
const WORD_BUDGET = 10;
const HINT_COST = 15;
const SHUFFLES_PER_GAME = 2;

const LENGTH_POINTS = { 3: 30, 4: 50, 5: 80, 6: 115, 7: 155 };
const RARE_LETTER_POINTS = { j: 8, q: 8, x: 8, z: 8, k: 4, v: 4, w: 4, y: 4 };

const elements = {
  board: document.getElementById("board"),
  chainLetter: document.getElementById("chain-letter"),
  currentWord: document.getElementById("current-word"),
  message: document.getElementById("message"),
  score: document.getElementById("score"),
  progressFill: document.getElementById("progress-fill"),
  wordsLeft: document.getElementById("words-left"),
  streak: document.getElementById("streak"),
  lastPoints: document.getElementById("last-points"),
  history: document.getElementById("history"),
  historyEmpty: document.getElementById("history-empty"),
  submitButton: document.getElementById("submit-button"),
  clearButton: document.getElementById("clear-button"),
  hintButton: document.getElementById("hint-button"),
  shuffleButton: document.getElementById("shuffle-button"),
  newGameButton: document.getElementById("new-game-button"),
  endOverlay: document.getElementById("end-overlay"),
  endTitle: document.getElementById("end-title"),
  endSummary: document.getElementById("end-summary"),
  endChain: document.getElementById("end-chain"),
  playAgainButton: document.getElementById("play-again-button")
};

const state = {
  board: [],
  path: [],
  typedWord: "",
  chainLetter: "",
  score: 0,
  wordsPlayed: 0,
  streak: 0,
  shufflesLeft: SHUFFLES_PER_GAME,
  hintPath: [],
  history: [],
  over: false
};

function currentWord() {
  if (state.path.length > 0) {
    return state.path.map((index) => state.board[index]).join("");
  }
  return state.typedWord;
}

function setMessage(text, kind) {
  elements.message.textContent = text;
  elements.message.className = kind ? `message ${kind}` : "message";
}

function renderBoard() {
  elements.board.innerHTML = "";
  state.board.forEach((letter, index) => {
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "tile";
    tile.textContent = letter.toUpperCase();
    tile.dataset.index = String(index);
    tile.setAttribute("role", "gridcell");
    tile.setAttribute("aria-label", `Tile ${letter.toUpperCase()}`);
    if (state.path.includes(index)) tile.classList.add("selected");
    if (state.hintPath.includes(index)) tile.classList.add("hint-path");
    if (state.chainLetter && letter === state.chainLetter) {
      tile.classList.add("chain-start");
    }
    tile.addEventListener("click", () => onTileClicked(index));
    elements.board.appendChild(tile);
  });
}

function renderStatus() {
  const word = currentWord();
  elements.currentWord.textContent = word ? word.toUpperCase() : "—";
  elements.chainLetter.textContent = state.chainLetter
    ? state.chainLetter.toUpperCase()
    : "ANY";
  elements.score.textContent = String(state.score);
  elements.progressFill.style.width = `${Math.min(100, (state.score / TARGET_SCORE) * 100)}%`;
  elements.wordsLeft.textContent = String(WORD_BUDGET - state.wordsPlayed);
  elements.streak.textContent = String(state.streak);
  elements.shuffleButton.textContent = `Shuffle (${state.shufflesLeft})`;
  elements.shuffleButton.disabled = state.shufflesLeft <= 0 || state.over;
  elements.submitButton.disabled = state.over || word.length < 3;
  elements.hintButton.disabled = state.over;
}

function renderHistory() {
  elements.history.innerHTML = "";
  elements.historyEmpty.hidden = state.history.length > 0;
  state.history.forEach((entry) => {
    const item = document.createElement("li");
    const wordSpan = document.createElement("strong");
    wordSpan.textContent = entry.word.toUpperCase();
    const pointsSpan = document.createElement("span");
    pointsSpan.className = "points";
    pointsSpan.textContent = ` +${entry.points}`;
    const arrowSpan = document.createElement("span");
    arrowSpan.className = "arrow";
    arrowSpan.textContent = ` → ${entry.word.slice(-1).toUpperCase()}`;
    item.append(wordSpan, pointsSpan, arrowSpan);
    elements.history.appendChild(item);
  });
}

function render() {
  renderBoard();
  renderStatus();
  renderHistory();
}

function clearSelection() {
  state.path = [];
  state.typedWord = "";
  state.hintPath = [];
  render();
}

function onTileClicked(index) {
  if (state.over) return;
  state.hintPath = [];
  const last = state.path[state.path.length - 1];
  if (index === last) {
    state.path.pop();
  } else if (state.path.includes(index)) {
    setMessage("That tile is already in your word.", "bad");
    render();
    return;
  } else if (state.path.length === 0 || areNeighbours(last, index)) {
    state.path.push(index);
    state.typedWord = "";
  } else {
    setMessage("Tiles must touch the last tile you picked.", "bad");
    render();
    return;
  }
  const word = currentWord();
  if (word.length >= 3) {
    setMessage(
      isWord(word)
        ? `"${word.toUpperCase()}" is a word. Play it when ready.`
        : "Keep going — that is not a listed word yet.",
      isWord(word) ? "good" : ""
    );
  } else {
    setMessage("Find a word of 3+ letters.");
  }
  render();
}

function scoreWord(word) {
  const base = LENGTH_POINTS[Math.min(word.length, 7)] || 30;
  let rare = 0;
  for (const letter of word) rare += RARE_LETTER_POINTS[letter] || 0;
  const chainBonus = state.chainLetter ? 10 * Math.min(state.streak + 1, 5) : 0;
  return { base, rare, chainBonus, total: base + rare + chainBonus };
}

function describeScore(word, parts) {
  const bits = [`${word.length} letters: ${parts.base}`];
  if (parts.rare > 0) bits.push(`rare letters: +${parts.rare}`);
  if (parts.chainBonus > 0) bits.push(`chain bonus: +${parts.chainBonus}`);
  return bits.join(" · ");
}

function endGame(won) {
  state.over = true;
  elements.endTitle.textContent = won ? "You win the tide" : "The tide wins";
  elements.endSummary.textContent = won
    ? `You reached ${state.score} points in ${state.wordsPlayed} words.`
    : `You scored ${state.score} of ${TARGET_SCORE} points in ${state.wordsPlayed} words.`;
  elements.endChain.textContent =
    state.history.length > 0
      ? `Your chain: ${state.history.map((entry) => entry.word.toUpperCase()).join(" → ")}`
      : "No words were played.";
  elements.endOverlay.hidden = false;
  render();
  elements.playAgainButton.focus();
}

function playWord() {
  if (state.over) return;
  const word = currentWord();
  if (word.length < 3) {
    setMessage("Words need at least 3 letters.", "bad");
    return;
  }
  if (state.chainLetter && word[0] !== state.chainLetter) {
    setMessage(`This word must start with ${state.chainLetter.toUpperCase()}.`, "bad");
    return;
  }
  if (!isWord(word)) {
    setMessage(`"${word.toUpperCase()}" is not in the word list.`, "bad");
    return;
  }
  const path = state.path.length > 0 ? state.path.slice() : findPath(state.board, word);
  if (!path) {
    setMessage("Those letters do not connect on this board.", "bad");
    return;
  }

  const parts = scoreWord(word);
  state.score += parts.total;
  state.wordsPlayed += 1;
  state.streak = state.chainLetter ? state.streak + 1 : 0;
  state.history.push({ word, points: parts.total });
  elements.lastPoints.textContent = `${word.toUpperCase()} scored ${parts.total} (${describeScore(word, parts)}).`;

  const nextLetter = word.slice(-1);
  state.chainLetter = nextLetter;
  state.board = washAwayTiles(state.board, path, nextLetter);
  state.path = [];
  state.typedWord = "";
  state.hintPath = [];

  if (state.score >= TARGET_SCORE) {
    setMessage(`${word.toUpperCase()} +${parts.total}. Target reached!`, "good");
    endGame(true);
    return;
  }
  if (state.wordsPlayed >= WORD_BUDGET) {
    setMessage(`${word.toUpperCase()} +${parts.total}. That was the last word.`, "good");
    endGame(false);
    return;
  }
  if (!boardHasPlay(state.board, state.chainLetter)) {
    setMessage(
      `${word.toUpperCase()} +${parts.total}. No ${nextLetter.toUpperCase()} word is hiding here — shuffle the board.`,
      "good"
    );
  } else {
    setMessage(
      `${word.toUpperCase()} +${parts.total}. Next word starts with ${nextLetter.toUpperCase()}.`,
      "good"
    );
  }
  render();
}

function useHint() {
  if (state.over) return;
  const hint = findHintWord(state.board, state.chainLetter);
  if (!hint) {
    setMessage("No playable word is hiding here. Try a shuffle.", "bad");
    render();
    return;
  }
  state.score = Math.max(0, state.score - HINT_COST);
  state.hintPath = hint.path;
  state.path = [];
  state.typedWord = "";
  elements.lastPoints.textContent = `Hint used (−${HINT_COST} points).`;
  setMessage(`Hint: the highlighted tiles spell ${hint.word.toUpperCase()}.`, "good");
  render();
}

function shuffleBoard() {
  if (state.over || state.shufflesLeft <= 0) return;
  state.shufflesLeft -= 1;
  state.board = makeBoard();
  if (state.chainLetter && !state.board.includes(state.chainLetter)) {
    state.board[Math.floor(Math.random() * state.board.length)] = state.chainLetter;
  }
  state.path = [];
  state.typedWord = "";
  state.hintPath = [];
  setMessage("Fresh letters washed in. The chain letter stays the same.");
  render();
}

function startGame() {
  state.board = makeBoard();
  state.path = [];
  state.typedWord = "";
  state.chainLetter = "";
  state.score = 0;
  state.wordsPlayed = 0;
  state.streak = 0;
  state.shufflesLeft = SHUFFLES_PER_GAME;
  state.hintPath = [];
  state.history = [];
  state.over = false;
  elements.endOverlay.hidden = true;
  elements.lastPoints.textContent = "Longer words and rare letters score more.";
  setMessage("Find a word of 3+ letters to begin.");
  render();
}

function onKeyDown(event) {
  if (state.over) return;
  if (event.key === "Enter") {
    event.preventDefault();
    playWord();
    return;
  }
  if (event.key === "Escape") {
    clearSelection();
    setMessage("Cleared. Find a word of 3+ letters.");
    return;
  }
  if (event.key === "Backspace") {
    event.preventDefault();
    if (state.path.length > 0) state.path.pop();
    else state.typedWord = state.typedWord.slice(0, -1);
    state.hintPath = [];
    render();
    return;
  }
  if (/^[a-zA-Z]$/.test(event.key)) {
    state.path = [];
    state.hintPath = [];
    state.typedWord = (state.typedWord + event.key.toLowerCase()).slice(0, 12);
    const word = state.typedWord;
    if (word.length >= 3) {
      if (state.chainLetter && word[0] !== state.chainLetter) {
        setMessage(`This word must start with ${state.chainLetter.toUpperCase()}.`, "bad");
      } else if (isWord(word) && findPath(state.board, word)) {
        setMessage(`"${word.toUpperCase()}" is on the board. Press Enter to play it.`, "good");
      } else if (isWord(word)) {
        setMessage("That word is listed, but its letters do not connect here.", "bad");
      } else {
        setMessage("Keep typing — that is not a listed word yet.");
      }
    }
    render();
  }
}

elements.submitButton.addEventListener("click", playWord);
elements.clearButton.addEventListener("click", () => {
  clearSelection();
  setMessage("Cleared. Find a word of 3+ letters.");
});
elements.hintButton.addEventListener("click", useHint);
elements.shuffleButton.addEventListener("click", shuffleBoard);
elements.newGameButton.addEventListener("click", startGame);
elements.playAgainButton.addEventListener("click", startGame);
document.addEventListener("keydown", onKeyDown);

startGame();
