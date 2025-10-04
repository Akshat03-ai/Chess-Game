/* -------------------------
   Chess core data & UI
   ------------------------- */
const boardEl = document.getElementById('board');
const statusEl = document.getElementById('status');
const substatusEl = document.getElementById('substatus');
const undoBtn = document.getElementById('undo');
const resetBtn = document.getElementById('reset');
const flipBtn = document.getElementById('flipBtn');
const playWithAIBox = document.getElementById('playWithAI');
const aiDepthInput = document.getElementById('aiDepth');
const aiDelayInput = document.getElementById('aiDelay');
const aiPlaysSelect = document.getElementById('aiPlays');
const whiteCapsEl = document.getElementById('whiteCaps');
const blackCapsEl = document.getElementById('blackCaps');
const promoModal = document.getElementById('promoModal');

const pieceSymbols = {
  P: "♙", R: "♖", N: "♘", B: "♗", Q: "♕", K: "♔",
  p: "♟", r: "♜", n: "♞", b: "♝", q: "♛", k: "♚"
};

let board = [];
let history = [];
let selected = null;
let legalMoves = [];
let whiteToMove = true;
let flipped = false;
let whiteCaptures = [];
let blackCaptures = [];
let enPassantTarget = null; // square [r,c] where en passant capture is possible
let castlingRights = { wK:true, wQ:true, bK:true, bQ:true };
let gameOver = false;

/* starting position */
const initialPosition = [
  ["r","n","b","q","k","b","n","r"],
  ["p","p","p","p","p","p","p","p"],
  ["","","","","","","",""],
  ["","","","","","","",""],
  ["","","","","","","",""],
  ["","","","","","","",""],
  ["P","P","P","P","P","P","P","P"],
  ["R","N","B","Q","K","B","N","R"]
];

/* utilities */
function cloneBoard(b){ return JSON.parse(JSON.stringify(b)); }
function inBounds(r,c){ return r>=0 && r<8 && c>=0 && c<8; }
function isWhitePiece(p){ return p && p === p.toUpperCase(); }
function isBlackPiece(p){ return p && p === p.toLowerCase(); }

/* init/reset */
function init(){
  board = cloneBoard(initialPosition);
  history = [];
  selected = null;
  legalMoves = [];
  whiteToMove = true;
  flipped = false;
  whiteCaptures = [];
  blackCaptures = [];
  enPassantTarget = null;
  castlingRights = { wK:true, wQ:true, bK:true, bQ:true };
  gameOver = false;
  updateStatus();
  render();
  updateCapturedUI();
}

/* render */
function render(){
  boardEl.innerHTML = '';
  for(let r=0;r<8;r++){
    for(let c=0;c<8;c++){
      const displayR = flipped ? 7 - r : r;
const displayC = flipped ? 7 - c : c;
const sq = document.createElement('div');
sq.classList.add('square');
const isDark = (displayR + displayC) % 2 !== 0;
sq.classList.add(isDark ? 'dark' : 'light');

// store the actual board coords for debugging / clarity
sq.dataset.r = displayR; 
sq.dataset.c = displayC;

// show the piece at the display coords (not the raw r,c)
const piece = board[displayR][displayC];
if (piece) {
  sq.innerText = pieceSymbols[piece] || piece;
  // bigger pieces: change multiplier here 
  sq.style.fontSize = 'calc(var(--sq-size) * 0.66)';
}

// highlight using display coords
if (selected && legalMoves.some(m => m[0] === displayR && m[1] === displayC)) sq.classList.add('highlight');

// make clicks refer to the underlying square
sq.addEventListener('click', () => handleClick(displayR, displayC));
boardEl.appendChild(sq);

    }
  }
}

/* status */
function updateStatus(msg){
  if(msg) { statusEl.innerText = msg; return; }
  if(gameOver) { /* determined elsewhere */ return; }
  statusEl.innerText = whiteToMove ? 'White to move' : 'Black to move';
  substatusEl.innerText = '';
}

/* handle click */
function handleClick(r,c){
  if(gameOver) return;
  const piece = board[r][c];
  const isWhite = piece && isWhitePiece(piece);
  const isBlack = piece && isBlackPiece(piece);

  if(selected){
    if(legalMoves.some(m => m[0]===r && m[1]===c)){
      makeMove(selected[0], selected[1], r, c);
      selected = null; legalMoves = [];
      return;
    } else {
      selected = null; legalMoves = [];
    }
  }

  // select a piece of side to move
  if((whiteToMove && isWhite) || (!whiteToMove && isBlack)){
    selected = [r,c];
    legalMoves = getLegalMovesFiltered(r,c);
  } else {
    selected = null; legalMoves = [];
  }
  render();
}

