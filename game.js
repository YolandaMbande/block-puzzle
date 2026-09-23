const BOARD_SIZE = 8;

const COLORS = [
    "red",
    "orange",
    "yellow",
    "green",
    "blue",
    "purple",
    "pink"
];

const SHAPES = [
    [[0, 0]],

    [[0, 0], [0, 1]],

    [[0, 0], [0, 1], [0, 2]],

    [[0, 0], [1, 0], [2, 0]],

    [[0, 0], [0, 1], [1, 0]],

    [[0, 0], [0, 1], [1, 1]],

    [[0, 1], [1, 0], [1, 1]],

    [[0, 0], [1, 0], [1, 1]],

    [[0, 0], [0, 1], [0, 2], [0, 3]],

    [[0, 0], [1, 0], [2, 0], [3, 0]],

    [[0, 0], [0, 1], [0, 2], [1, 0]],

    [[0, 0], [0, 1], [0, 2], [1, 2]],

    [[0, 0], [1, 0], [1, 1], [1, 2]],

    [[0, 2], [1, 0], [1, 1], [1, 2]],

    [
        [0, 0],
        [0, 1],
        [1, 0],
        [1, 1]
    ],

    [
        [0, 0],
        [0, 1],
        [0, 2],
        [1, 1]
    ],

    [
        [0, 1],
        [1, 0],
        [1, 1],
        [1, 2]
    ],

    [
        [0, 0],
        [1, 0],
        [2, 0],
        [2, 1]
    ],

    [
        [0, 1],
        [1, 1],
        [2, 0],
        [2, 1]
    ],

    [
        [0, 0],
        [0, 1],
        [1, 0],
        [2, 0]
    ]
];

const boardElement = document.getElementById("board");
const piecesElement = document.getElementById("pieces");

const scoreElement = document.getElementById("score");
const bestScoreElement = document.getElementById("bestScore");
const comboElement = document.getElementById("combo");

const gameOverElement = document.getElementById("gameOver");
const finalScoreElement = document.getElementById("finalScore");

const restartButton = document.getElementById("restartButton");
const newGameButton = document.getElementById("newGameButton");
const themeButton = document.getElementById("themeButton");
const messageElement = document.getElementById("message");

let board = [];
let pieces = [];

let score = 0;
let bestScore = Number(localStorage.getItem("blockJewelBest") || 0);
let combo = 0;

let selectedPieceIndex = null;
let dragElement = null;

let previewCells = [];

let gameEnded = false;

bestScoreElement.textContent = bestScore;


/* --------------------------------
   GAME INITIALIZATION
-------------------------------- */

function createEmptyBoard() {

    board = Array.from(
        { length: BOARD_SIZE },
        () => Array(BOARD_SIZE).fill(null)
    );
}


function createBoardUI() {

    boardElement.innerHTML = "";

    for (let row = 0; row < BOARD_SIZE; row++) {

        for (let col = 0; col < BOARD_SIZE; col++) {

            const cell = document.createElement("div");

            cell.className = "cell";

            cell.dataset.row = row;
            cell.dataset.col = col;

            boardElement.appendChild(cell);
        }
    }
}


function startGame() {

    createEmptyBoard();

    score = 0;
    combo = 0;

    gameEnded = false;

    selectedPieceIndex = null;

    updateScore();

    gameOverElement.classList.add("hidden");

    generatePieces();

    renderBoard();

    showMessage("Good luck!");
}


function generatePieces() {

    pieces = [
        createRandomPiece(),
        createRandomPiece(),
        createRandomPiece()
    ];

    renderPieces();
}


/* --------------------------------
   PIECES
-------------------------------- */

function createRandomPiece() {

    const shape = SHAPES[
        Math.floor(Math.random() * SHAPES.length)
    ];

    return {
        shape: shape.map(cell => [...cell]),
        color: COLORS[
            Math.floor(Math.random() * COLORS.length)
        ]
    };
}


