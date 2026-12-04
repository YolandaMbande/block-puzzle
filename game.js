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

/* NEW: the box around the board (it is the part that shakes) */
const boardWrapper =
    boardElement.closest(".game-board-wrapper") || boardElement.parentElement;

let board = [];
let pieces = [];

let score = 0;
let bestScore = Number(localStorage.getItem("blockJewelBest") || 0);
let combo = 0;

let selectedPieceIndex = null;
let dragElement = null;

let previewCells = [];

let gameEnded = false;

/* NEW: sound + effects settings */
let soundOn = localStorage.getItem("blockJewelSound") !== "off";
let audioCtx = null;

const reduceMotion =
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

bestScoreElement.textContent = bestScore;


/* --------------------------------
   NEW: SOUND, VIBRATION, PARTICLES, SHAKE
-------------------------------- */

/* the sound button is made here, so index.html does not need to change */
const soundButton = document.createElement("button");

soundButton.type = "button";
soundButton.className = "icon-button";

function updateSoundButton() {

    soundButton.textContent = "\u266A";

    soundButton.classList.toggle("is-off", !soundOn);

    soundButton.title = soundOn ? "Sound on" : "Sound off";

    soundButton.setAttribute(
        "aria-label",
        soundOn ? "Turn sound off" : "Turn sound on"
    );
}

const headerButtons = document.createElement("div");

headerButtons.className = "header-buttons";

themeButton.parentNode.insertBefore(headerButtons, themeButton);

headerButtons.append(soundButton, themeButton);

updateSoundButton();

soundButton.addEventListener(
    "click",
    () => {

        soundOn = !soundOn;

        localStorage.setItem(
            "blockJewelSound",
            soundOn ? "on" : "off"
        );

        updateSoundButton();

        if (soundOn) {
            sounds.pick();
        }
    }
);


/* sounds are made with the browser itself, so there are no audio files to add */

function getAudio() {

    if (!soundOn) {
        return null;
    }

    if (!audioCtx) {

        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) {
            return null;
        }

        audioCtx = new AudioContextClass();
    }

    if (audioCtx.state === "suspended") {
        audioCtx.resume();
    }

    return audioCtx;
}


function playTone(frequency, delay, length, type, volume) {

    const ctx = getAudio();

    if (!ctx) {
        return;
    }

    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();

    const start = ctx.currentTime + delay;

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);

    oscillator.connect(gain);
    gain.connect(ctx.destination);

    oscillator.start(start);
    oscillator.stop(start + length + 0.05);
}


const sounds = {

    pick() {
        playTone(520, 0, 0.06, "sine", 0.08);
    },

    place() {
        playTone(300, 0, 0.09, "triangle", 0.14);
    },

    /* a bigger combo makes the chime higher */
    clear(level) {

        const base =
            523 * Math.pow(2, Math.min(level, 8) / 12);

        [0, 4, 7, 12].forEach((step, index) => {

            playTone(
                base * Math.pow(2, step / 12),
                index * 0.07,
                0.18,
                "sine",
                0.13
            );
        });
    },

    over() {

        [392, 330, 262, 196].forEach((frequency, index) => {

            playTone(
                frequency,
                index * 0.16,
                0.3,
                "triangle",
                0.14
            );
        });
    }
};


function buzz(pattern) {

    if (soundOn && navigator.vibrate) {
        navigator.vibrate(pattern);
    }
}


/* the colour of a block, taken from the --red, --blue... values in style.css */

const colorCache = {};

function colorValue(name) {

    if (!colorCache[name]) {

        colorCache[name] =
            getComputedStyle(document.documentElement)
                .getPropertyValue("--" + name)
                .trim() || "#9b5de5";
    }

    return colorCache[name];
}


/* small pieces fly out of a cleared block */

function burstAt(cell, color) {

    if (reduceMotion) {
        return;
    }

    const rect = cell.getBoundingClientRect();

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    for (let i = 0; i < 4; i++) {

        const particle = document.createElement("div");

        const size = 5 + Math.random() * 6;

        particle.className = "particle";

        particle.style.width = size + "px";
        particle.style.height = size + "px";
        particle.style.left = (centerX - size / 2) + "px";
        particle.style.top = (centerY - size / 2) + "px";
        particle.style.background = color;

        document.body.appendChild(particle);

        if (!particle.animate) {
            particle.remove();
            continue;
        }

        const angle = Math.random() * Math.PI * 2;
        const distance = 30 + Math.random() * 60;

        const animation = particle.animate(
            [
                {
                    transform: "translate(0px, 0px) scale(1) rotate(0deg)",
                    opacity: 1
                },
                {
                    transform:
                        "translate(" +
                        (Math.cos(angle) * distance) + "px, " +
                        (Math.sin(angle) * distance + 25) + "px) " +
                        "scale(0) rotate(" + (Math.random() * 360) + "deg)",
                    opacity: 0
                }
            ],
            {
                duration: 550 + Math.random() * 250,
                easing: "cubic-bezier(.2, .8, .3, 1)",
                fill: "forwards"
            }
        );

        animation.onfinish = () => particle.remove();
    }
}


/* the board shakes on big clears */