/* push history snapshot (deep) */
function pushHistory(moveRecord){
  history.push({
    board: cloneBoard(board),
    whiteToMove,
    enPassantTarget: enPassantTarget ? [...enPassantTarget] : null,
    castlingRights: {...castlingRights},
    whiteCaptures: [...whiteCaptures],
    blackCaptures: [...blackCaptures],
    moveRecord
  });
}

/* undo */
function undo(){
  if(history.length===0) return;
  const last = history.pop();
  board = last.board;
  whiteToMove = last.whiteToMove;
  enPassantTarget = last.enPassantTarget;
  castlingRights = last.castlingRights;
  whiteCaptures = last.whiteCaptures;
  blackCaptures = last.blackCaptures;
  gameOver = false;
  selected = null; legalMoves = [];
  updateCapturedUI();
  updateStatus();
  render();
}

/* move application including castling, en-passant, promotion */
function makeMove(fr,fc,tr,tc, promotionChoice=null){
  const piece = board[fr][fc];
  if(!piece) return;
  const target = board[tr][tc];

  // save before changing
  pushHistory({ from:[fr,fc], to:[tr,tc], piece, captured:target, promotionChoice });

  // reset enPassantTarget unless a double pawn move sets it later
  let prevEnPassant = enPassantTarget ? [...enPassantTarget] : null;
  enPassantTarget = null;

  // Handle castling (king moves two squares)
  if(piece.toLowerCase() === 'k' && Math.abs(tc-fc) === 2){
    // king side or queen side
    if(tc > fc){
      // kingside
      board[tr][tc] = piece;
      board[fr][fc] = '';
      // rook moves from h to f
      board[tr][tc-1] = board[tr][7];
      board[tr][7] = '';
    } else {
      // queenside: rook from a to d
      board[tr][tc] = piece;
      board[fr][fc] = '';
      board[tr][tc+1] = board[tr][0];
      board[tr][0] = '';
    }
    // update castling rights for side
    if(isWhitePiece(piece)){ castlingRights.wK=false; castlingRights.wQ=false; }
    else { castlingRights.bK=false; castlingRights.bQ=false; }
  }
  // en-passant capture (pawn moves diagonally to empty square which equals ep target)
  else if(piece.toLowerCase() === 'p' && !target && prevEnPassant && tr===prevEnPassant[0] && tc===prevEnPassant[1]){
    // capture pawn behind
    board[tr][tc] = piece;
    board[fr][fc] = '';
    // remove captured pawn
    const capR = whiteToMove ? tr+1 : tr-1;
    const captured = board[capR][tc];
    if(captured) {
      if(isWhitePiece(captured)) whiteCaptures.push(captured);
      else blackCaptures.push(captured);
    }
    board[capR][tc] = '';
  }
  else {
    // normal move
    board[tr][tc] = piece;
    board[fr][fc] = '';
    if(target){
      if(isWhitePiece(target)) whiteCaptures.push(target); else blackCaptures.push(target);
    }

    // double pawn move -> set enPassantTarget
    if(piece.toLowerCase() === 'p' && Math.abs(tr-fr) === 2){
      enPassantTarget = [(fr+tr)/2, fc]; // square behind pawn
    }

    // update castling rights if rook or king moved or rook captured
    if(piece === 'K'){ castlingRights.wK=false; castlingRights.wQ=false; }
    if(piece === 'k'){ castlingRights.bK=false; castlingRights.bQ=false; }
    if(piece === 'R'){
      if(fr===7 && fc===0) castlingRights.wQ=false;
      if(fr===7 && fc===7) castlingRights.wK=false;
    }
    if(piece === 'r'){
      if(fr===0 && fc===0) castlingRights.bQ=false;
      if(fr===0 && fc===7) castlingRights.bK=false;
    }
    if(target === 'R'){
      if(tr===7 && tc===0) castlingRights.wQ=false;
      if(tr===7 && tc===7) castlingRights.wK=false;
    }
    if(target === 'r'){
      if(tr===0 && tc===0) castlingRights.bQ=false;
      if(tr===0 && tc===7) castlingRights.bK=false;
    }
  }

  // Pawn promotion handling: if pawn reaches last rank
  if(board[tr][tc] && board[tr][tc].toLowerCase()==='p'){
    if((board[tr][tc] === 'P' && tr === 0) || (board[tr][tc] === 'p' && tr === 7)){
      // if promotionChoice provided (AI or forced), apply; otherwise show modal
      if(promotionChoice){
        board[tr][tc] = board[tr][tc] === 'P' ? promotionChoice.toUpperCase() : promotionChoice.toLowerCase();
      } else {
        // show modal & wait for choice
        showPromotionModal(board[tr][tc], (chosen) => {
          board[tr][tc] = board[tr][tc] === 'P' ? chosen.toUpperCase() : chosen.toLowerCase();
          afterMoveCleanup();
          maybeRunAI();
        });
        render(); updateCapturedUI();
        return; // pause move completion until user chooses
      }
    }
  }

  afterMoveCleanup();
  maybeRunAI();
}