function renderPieces() {

    piecesElement.innerHTML = "";

    pieces.forEach((piece, index) => {

        const slot = document.createElement("div");

        slot.className = "piece-slot";

        if (!piece) {
            slot.classList.add("used");
            piecesElement.appendChild(slot);
            return;
        }

        const pieceElement = createPieceElement(piece);

        slot.appendChild(pieceElement);

        slot.addEventListener(
            "pointerdown",
            event => startDrag(event, index)
        );

        piecesElement.appendChild(slot);
    });
}


function createPieceElement(piece) {

    const wrapper = document.createElement("div");

    wrapper.className = "piece";

    const maxRow = Math.max(
        ...piece.shape.map(cell => cell[0])
    );

    const maxCol = Math.max(
        ...piece.shape.map(cell => cell[1])
    );

    wrapper.style.gridTemplateRows =
        `repeat(${maxRow + 1}, 20px)`;

    wrapper.style.gridTemplateColumns =
        `repeat(${maxCol + 1}, 20px)`;

    piece.shape.forEach(([row, col]) => {

        const block = document.createElement("div");

        block.className =
            `piece-block color-${piece.color}`;

        block.style.gridRow = row + 1;
        block.style.gridColumn = col + 1;

        wrapper.appendChild(block);
    });

    return wrapper;
}


/* --------------------------------
   BOARD RENDERING
-------------------------------- */

function renderBoard() {

    const cells = boardElement.querySelectorAll(".cell");

    cells.forEach(cell => {

        const row = Number(cell.dataset.row);
        const col = Number(cell.dataset.col);

        cell.innerHTML = "";

        cell.classList.remove(
            "filled",
            "clearing",
            "preview-valid",
            "preview-invalid"
        );

        const value = board[row][col];

        if (value) {

            const block = document.createElement("div");

            block.className =
                `block color-${value.color}`;

            cell.appendChild(block);

            cell.classList.add("filled");
        }
    });
}


/* --------------------------------
   DRAGGING
-------------------------------- */

function startDrag(event, pieceIndex) {

    if (gameEnded || !pieces[pieceIndex]) {
        return;
    }

    event.preventDefault();

    selectedPieceIndex = pieceIndex;

    const piece = pieces[pieceIndex];

    dragElement = createPieceElement(piece);

    dragElement.classList.add("drag-piece");

    document.body.appendChild(dragElement);

    moveDrag(event);

    document.addEventListener(
        "pointermove",
        moveDrag
    );

    document.addEventListener(
        "pointerup",
        endDrag,
        { once: true }
    );
}


function moveDrag(event) {

    if (!dragElement) {
        return;
    }

    dragElement.style.left = `${event.clientX}px`;
    dragElement.style.top = `${event.clientY - 35}px`;

    const position = getBoardPosition(
        event.clientX,
        event.clientY
    );

    if (!position) {
        clearPreview();
        return;
    }

    const piece = pieces[selectedPieceIndex];

    const valid = canPlacePiece(
        piece,
        position.row,
        position.col
    );

    showPreview(
        piece,
        position.row,
        position.col,
        valid
    );
}


function endDrag(event) {

    document.removeEventListener(
        "pointermove",
        moveDrag
    );

    const position = getBoardPosition(
        event.clientX,
        event.clientY
    );

    if (
        position &&
        selectedPieceIndex !== null &&
        pieces[selectedPieceIndex]
    ) {

        const piece = pieces[selectedPieceIndex];

        if (
            canPlacePiece(
                piece,
                position.row,
                position.col
            )
        ) {

            placePiece(
                piece,
                position.row,
                position.col,
                selectedPieceIndex
            );
        }
    }

    if (dragElement) {
        dragElement.remove();
    }

    dragElement = null;

    selectedPieceIndex = null;

    clearPreview();
}


/* --------------------------------
   BOARD POSITION
-------------------------------- */

