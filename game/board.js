"use strict";

// Board mechanics for Tile Tide: a 5x5 letter grid where words are traced
// through touching tiles (diagonals count). Accepted words wash their tiles
// away; each column falls and fresh letters rain in at the top.
const BOARD_SIZE = 5;

function randomLetter() {
  return LETTER_BAG[Math.floor(Math.random() * LETTER_BAG.length)];
}

function cellIndex(row, col) {
  return row * BOARD_SIZE + col;
}

function cellRow(index) {
  return Math.floor(index / BOARD_SIZE);
}

function cellCol(index) {
  return index % BOARD_SIZE;
}

function neighboursOf(index) {
  const row = cellRow(index);
  const col = cellCol(index);
  const result = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
        result.push(cellIndex(r, c));
      }
    }
  }
  return result;
}

function areNeighbours(a, b) {
  return neighboursOf(a).includes(b);
}

function shuffled(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Plants one dictionary word along a random self-avoiding path so every
// fresh board is guaranteed to hold playable words.
function plantWord(board, word) {
  const starts = shuffled(board.map((_, index) => index));
  for (const start of starts) {
    const path = [start];
    const used = new Set([start]);
    let placed = true;
    for (let step = 1; step < word.length; step += 1) {
      const options = shuffled(neighboursOf(path[path.length - 1])).filter(
        (next) => !used.has(next)
      );
      if (options.length === 0) {
        placed = false;
        break;
      }
      path.push(options[0]);
      used.add(options[0]);
    }
    if (placed) {
      path.forEach((index, i) => {
        board[index] = word[i];
      });
      return true;
    }
  }
  return false;
}

function countVowels(board) {
  return board.filter((letter) => VOWELS.has(letter)).length;
}

function topUpVowels(board, minimum) {
  let guard = 0;
  while (countVowels(board) < minimum && guard < 60) {
    guard += 1;
    const consonants = board
      .map((letter, index) => (VOWELS.has(letter) ? -1 : index))
      .filter((index) => index >= 0);
    if (consonants.length === 0) break;
    const pick = consonants[Math.floor(Math.random() * consonants.length)];
    board[pick] = ["a", "e", "i", "o", "u"][Math.floor(Math.random() * 5)];
  }
}

function makeBoard() {
  const board = Array.from({ length: BOARD_SIZE * BOARD_SIZE }, () => randomLetter());
  const plantable = WORD_LIST.filter((word) => word.length >= 4 && word.length <= 6);
  const picks = shuffled(plantable).slice(0, 3);
  for (const word of picks) plantWord(board, word);
  topUpVowels(board, 8);
  return board;
}

// Finds a path of touching tiles spelling `word`, or null when the board
// cannot spell it. Depth-first search with backtracking.
function findPath(board, word) {
  const target = word.toLowerCase();
  const path = [];
  const used = new Set();

  function search(position, at) {
    if (position === target.length) return true;
    const candidates =
      position === 0
        ? board.map((_, index) => index)
        : neighboursOf(at);
    for (const index of candidates) {
      if (used.has(index) || board[index] !== target[position]) continue;
      used.add(index);
      path.push(index);
      if (search(position + 1, index)) return true;
      path.pop();
      used.delete(index);
    }
    return false;
  }

  return search(0, -1) ? path.slice() : null;
}

// Removes the tiles of an accepted word, lets each column fall, and rains
// fresh letters in. The chain letter is guaranteed a place on the board.
function washAwayTiles(board, path, chainLetter) {
  const next = board.slice();
  for (const index of path) next[index] = null;

  for (let col = 0; col < BOARD_SIZE; col += 1) {
    const kept = [];
    for (let row = BOARD_SIZE - 1; row >= 0; row -= 1) {
      const letter = next[cellIndex(row, col)];
      if (letter !== null) kept.push(letter);
    }
    for (let row = BOARD_SIZE - 1; row >= 0; row -= 1) {
      next[cellIndex(row, col)] = kept.length > 0 ? kept.shift() : randomLetter();
    }
  }

  if (chainLetter && !next.includes(chainLetter)) {
    const spot = Math.floor(Math.random() * next.length);
    next[spot] = chainLetter;
  }
  topUpVowels(next, 7);
  return next;
}

// Finds a playable dictionary word for the current chain letter, preferring
// longer words so a hint feels generous. Returns { word, path } or null.
function findHintWord(board, chainLetter) {
  const pool = chainLetter ? wordsStartingWith(chainLetter) : WORD_LIST.slice();
  const ordered = shuffled(pool).sort((a, b) => b.length - a.length);
  for (const word of ordered) {
    if (word.length < 3 || word.length > 7) continue;
    const path = findPath(board, word);
    if (path) return { word, path };
  }
  return null;
}

function boardHasPlay(board, chainLetter) {
  return findHintWord(board, chainLetter) !== null;
}