/* finalize move bookkeeping */
function afterMoveCleanup(){
  whiteToMove = !whiteToMove;
  selected = null; 
  legalMoves = [];

  const inCheck = isKingInCheck(whiteToMove ? 'w' : 'b');
  const side = whiteToMove ? 'white' : 'black';
  const hasLegal = sideHasAnyLegalMoves(whiteToMove);

  // Treat stalemate as checkmate win for the opponent
  if (!hasLegal) {
    if (inCheck) {
      updateStatus((whiteToMove ? 'White' : 'Black') + ' is in checkmate. ' + (whiteToMove ? 'Black' : 'White') + ' wins!');
    } else {
      updateStatus((whiteToMove ? 'White' : 'Black') + ' is out of moves. ' + (whiteToMove ? 'Black' : 'White') + ' wins by stalemate!');
    }
    gameOver = true;
  } else {
    updateStatus();
    if (inCheck) substatusEl.innerText = (whiteToMove ? 'White' : 'Black') + ' is in check';
  }

  updateCapturedUI();
  render();
}

/* get legal moves then filtered for check */
function getLegalMovesFiltered(r,c){
  const pseudo = getLegalMoves(r,c);
  const legal = [];
  for(const m of pseudo){
    const [tr,tc] = m;
    // simulate
    const snapshot = cloneBoard(board);
    const piece = snapshot[r][c];
    const captured = snapshot[tr][tc];
    // handle special castling simulation: but simpler is to simulate same move steps as makeMove without saving history
    snapshot[tr][tc] = piece;
    snapshot[r][c] = '';
    // en-passant: if pawn moves diagonally to empty square and target equals enPassantTarget
    if(piece.toLowerCase()==='p' && !captured && enPassantTarget && tr===enPassantTarget[0] && tc===enPassantTarget[1]){
      const capR = isWhitePiece(piece) ? tr+1 : tr-1;
      snapshot[capR][tc] = '';
    }
    // castling rook movement
    if(piece.toLowerCase()==='k' && Math.abs(tc-c) === 2){
      if(tc > c){
        snapshot[tr][tc-1] = snapshot[tr][7];
        snapshot[tr][7] = '';
      } else {
        snapshot[tr][tc+1] = snapshot[tr][0];
        snapshot[tr][0] = '';
      }
    }
    // check if king of moving side in check after move
    const side = isWhitePiece(piece) ? 'w' : 'b';
    if(!kingInCheckAfterMove(snapshot, side)){
      legal.push(m);
    }
  }
  return legal;
}