function getBoardPosition(x, y) {

    const rect = boardElement.getBoundingClientRect();

    if (
        x < rect.left ||
        x > rect.right ||
        y < rect.top ||
        y > rect.bottom
    ) {
        return null;
    }

    const cellWidth =
        rect.width / BOARD_SIZE;

    const cellHeight =
        rect.height / BOARD_SIZE;

    const col =
        Math.floor((x - rect.left) / cellWidth);

    const row =
        Math.floor((y - rect.top) / cellHeight);

    if (
        row < 0 ||
        row >= BOARD_SIZE ||
        col < 0 ||
        col >= BOARD_SIZE
    ) {
        return null;
    }

    const piece = pieces[selectedPieceIndex];

    if (!piece) {
        return null;
    }

    /*
       Center the piece under the pointer.
    */

    const minRow = Math.min(
        ...piece.shape.map(cell => cell[0])
    );

    const maxRow = Math.max(
        ...piece.shape.map(cell => cell[0])
    );

    const minCol = Math.min(
        ...piece.shape.map(cell => cell[1])
    );

    const maxCol = Math.max(
        ...piece.shape.map(cell => cell[1])
    );

    const pieceHeight = maxRow - minRow + 1;
    const pieceWidth = maxCol - minCol + 1;

    const startRow =
        row - Math.floor(pieceHeight / 2);

    const startCol =
        col - Math.floor(pieceWidth / 2);

    return {
        row: startRow,
        col: startCol
    };
}


/* --------------------------------
   PREVIEW
-------------------------------- */

function showPreview(
    piece,
    startRow,
    startCol,
    valid
) {

    clearPreview();

    piece.shape.forEach(([row, col]) => {

        const targetRow = startRow + row;
        const targetCol = startCol + col;

        if (
            targetRow < 0 ||
            targetRow >= BOARD_SIZE ||
            targetCol < 0 ||
            targetCol >= BOARD_SIZE
        ) {
            return;
        }

        const cell = getCell(
            targetRow,
            targetCol
        );

        if (!cell) {
            return;
        }

        cell.classList.add(
            valid
                ? "preview-valid"
                : "preview-invalid"
        );

        previewCells.push(cell);
    });
}


function clearPreview() {

    previewCells.forEach(cell => {

        cell.classList.remove(
            "preview-valid",
            "preview-invalid"
        );
    });

    previewCells = [];
}


function getCell(row, col) {

    return boardElement.querySelector(
        `.cell[data-row="${row}"][data-col="${col}"]`
    );
}


/* --------------------------------
   PLACING BLOCKS
-------------------------------- */

function canPlacePiece(
    piece,
    startRow,
    startCol
) {

    for (const [row, col] of piece.shape) {

        const targetRow = startRow + row;
        const targetCol = startCol + col;

        if (
            targetRow < 0 ||
            targetRow >= BOARD_SIZE ||
            targetCol < 0 ||
            targetCol >= BOARD_SIZE
        ) {
            return false;
        }

        if (board[targetRow][targetCol]) {
            return false;
        }
    }

    return true;
}


function placePiece(
    piece,
    startRow,
    startCol,
    pieceIndex
) {

    piece.shape.forEach(([row, col]) => {

        const targetRow = startRow + row;
        const targetCol = startCol + col;

        board[targetRow][targetCol] = {
            color: piece.color
        };
    });

    pieces[pieceIndex] = null;

    score += piece.shape.length;

    renderBoard();

    const cleared = findCompletedLines();

    if (cleared.rows.length || cleared.cols.length) {

        combo++;

        const linesCleared =
            cleared.rows.length +
            cleared.cols.length;

        score +=
            linesCleared * 10 +
            combo * 5;

        animateClearing(cleared);

    } else {

        combo = 0;

        updateScore();
    }

    if (pieces.every(piece => piece === null)) {

        generatePieces();

    } else {

        renderPieces();
    }

    setTimeout(() => {

        if (!gameEnded && !hasAnyPossibleMove()) {

            endGame();
        }

    }, 350);
}


/* --------------------------------
   LINE CLEARING
-------------------------------- */

function findCompletedLines() {

    const rows = [];
    const cols = [];

    for (let row = 0; row < BOARD_SIZE; row++) {

        if (
            board[row].every(
                cell => cell !== null
            )
        ) {
            rows.push(row);
        }
    }

    for (let col = 0; col < BOARD_SIZE; col++) {

        let complete = true;

        for (let row = 0; row < BOARD_SIZE; row++) {

            if (!board[row][col]) {
                complete = false;
                break;
            }
        }

        if (complete) {
            cols.push(col);
        }
    }

    return {
        rows,
        cols
    };
}


