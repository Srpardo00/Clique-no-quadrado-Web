import { initializeApp } from "https://www.gstatic.com/firebasejs/9.22.0/firebase-app.js";
import {
    getFirestore,
    collection,
    addDoc,
    query,
    orderBy,
    limit,
    getDocs,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/9.22.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyCC1NVliTb7Vz9VgI1JIJSBhgx6FTIEl9Q",
    authDomain: "jogopeguequadrado.firebaseapp.com",
    projectId: "jogopeguequadrado",
    storageBucket: "jogopeguequadrado.firebasestorage.app",
    messagingSenderId: "423123341063",
    appId: "1:423123341063:web:6500386b0ce82a0b59bfa2"
};


if (!firebaseConfig || !firebaseConfig.apiKey) {
    console.error("Coloque sua configuração do Firebase em script.js (firebaseConfig).");
    // não tenta inicializar se não foi configurado
}

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

/* ====== LÓGICA DO JOGO ====== */
const gameArea = document.getElementById("gameArea");
const scoreDisplay = document.getElementById("score");
const leaderboardList = document.getElementById("leaderboard");
const startButton = document.getElementById("startGame");
const playerNameInput = document.getElementById("playerName");
const timerDisplay = document.getElementById("timer");

let score = 0;
let playerName = "";
let playing = false;
let timerInterval = null;
let remaining = 60_000; // milissegundos (60s)
const GAME_DURATION_MS = 60_000; // 1 minuto

// Cria o quadrado e adiciona ao gameArea
const square = document.createElement("div");
square.classList.add("square");
gameArea.appendChild(square);

// Posiciona o quadrado aleatoriamente dentro da área
function moveSquare() {
    const x = Math.random() * (gameArea.clientWidth - 50);
    const y = Math.random() * (gameArea.clientHeight - 50);
    square.style.left = `${x}px`;
    square.style.top = `${y}px`;
}

// Atualiza visual do timer mm:ss
function updateTimerDisplay(ms) {
    const seconds = Math.ceil(ms / 1000);
    const mm = Math.floor(seconds / 60).toString().padStart(2, "0");
    const ss = (seconds % 60).toString().padStart(2, "0");
    timerDisplay.textContent = `${mm}:${ss}`;
}

// Click no quadrado (só conta quando playing = true)
square.addEventListener("click", () => {
    if (!playing) return;
    score++;
    scoreDisplay.textContent = String(score);

    // animação
    scoreDisplay.classList.add("score-animate");
    setTimeout(() => scoreDisplay.classList.remove("score-animate"), 250);

    moveSquare();
});

// Função que inicia o jogo
startButton.addEventListener("click", () => {
    playerName = playerNameInput.value.trim();
    if (!playerName) {
        alert("Digite seu nome para jogar!");
        return;
    }
    startGame();
});

function startGame() {
    score = 0;
    scoreDisplay.textContent = "0";
    playing = true;
    remaining = GAME_DURATION_MS;
    updateTimerDisplay(remaining);
    moveSquare();

    // Intervalo de contagem regressiva a cada 200ms para suavidade
    clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        remaining -= 200;
        if (remaining <= 0) {
            remaining = 0;
            endGame().catch(err => console.error("Erro em endGame:", err));
        }
        updateTimerDisplay(remaining);
    }, 200);
}

// Finaliza o jogo
async function endGame() {
    clearInterval(timerInterval);
    playing = false;
    updateTimerDisplay(0);

    // Salva no Firestore (se configurado)
    try {
        await saveScoreToFirestore(playerName, score);
        alert(`${playerName}, fim do jogo! Sua pontuação: ${score} (salva no ranking)`);
    } catch (err) {
        console.error("Erro ao salvar no Firestore:", err);
        alert(`${playerName}, fim do jogo! Sua pontuação: ${score} (não foi possível salvar online)`);
    }

    // Recarrega ranking global
    await loadLeaderboard();
}

/* ====== FUNÇÕES FIRESTORE ====== */

async function saveScoreToFirestore(name, points) {
    if (!db) throw new Error("Firestore não configurado");
    const col = collection(db, "leaderboard");
    // Adiciona documento com nome, pontos e timestamp do servidor
    await addDoc(col, {
        name,
        points,
        createdAt: serverTimestamp()
    });
}

async function loadLeaderboard() {
    if (!db) {
        // se não configurado, limpa lista e retorna
        leaderboardList.innerHTML = "<li>Ranking offline (Firebase não configurado)</li>";
        return;
    }
    const col = collection(db, "leaderboard");
    // obtém top 10 por pontos decrescente
    const q = query(col, orderBy("points", "desc"), limit(10));
    const snap = await getDocs(q);
    leaderboardList.innerHTML = "";
    if (snap.empty) {
        leaderboardList.innerHTML = "<li>Nenhum jogador ainda</li>";
        return;
    }

    snap.forEach(doc => {
        const data = doc.data();
        const li = document.createElement("li");
        const time = data.createdAt?.toDate ? data.createdAt.toDate() : null;
        const displayTime = time ? ` - ${time.toLocaleString()}` : "";
        li.textContent = `${data.name} — ${data.points} pts${displayTime}`;
        leaderboardList.appendChild(li);
    });
}


loadLeaderboard().catch(err => console.error("loadLeaderboard falhou:", err));

updateTimerDisplay(GAME_DURATION_MS);