/* generate pseudo-legal moves (ignores leaving king in check) */
function getLegalMoves(r,c){
  const piece = board[r][c];
  if(!piece) return [];
  const moves = [];
  const isWhite = isWhitePiece(piece);
  const dir = isWhite ? -1 : 1;

  const addIf = (nr,nc)=>{
    if(!inBounds(nr,nc)) return;
    const target = board[nr][nc];
    if(!target) moves.push([nr,nc]);
    else if(isWhite ? isBlackPiece(target) : isWhitePiece(target)) moves.push([nr,nc]);
  };

  switch(piece.toLowerCase()){
    case 'p':
      // forward
      if(inBounds(r+dir,c) && !board[r+dir][c]) {
        moves.push([r+dir,c]);
        // double
        if((isWhite && r===6) || (!isWhite && r===1)){
          if(!board[r+dir*2][c]) moves.push([r+dir*2,c]);
        }
      }
      // captures
      for(const dc of [-1,1]){
        const nr = r+dir, nc = c+dc;
        if(inBounds(nr,nc) && board[nr][nc]){
          const t = board[nr][nc];
          if(isWhite ? isBlackPiece(t) : isWhitePiece(t)) moves.push([nr,nc]);
        } else if(enPassantTarget && nr===enPassantTarget[0] && nc===enPassantTarget[1]){
          // en-passant capture square (capturing into empty square)
          moves.push([nr,nc]);
        }
      }
      break;

    case 'n':
      [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]].forEach(d=>{
        const nr=r+d[0], nc=c+d[1];
        addIf(nr,nc);
      });
      break;

    case 'b':
      [[-1,-1],[-1,1],[1,-1],[1,1]].forEach(d=>{
        let nr=r+d[0], nc=c+d[1];
        while(inBounds(nr,nc)){
          if(!board[nr][nc]) { moves.push([nr,nc]); nr+=d[0]; nc+=d[1]; continue; }
          if(isWhite ? isBlackPiece(board[nr][nc]) : isWhitePiece(board[nr][nc])) moves.push([nr,nc]);
          break;
        }
      });
      break;

    case 'r':
      [[-1,0],[1,0],[0,-1],[0,1]].forEach(d=>{
        let nr=r+d[0], nc=c+d[1];
        while(inBounds(nr,nc)){
          if(!board[nr][nc]) { moves.push([nr,nc]); nr+=d[0]; nc+=d[1]; continue; }
          if(isWhite ? isBlackPiece(board[nr][nc]) : isWhitePiece(board[nr][nc])) moves.push([nr,nc]);
          break;
        }
      });
      break;

    case 'q':
      [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]].forEach(d=>{
        let nr=r+d[0], nc=c+d[1];
        while(inBounds(nr,nc)){
          if(!board[nr][nc]) { moves.push([nr,nc]); nr+=d[0]; nc+=d[1]; continue; }
          if(isWhite ? isBlackPiece(board[nr][nc]) : isWhitePiece(board[nr][nc])) moves.push([nr,nc]);
          break;
        }
      });
      break;

    case 'k':
      for(let dr=-1; dr<=1; dr++) for(let dc=-1; dc<=1; dc++){
        if(dr===0 && dc===0) continue;
        const nr=r+dr, nc=c+dc; addIf(nr,nc);
      }
      // castling (only if not in check and squares empty and rights present)
      if(isWhitePiece(piece)){
        if(castlingRights.wK && board[7][5]==='' && board[7][6]==='' && !isSquareAttacked(7,4,'b') && !isSquareAttacked(7,5,'b') && !isSquareAttacked(7,6,'b')){
          moves.push([7,6]); // white kingside
        }
        if(castlingRights.wQ && board[7][1]==='' && board[7][2]==='' && board[7][3]==='' && !isSquareAttacked(7,4,'b') && !isSquareAttacked(7,3,'b') && !isSquareAttacked(7,2,'b')){
          moves.push([7,2]); // white queenside
        }
      } else {
        if(castlingRights.bK && board[0][5]==='' && board[0][6]==='' && !isSquareAttacked(0,4,'w') && !isSquareAttacked(0,5,'w') && !isSquareAttacked(0,6,'w')){
          moves.push([0,6]);
        }
        if(castlingRights.bQ && board[0][1]==='' && board[0][2]==='' && board[0][3]==='' && !isSquareAttacked(0,4,'w') && !isSquareAttacked(0,3,'w') && !isSquareAttacked(0,2,'w')){
          moves.push([0,2]);
        }
      }
      break;
  }

  return moves;
}

/* check helpers */
/* return true if square r,c is attacked by side attackerSide ('w' or 'b') */
function isSquareAttacked(r,c, attackerSide){
  for(let rr=0; rr<8; rr++){
    for(let cc=0; cc<8; cc++){
      const p = board[rr][cc];
      if(!p) continue;
      if(attackerSide === 'w' && !isWhitePiece(p)) continue;
      if(attackerSide === 'b' && !isBlackPiece(p)) continue;
      const moves = pseudoMovesForAttack(rr,cc);
      if(moves.some(m => m[0]===r && m[1]===c)) return true;
    }
  }
  return false;
}

