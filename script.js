const PIECES = {
  white: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
  black: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" },
};

const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const resetBtn = document.getElementById("reset");

let board;
let turn;
let selected;
let legalTargets;
let castleRights;
let enPassant;
let gameOver;

function initialBoard() {
  const b = Array.from({ length: 8 }, () => Array(8).fill(null));
  const back = ["r", "n", "b", "q", "k", "b", "n", "r"];
  for (let c = 0; c < 8; c++) {
    b[0][c] = { type: back[c], color: "black" };
    b[1][c] = { type: "p", color: "black" };
    b[6][c] = { type: "p", color: "white" };
    b[7][c] = { type: back[c], color: "white" };
  }
  return b;
}

function inBounds(r, c) {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function findKing(b, color) {
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++) {
      const p = b[r][c];
      if (p && p.type === "k" && p.color === color) return [r, c];
    }
  return null;
}

function isSquareAttacked(b, r, c, byColor) {
  // Pawns
  const pawnDir = byColor === "white" ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = r + pawnDir, pc = c + dc;
    if (inBounds(pr, pc)) {
      const p = b[pr][pc];
      if (p && p.color === byColor && p.type === "p") return true;
    }
  }
  // Knights
  for (const [dr, dc] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) {
    const nr = r + dr, nc = c + dc;
    if (inBounds(nr, nc)) {
      const p = b[nr][nc];
      if (p && p.color === byColor && p.type === "n") return true;
    }
  }
  // Sliding pieces and king
  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];
  for (const [dr, dc] of dirs) {
    const diagonal = dr !== 0 && dc !== 0;
    let nr = r + dr, nc = c + dc, dist = 1;
    while (inBounds(nr, nc)) {
      const p = b[nr][nc];
      if (p) {
        if (p.color === byColor) {
          if (p.type === "q") return true;
          if (diagonal && p.type === "b") return true;
          if (!diagonal && p.type === "r") return true;
          if (dist === 1 && p.type === "k") return true;
        }
        break;
      }
      nr += dr;
      nc += dc;
      dist++;
    }
  }
  return false;
}

// Generate pseudo-legal moves for a piece (no check filtering yet)
function pseudoMoves(b, r, c, rights, ep) {
  const piece = b[r][c];
  const moves = [];
  const { type, color } = piece;
  const enemy = color === "white" ? "black" : "white";

  const addIfFree = (nr, nc) => {
    if (!inBounds(nr, nc)) return false;
    const t = b[nr][nc];
    if (!t) {
      moves.push({ from: [r, c], to: [nr, nc] });
      return true;
    }
    if (t.color === enemy) moves.push({ from: [r, c], to: [nr, nc] });
    return false;
  };

  const slide = (dr, dc) => {
    let nr = r + dr, nc = c + dc;
    while (addIfFree(nr, nc)) {
      nr += dr;
      nc += dc;
    }
  };

  if (type === "p") {
    const dir = color === "white" ? -1 : 1;
    const startRow = color === "white" ? 6 : 1;
    const promoRow = color === "white" ? 0 : 7;
    if (inBounds(r + dir, c) && !b[r + dir][c]) {
      moves.push({ from: [r, c], to: [r + dir, c] });
      if (r === startRow && !b[r + 2 * dir][c]) {
        moves.push({ from: [r, c], to: [r + 2 * dir, c] });
      }
    }
    for (const dc of [-1, 1]) {
      const nr = r + dir, nc = c + dc;
      if (!inBounds(nr, nc)) continue;
      const t = b[nr][nc];
      if (t && t.color === enemy) {
        moves.push({ from: [r, c], to: [nr, nc] });
      } else if (ep && ep[0] === nr && ep[1] === nc) {
        moves.push({ from: [r, c], to: [nr, nc], enPassant: true });
      }
    }
    // Mark promotions
    for (const m of moves) if (m.to[0] === promoRow && m.from[1] !== undefined && b[r][c].type === "p") m.promo = true;
  } else if (type === "n") {
    for (const [dr, dc] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) {
      addIfFree(r + dr, c + dc);
    }
  } else if (type === "b") {
    for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) slide(dr, dc);
  } else if (type === "r") {
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) slide(dr, dc);
  } else if (type === "q") {
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) slide(dr, dc);
  } else if (type === "k") {
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      addIfFree(r + dr, c + dc);
    }
    // Castling
    const row = color === "white" ? 7 : 0;
    if (r === row && c === 4 && !isSquareAttacked(b, row, 4, enemy)) {
      if (rights[color].k && !b[row][5] && !b[row][6] && b[row][7] && b[row][7].type === "r" && b[row][7].color === color
        && !isSquareAttacked(b, row, 5, enemy) && !isSquareAttacked(b, row, 6, enemy)) {
        moves.push({ from: [r, c], to: [row, 6], castle: "k" });
      }
      if (rights[color].q && !b[row][1] && !b[row][2] && !b[row][3] && b[row][0] && b[row][0].type === "r" && b[row][0].color === color
        && !isSquareAttacked(b, row, 3, enemy) && !isSquareAttacked(b, row, 2, enemy)) {
        moves.push({ from: [r, c], to: [row, 2], castle: "q" });
      }
    }
  }
  return moves;
}