function animateClearing(lines) {

    const cellsToClear = [];

    lines.rows.forEach(row => {

        for (let col = 0; col < BOARD_SIZE; col++) {

            cellsToClear.push(
                getCell(row, col)
            );
        }
    });

    lines.cols.forEach(col => {

        for (let row = 0; row < BOARD_SIZE; row++) {

            cellsToClear.push(
                getCell(row, col)
            );
        }
    });

    const uniqueCells =
        [...new Set(cellsToClear)];

    uniqueCells.forEach(cell => {

        if (cell) {
            cell.classList.add("clearing");
        }
    });

    showMessage(
        `${uniqueCells.length} blocks cleared!`
    );

    setTimeout(() => {

        lines.rows.forEach(row => {

            for (let col = 0; col < BOARD_SIZE; col++) {
                board[row][col] = null;
            }
        });

        lines.cols.forEach(col => {

            for (let row = 0; row < BOARD_SIZE; row++) {
                board[row][col] = null;
            }
        });

        renderBoard();

        updateScore();

    }, 300);
}


/* --------------------------------
   GAME OVER
-------------------------------- */

function hasAnyPossibleMove() {

    for (
        let pieceIndex = 0;
        pieceIndex < pieces.length;
        pieceIndex++
    ) {

        const piece = pieces[pieceIndex];

        if (!piece) {
            continue;
        }

        for (
            let row = 0;
            row < BOARD_SIZE;
            row++
        ) {

            for (
                let col = 0;
                col < BOARD_SIZE;
                col++
            ) {

                if (
                    canPlacePiece(
                        piece,
                        row,
                        col
                    )
                ) {
                    return true;
                }
            }
        }
    }

    return false;
}


function endGame() {

    gameEnded = true;

    finalScoreElement.textContent = score;

    gameOverElement.classList.remove("hidden");

    if (score > bestScore) {

        bestScore = score;

        localStorage.setItem(
            "blockJewelBest",
            bestScore
        );
    }

    updateScore();
}


/* --------------------------------
   SCORE
-------------------------------- */

function updateScore() {

    scoreElement.textContent = score;

    bestScoreElement.textContent = bestScore;

    comboElement.textContent = combo;
}


/* --------------------------------
   MESSAGE
-------------------------------- */

let messageTimer;

function showMessage(text) {

    clearTimeout(messageTimer);

    messageElement.textContent = text;

    messageElement.classList.add("show");

    messageTimer = setTimeout(() => {

        messageElement.classList.remove("show");

    }, 1500);
}


/* --------------------------------
   THEME
-------------------------------- */

function loadTheme() {

    const savedTheme =
        localStorage.getItem("blockJewelTheme");

    if (savedTheme === "dark") {

        document.body.classList.add("dark");

        themeButton.textContent = "☀";

    } else {

        themeButton.textContent = "☾";
    }
}


themeButton.addEventListener(
    "click",
    () => {

        document.body.classList.toggle("dark");

        const dark =
            document.body.classList.contains("dark");

        localStorage.setItem(
            "blockJewelTheme",
            dark ? "dark" : "light"
        );

        themeButton.textContent =
            dark ? "☀" : "☾";
    }
);


/* --------------------------------
   BUTTONS
-------------------------------- */

restartButton.addEventListener(
    "click",
    startGame
);

newGameButton.addEventListener(
    "click",
    startGame
);


/* --------------------------------
   PWA
-------------------------------- */

if ("serviceWorker" in navigator) {

    window.addEventListener(
        "load",
        () => {

            navigator.serviceWorker.register("sw.js")
                .catch(error => {
                    console.log(
                        "Service worker registration failed:",
                        error
                    );
                });

        }
    );
}


/* --------------------------------
   START
-------------------------------- */

loadTheme();

createBoardUI();

startGame();