/* pseudo moves used to detect attacks (slightly different for pawns) */
function pseudoMovesForAttack(r,c){
  const p = board[r][c];
  if(!p) return [];
  const moves = [];
  const isWhite = isWhitePiece(p);
  const dir = isWhite ? -1 : 1;
  if(p.toLowerCase()==='p'){
    for(const dc of [-1,1]){
      const nr=r+dir, nc=c+dc;
      if(inBounds(nr,nc)) moves.push([nr,nc]);
    }
    return moves;
  }
  // reuse earlier logic for other pieces but treat sliding until blocked and can attack occupied or empty squares
  switch(p.toLowerCase()){
    case 'n': [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]].forEach(d=>{const nr=r+d[0], nc=c+d[1]; if(inBounds(nr,nc)) moves.push([nr,nc]);}); break;
    case 'b': [[-1,-1],[-1,1],[1,-1],[1,1]].forEach(d=>{let nr=r+d[0], nc=c+d[1]; while(inBounds(nr,nc)){ moves.push([nr,nc]); if(board[nr][nc]) break; nr+=d[0]; nc+=d[1]; } }); break;
    case 'r': [[-1,0],[1,0],[0,-1],[0,1]].forEach(d=>{let nr=r+d[0], nc=c+d[1]; while(inBounds(nr,nc)){ moves.push([nr,nc]); if(board[nr][nc]) break; nr+=d[0]; nc+=d[1]; } }); break;
    case 'q': [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]].forEach(d=>{let nr=r+d[0], nc=c+d[1]; while(inBounds(nr,nc)){ moves.push([nr,nc]); if(board[nr][nc]) break; nr+=d[0]; nc+=d[1]; } }); break;
    case 'k': for(let dr=-1; dr<=1; dr++) for(let dc=-1; dc<=1; dc++){ if(dr===0 && dc===0) continue; const nr=r+dr, nc=c+dc; if(inBounds(nr,nc)) moves.push([nr,nc]); } break;
  }
  return moves;
}

/* check whether king of side ('w' or 'b') is in check on current board */
function isKingInCheck(side){
  // find king
  const kingChar = side === 'w' ? 'K' : 'k';
  for(let r=0;r<8;r++) for(let c=0;c<8;c++){
    if(board[r][c] === kingChar) return isSquareAttacked(r,c, side==='w' ? 'b' : 'w');
  }
  return false;
}

/* used in simulation to test king safety on a snapshot */
function kingInCheckAfterMove(snapshot, side){
  // find king pos
  const kingChar = side === 'w' ? 'K' : 'k';
  let kr=-1,kc=-1;
  for(let r=0;r<8;r++) for(let c=0;c<8;c++) if(snapshot[r][c] === kingChar){ kr=r; kc=c; }
  if(kr===-1) return true; // king missing -> treated as check
  // check if any enemy piece attacks (use snapshot attack logic)
  for(let r=0;r<8;r++){
    for(let c=0;c<8;c++){
      const p = snapshot[r][c];
      if(!p) continue;
      if(side==='w' && !isWhitePiece(p)) continue;
      if(side==='b' && !isBlackPiece(p)) continue;
    }
  }
  // Build quick attacker scan using pseudoMovesForAttack but on snapshot
  // We'll implement a simple attacker detector using move generation on snapshot
  return isSquareAttackedSnapshot(snapshot, kr, kc, side === 'w' ? 'b' : 'w');
}

function isSquareAttackedSnapshot(snap, tr, tc, attackerSide){
  for(let r=0;r<8;r++){
    for(let c=0;c<8;c++){
      const p = snap[r][c];
      if(!p) continue;
      if(attackerSide === 'w' && !(p === p.toUpperCase())) continue;
      if(attackerSide === 'b' && !(p === p.toLowerCase())) continue;
      const moves = pseudoMovesForAttackSnapshot(snap, r, c);
      if(moves.some(m => m[0]===tr && m[1]===tc)) return true;
    }
  }
  return false;
}