// Apply a move to a board copy and return the new board
function applyMove(b, m) {
  const nb = b.map((row) => row.slice());
  const [fr, fc] = m.from;
  const [tr, tc] = m.to;
  const piece = { ...nb[fr][fc] };
  nb[fr][fc] = null;
  if (m.enPassant) nb[fr][tc] = null;
  if (m.castle) {
    const row = tr;
    if (m.castle === "k") {
      nb[row][5] = nb[row][7];
      nb[row][7] = null;
    } else {
      nb[row][3] = nb[row][0];
      nb[row][0] = null;
    }
  }
  if (m.promo) piece.type = "q";
  nb[tr][tc] = piece;
  return nb;
}

function legalMovesFor(b, r, c, rights, ep) {
  const color = b[r][c].color;
  return pseudoMoves(b, r, c, rights, ep).filter((m) => {
    const nb = applyMove(b, m);
    const kingPos = findKing(nb, color);
    const enemy = color === "white" ? "black" : "white";
    return !isSquareAttacked(nb, kingPos[0], kingPos[1], enemy);
  });
}

function allLegalMoves(color) {
  const moves = [];
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color) moves.push(...legalMovesFor(board, r, c, castleRights, enPassant));
    }
  return moves;
}

function render() {
  boardEl.innerHTML = "";
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = document.createElement("button");
      const isLight = (r + c) % 2 === 0;
      sq.className = "square " + (isLight ? "light" : "dark");
      sq.dataset.r = r;
      sq.dataset.c = c;

      const p = board[r][c];
      if (p) {
        const span = document.createElement("span");
        span.className = "piece " + p.color;
        span.textContent = PIECES[p.color][p.type];
        sq.appendChild(span);
      }
      if (selected && selected[0] === r && selected[1] === c) sq.classList.add("selected");
      const target = legalTargets.find((m) => m.to[0] === r && m.to[1] === c);
      if (target) {
        if (p) sq.classList.add("capture-target");
        else sq.classList.add("target");
      }
      sq.addEventListener("click", () => onSquareClick(r, c));
      boardEl.appendChild(sq);
    }
  }
}

function setStatus(text) {
  statusEl.textContent = text;
}

function endCheckStatus() {
  const moves = allLegalMoves(turn);
  const enemy = turn === "white" ? "black" : "white";
  const kingPos = findKing(board, turn);
  const inCheck = isSquareAttacked(board, kingPos[0], kingPos[1], enemy);
  const name = turn === "white" ? "White" : "Black";
  if (moves.length === 0) {
    gameOver = true;
    if (inCheck) {
      const winner = enemy === "white" ? "White" : "Black";
      setStatus(`Checkmate! ${winner} wins.`);
    } else {
      setStatus("Stalemate! It's a draw.");
    }
  } else if (inCheck) {
    setStatus(`${name} is in check.`);
  } else {
    setStatus(`${name} to move`);
  }
}

function onSquareClick(r, c) {
  if (gameOver) return;
  const p = board[r][c];

  // Try moving the selected piece
  if (selected) {
    const move = legalTargets.find((m) => m.to[0] === r && m.to[1] === c);
    if (move) {
      makeMove(move);
      return;
    }
  }

  // Select own piece
  if (p && p.color === turn) {
    selected = [r, c];
    legalTargets = legalMovesFor(board, r, c, castleRights, enPassant);
  } else {
    selected = null;
    legalTargets = [];
  }
  render();
}

function makeMove(m) {
  const [fr, fc] = m.from;
  const [tr, tc] = m.to;
  const piece = board[fr][fc];

  // Update castling rights
  if (piece.type === "k") {
    castleRights[turn].k = false;
    castleRights[turn].q = false;
  }
  if (piece.type === "r") {
    if (fr === 7 && fc === 0) castleRights.white.q = false;
    if (fr === 7 && fc === 7) castleRights.white.k = false;
    if (fr === 0 && fc === 0) castleRights.black.q = false;
    if (fr === 0 && fc === 7) castleRights.black.k = false;
  }
  if (tr === 7 && tc === 0) castleRights.white.q = false;
  if (tr === 7 && tc === 7) castleRights.white.k = false;
  if (tr === 0 && tc === 0) castleRights.black.q = false;
  if (tr === 0 && tc === 7) castleRights.black.k = false;

  // En passant target
  enPassant = null;
  if (piece.type === "p" && Math.abs(tr - fr) === 2) {
    enPassant = [(fr + tr) / 2, fc];
  }

  board = applyMove(board, m);
  selected = null;
  legalTargets = [];
  turn = turn === "white" ? "black" : "white";
  render();
  endCheckStatus();
}

function newGame() {
  board = initialBoard();
  turn = "white";
  selected = null;
  legalTargets = [];
  castleRights = {
    white: { k: true, q: true },
    black: { k: true, q: true },
  };
  enPassant = null;
  gameOver = false;
  render();
  endCheckStatus();
}

resetBtn.addEventListener("click", newGame);
newGame();