function shakeBoard(strength) {

    if (reduceMotion || !boardWrapper.animate) {
        return;
    }

    const s = Math.min(3 + strength * 2, 10);

    boardWrapper.animate(
        [
            { transform: "translate(0px, 0px)" },
            { transform: "translate(" + (-s) + "px, " + (s / 2) + "px)" },
            { transform: "translate(" + s + "px, " + (-s / 2) + "px)" },
            { transform: "translate(" + (-s / 2) + "px, 0px)" },
            { transform: "translate(0px, 0px)" }
        ],
        {
            duration: 320,
            easing: "ease-out"
        }
    );
}


/* "+35" or "Combo x3  +60" floats up from the middle of the board */

function popText(text) {

    if (reduceMotion) {
        return;
    }

    const rect = boardElement.getBoundingClientRect();

    const pop = document.createElement("div");

    pop.className = "pop-text";

    pop.textContent = text;

    pop.style.left = (rect.left + rect.width / 2) + "px";
    pop.style.top = (rect.top + rect.height / 2) + "px";

    document.body.appendChild(pop);

    if (!pop.animate) {
        setTimeout(() => pop.remove(), 900);
        return;
    }

    const animation = pop.animate(
        [
            {
                transform: "translate(-50%, -50%) scale(0.5)",
                opacity: 0
            },
            {
                transform: "translate(-50%, -70%) scale(1.15)",
                opacity: 1,
                offset: 0.25
            },
            {
                transform: "translate(-50%, -140%) scale(1)",
                opacity: 0
            }
        ],
        {
            duration: 900,
            easing: "ease-out",
            fill: "forwards"
        }
    );

    animation.onfinish = () => pop.remove();
}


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
            "preview-invalid",
            "will-clear"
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

    /* the first tap also switches the sound on, browsers only allow it after a touch or click */
    sounds.pick();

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

    /* the preview glows in the colour of the piece you are holding */
    boardElement.style.setProperty(
        "--glow",
        colorValue(piece.color)
    );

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

    /* NEW: light up every row and column this move would clear */
    if (valid) {

        const lines = getLinesThatWouldClear(
            piece,
            startRow,
            startCol
        );

        lines.rows.forEach(row => {

            for (let col = 0; col < BOARD_SIZE; col++) {

                const cell = getCell(row, col);

                if (cell) {
                    cell.classList.add("will-clear");
                    previewCells.push(cell);
                }
            }
        });

        lines.cols.forEach(col => {

            for (let row = 0; row < BOARD_SIZE; row++) {

                const cell = getCell(row, col);

                if (cell) {
                    cell.classList.add("will-clear");
                    previewCells.push(cell);
                }
            }
        });
    }
}


/* NEW: which rows and columns would be full if the piece went here */

function getLinesThatWouldClear(
    piece,
    startRow,
    startCol
) {

    const placed = new Set(
        piece.shape.map(([row, col]) =>
            (startRow + row) * BOARD_SIZE + (startCol + col)
        )
    );

    const isFull = (row, col) =>
        board[row][col] !== null ||
        placed.has(row * BOARD_SIZE + col);

    const rows = [];
    const cols = [];

    for (let row = 0; row < BOARD_SIZE; row++) {

        let full = true;

        for (let col = 0; col < BOARD_SIZE; col++) {

            if (!isFull(row, col)) {
                full = false;
                break;
            }
        }

        if (full) {
            rows.push(row);
        }
    }

    for (let col = 0; col < BOARD_SIZE; col++) {

        let full = true;

        for (let row = 0; row < BOARD_SIZE; row++) {

            if (!isFull(row, col)) {
                full = false;
                break;
            }
        }

        if (full) {
            cols.push(col);
        }
    }

    return {
        rows,
        cols
    };
}


function clearPreview() {

    previewCells.forEach(cell => {

        cell.classList.remove(
            "preview-valid",
            "preview-invalid",
            "will-clear"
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

    const scoreBefore = score;

    score += piece.shape.length;

    renderBoard();

    sounds.place();
    buzz(12);

    const cleared = findCompletedLines();

    if (cleared.rows.length || cleared.cols.length) {

        combo++;

        const linesCleared =
            cleared.rows.length +
            cleared.cols.length;

        score +=
            linesCleared * 10 +
            combo * 5;

        animateClearing(cleared, score - scoreBefore);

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


function animateClearing(lines, gained) {

    /* each cell that will clear, with the colour it has right now */
    const cellColors = new Map();

    lines.rows.forEach(row => {

        for (let col = 0; col < BOARD_SIZE; col++) {

            const cell = getCell(row, col);

            if (cell) {
                cellColors.set(
                    cell,
                    board[row][col] ? board[row][col].color : null
                );
            }
        }
    });

    lines.cols.forEach(col => {

        for (let row = 0; row < BOARD_SIZE; row++) {

            const cell = getCell(row, col);

            if (cell) {
                cellColors.set(
                    cell,
                    board[row][col] ? board[row][col].color : null
                );
            }
        }
    });

    const uniqueCells = [...cellColors.keys()];

    uniqueCells.forEach(cell => {

        cell.classList.add("clearing");

        const color = cellColors.get(cell);

        if (color) {
            burstAt(cell, colorValue(color));
        }
    });

    const linesCleared =
        lines.rows.length +
        lines.cols.length;

    sounds.clear(combo);

    buzz(linesCleared > 1 ? [20, 40, 30] : 20);

    if (linesCleared >= 2 || combo >= 3) {
        shakeBoard(linesCleared + combo);
    }

    popText(
        combo > 1
            ? `Combo x${combo}  +${gained}`
            : `+${gained}`
    );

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

    sounds.over();
    buzz([60, 40, 60]);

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