function pseudoMovesForAttackSnapshot(snap, r, c){
  const p = snap[r][c];
  const moves = [];
  const isWhite = p === p.toUpperCase();
  const dir = isWhite ? -1 : 1;
  if(p.toLowerCase()==='p'){
    for(const dc of [-1,1]){
      const nr=r+dir, nc=c+dc;
      if(nr>=0 && nr<8 && nc>=0 && nc<8) moves.push([nr,nc]);
    }
    return moves;
  }
  switch(p.toLowerCase()){
    case 'n': [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]].forEach(d=>{const nr=r+d[0], nc=c+d[1]; if(nr>=0&&nr<8&&nc>=0&&nc<8) moves.push([nr,nc]);}); break;
    case 'b': [[-1,-1],[-1,1],[1,-1],[1,1]].forEach(d=>{let nr=r+d[0], nc=c+d[1]; while(nr>=0&&nr<8&&nc>=0&&nc<8){ moves.push([nr,nc]); if(snap[nr][nc]) break; nr+=d[0]; nc+=d[1]; } }); break;
    case 'r': [[-1,0],[1,0],[0,-1],[0,1]].forEach(d=>{let nr=r+d[0], nc=c+d[1]; while(nr>=0&&nr<8&&nc>=0&&nc<8){ moves.push([nr,nc]); if(snap[nr][nc]) break; nr+=d[0]; nc+=d[1]; } }); break;
    case 'q': [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]].forEach(d=>{let nr=r+d[0], nc=c+d[1]; while(nr>=0&&nr<8&&nc>=0&&nc<8){ moves.push([nr,nc]); if(snap[nr][nc]) break; nr+=d[0]; nc+=d[1]; } }); break;
    case 'k': for(let dr=-1; dr<=1; dr++) for(let dc=-1; dc<=1; dc++){ if(dr===0 && dc===0) continue; const nr=r+dr, nc=c+dc; if(nr>=0&&nr<8&&nc>=0&&nc<8) moves.push([nr,nc]); } break;
  }
  return moves;
}

/* helper: does side (true for white, false for black) have any legal move? */
function sideHasAnyLegalMoves(sideIsWhite){
  for(let r=0;r<8;r++){
    for(let c=0;c<8;c++){
      const p = board[r][c];
      if(!p) continue;
      if(sideIsWhite && !isWhitePiece(p)) continue;
      if(!sideIsWhite && !isBlackPiece(p)) continue;
      const legal = getLegalMovesFiltered(r,c);
      if(legal.length>0) return true;
    }
  }
  return false;
}

/* promotion modal */
function showPromotionModal(pawnPiece, callback){
  promoModal.style.display = 'flex';
  const btns = promoModal.querySelectorAll('button[data-piece]');
  function choose(e){
    const piece = e.currentTarget.dataset.piece;
    promoModal.style.display = 'none';
    btns.forEach(b=>b.removeEventListener('click', choose));
    callback(piece);
  }
  btns.forEach(b => b.addEventListener('click', choose));
}

/* captured UI */
function updateCapturedUI(){
  whiteCapsEl.innerHTML = '';
  blackCapsEl.innerHTML = '';
  whiteCaptures.forEach(p=>{
    const d = document.createElement('div'); d.className='cap-pill'; d.innerText = pieceSymbols[p] || p; whiteCapsEl.appendChild(d);
  });
  blackCaptures.forEach(p=>{
    const d = document.createElement('div'); d.className='cap-pill'; d.innerText = pieceSymbols[p] || p; blackCapsEl.appendChild(d);
  });
}

/* flip board */
flipBtn.addEventListener('click', () => {
  flipped = !flipped;
  render();
});


/* undo/reset listeners */
undoBtn.addEventListener('click', ()=> undo());
resetBtn.addEventListener('click', ()=> { init(); });

/* initial render */
init();

/* -------------------------
   AI (simple minimax)
   ------------------------- */
function maybeRunAI(){
  if(gameOver) return;
  const playWithAI = playWithAIBox.checked;
  const aiPlays = aiPlaysSelect.value; // 'black' or 'white'
  const aiIsWhite = aiPlays === 'white';
  if(!playWithAI) return;
  if(whiteToMove === aiIsWhite){
    // run after delay
    const delay = parseInt(aiDelayInput.value || '400', 10);
    setTimeout(()=> {
      const depth = Math.max(1, Math.min(4, parseInt(aiDepthInput.value || '2', 10)));
      const move = findBestMove(depth);
      if(move) makeMove(move.fr, move.fc, move.tr, move.tc, move.promotionChoice || null);
    }, delay);
  }
}

/* basic move list generator for AI (returns legal moves)
   * Added an extra safety check to ensure the AI doesn't include moves that capture its own pieces.
*/
function allLegalMovesForSide(sideIsWhite){
  const list = [];
  for(let r=0;r<8;r++){
    for(let c=0;c<8;c++){
      const p = board[r][c];
      if(!p) continue;
      if(sideIsWhite && !isWhitePiece(p)) continue;
      if(!sideIsWhite && !isBlackPiece(p)) continue;
      const legal = getLegalMovesFiltered(r,c);
      legal.forEach(m => {
        const tr = m[0], tc = m[1];
        const target = board[tr][tc];
        // safety: only include if target is empty or an enemy piece
        if(!target || (sideIsWhite ? isBlackPiece(target) : isWhitePiece(target))){
          list.push({ fr:r, fc:c, tr:m[0], tc:m[1] });
        }
      });
    }
  }
  return list;
}

/* evaluation: material count with simple piece values */
const pieceValue = { 'p':100, 'n':320, 'b':330, 'r':500, 'q':900, 'k':20000 };
function evaluateBoardStatic(){
  let score = 0;
  for(let r=0;r<8;r++){
    for(let c=0;c<8;c++){
      const p = board[r][c];
      if(!p) continue;
      const val = pieceValue[p.toLowerCase()] || 0;
      score += isWhitePiece(p) ? val : -val;
    }
  }
  return score;
}

/* apply and unapply move on board for search (no history push) — returns undo info */
function applyMoveForSearch(m){
  const {fr,fc,tr,tc} = m;
  const piece = board[fr][fc];
  const target = board[tr][tc];
  const prevEn = enPassantTarget ? [...enPassantTarget] : null;
  const prevCast = {...castlingRights};
  const prevWhiteCaps = [...whiteCaptures]; const prevBlackCaps = [...blackCaptures];

  // perform similarly to makeMove but simpler
  board[tr][tc] = piece;
  board[fr][fc] = '';

  // en-passant capture
  if(piece.toLowerCase()==='p' && !target && prevEn && tr===prevEn[0] && tc===prevEn[1]){
    const capR = isWhitePiece(piece) ? tr+1 : tr-1;
    const captured = board[capR][tc];
    if(captured){
      if(isWhitePiece(captured)) whiteCaptures.push(captured); else blackCaptures.push(captured);
    }
    board[capR][tc] = '';
  } else {
    if(target){
      if(isWhitePiece(target)) whiteCaptures.push(target); else blackCaptures.push(target);
    }
  }

  // special castling rook move
  if(piece.toLowerCase()==='k' && Math.abs(tc-fc)===2){
    if(tc>fc){ board[tr][tc-1] = board[tr][7]; board[tr][7] = ''; }
    else { board[tr][tc+1] = board[tr][0]; board[tr][0] = ''; }
  }

  // set new enPassant target if double pawn move
  enPassantTarget = null;
  if(piece.toLowerCase()==='p' && Math.abs(tr-fr)===2) enPassantTarget = [(fr+tr)/2, fc];

  // update castling rights crudely: if king or rook moved or rook captured
  if(piece==='K'){ castlingRights.wK=false; castlingRights.wQ=false; }
  if(piece==='k'){ castlingRights.bK=false; castlingRights.bQ=false; }
  if(piece==='R'){ if(fr===7 && fc===0) castlingRights.wQ=false; if(fr===7 && fc===7) castlingRights.wK=false; }
  if(piece==='r'){ if(fr===0 && fc===0) castlingRights.bQ=false; if(fr===0 && fc===7) castlingRights.bK=false; }
  if(target === 'R'){ if(tr===7 && tc===0) castlingRights.wQ=false; if(tr===7 && tc===7) castlingRights.wK=false; }
  if(target === 'r'){ if(tr===0 && tc===0) castlingRights.bQ=false; if(tr===0 && tc===7) castlingRights.bK=false; }

  // returns state to restore
  return { fr,fc,tr,tc,piece,target,prevEn,prevCast,prevWhiteCaps,prevBlackCaps };
}
function undoMoveForSearch(state){
  const { fr,fc,tr,tc,piece,target,prevEn,prevCast,prevWhiteCaps,prevBlackCaps } = state;
  board[fr][fc] = piece;
  board[tr][tc] = target;
  enPassantTarget = prevEn;
  castlingRights = prevCast;
  whiteCaptures = prevWhiteCaps;
  blackCaptures = prevBlackCaps;
  // restore rook positions for castling
  if(piece.toLowerCase()==='k' && Math.abs(tc-fc)===2){
    // after undo, rook should already be correct because target was saved; but safe to relocate if needed
    // nothing extra required here because we set board[tr][tc] = target earlier
  }
}

/* minimax with alpha-beta */
function findBestMove(depth){
  const maximizing = (whiteToMove === true);
  let best = null;
  const moves = allLegalMovesForSide(whiteToMove);
  if(moves.length === 0) return null;

  let alpha = -Infinity, beta = Infinity;
  for(const m of moves){
    const state = applyMoveForSearch(m);
    whiteToMove = !whiteToMove;
    // skip illegal positions where own king is in check
    const mySide = whiteToMove ? 'w' : 'b';
    let val;
    if(isKingInCheckSnapshot()){
      val = -Infinity;
    } else {
      val = minimax(depth-1, alpha, beta, !maximizing);
    }
    undoMoveForSearch(state);
    whiteToMove = !whiteToMove;
    if(maximizing){
      if(val > alpha){ alpha = val; best = {...m, score:val}; }
    } else {
      if(val < beta){ beta = val; best = {...m, score:val}; }
    }
  }
  return best;
}

function minimax(depth, alpha, beta, maximizingPlayer){
  if (depth === 0) return evaluateBoardStatic();

  // detect terminal (no legal moves) up front
  const moves = allLegalMovesForSide(whiteToMove);
  if (moves.length === 0) {
    const side = whiteToMove ? 'w' : 'b';
    // Treat both checkmate and stalemate as a loss for the side to move (as requested)
    return side === 'w' ? -999999 : 999999;
  }

  if (maximizingPlayer) {
    let value = -Infinity;
    for (const m of moves) {
      const state = applyMoveForSearch(m);
      whiteToMove = !whiteToMove;

      // skip moves that leave our king in check
      if (isKingInCheckSnapshot()) {
        undoMoveForSearch(state);
        whiteToMove = !whiteToMove;
        continue;
      }

      const score = minimax(depth - 1, alpha, beta, false);
      undoMoveForSearch(state);
      whiteToMove = !whiteToMove;

      value = Math.max(value, score);
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return value;
  } else {
    let value = Infinity;
    for (const m of moves) {
      const state = applyMoveForSearch(m);
      whiteToMove = !whiteToMove;

      if (isKingInCheckSnapshot()) {
        undoMoveForSearch(state);
        whiteToMove = !whiteToMove;
        continue;
      }

      const score = minimax(depth - 1, alpha, beta, true);
      undoMoveForSearch(state);
      whiteToMove = !whiteToMove;

      value = Math.min(value, score);
      beta = Math.min(beta, value);
      if (alpha >= beta) break;
    }
    return value;
  }
}


/* helper used in search to detect check using current board & enPassant etc.
   We'll reuse existing function but adapted: */
function isKingInCheckSnapshot(){
  // find king char for side to move (note in search whiteToMove flips)
  const side = whiteToMove ? 'w' : 'b';
  const kingChar = side === 'w' ? 'K' : 'k';
  let kr=-1,kc=-1;
  for(let r=0;r<8;r++) for(let c=0;c<8;c++) if(board[r][c]===kingChar){ kr=r; kc=c; }
  if(kr===-1) return true;
  return isSquareAttacked(kr,kc, side==='w' ? 'b' : 'w');
}

/* run maybe AI on init to not forget when AI wants to play white */
maybeRunAI();

/* expose some debug helpers to console (optional) */
window.chess = { board, getLegalMovesFiltered, makeMove, init };

const themeSelect = document.getElementById("boardTheme");
themeSelect.addEventListener("change", function () {
    // Remove ALL possible theme classes
    boardEl.classList.remove(
        "default", "ba", "wf", "bs", "av", "ed", "sm", "mo", 
        "ps", "cc", "fm", "rg", "tl", "np", "ss", "ap", 
        "rp", "wl", "er", "sh", "hc", "bf", "wp", "tg", 
        "sl", "mx", "r8", "pi", "oc", "md", "fr", "ch", 
        "ln", "dk", "qz", "maple", "stonehenge", "sepia"  
    );
    
    // Add the selected theme
    boardEl.classList.add(this.value);
    
    // Optional: Force re-render if needed
    render();
});
// Set initial theme
boardEl.classList.add("default");
