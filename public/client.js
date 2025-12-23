const socket = io();

const menu = document.getElementById("menu");
const game = document.getElementById("game");
const roleDisplay = document.getElementById("roleDisplay");
const playersList = document.getElementById("players");
const startRoundBtn = document.getElementById("startRoundBtn");
const startingPlayerText = document.getElementById("startingPlayer");
const modeSelect = document.getElementById("modeSelect");

let currentRoom = null;
let isHost = false;
let players = [];

document.getElementById("createBtn").onclick = () => {
  const name = document.getElementById("nameInput").value;
  socket.emit("createRoom", name);
};

document.getElementById("joinBtn").onclick = () => {
  const name = document.getElementById("nameInput").value;
  const roomCode = document.getElementById("roomInput").value.toUpperCase();
  socket.emit("joinRoom", { roomCode, name });
};

modeSelect.onchange = () => {
  if (!isHost) return;

  socket.emit("setMode", {
    roomCode: currentRoom,
    mode: modeSelect.value,
  });
};

socket.on("modeUpdate", (mode) => {
  modeSelect.value = mode;
});

socket.on("roomJoined", ({ roomCode, isHost: host }) => {
  currentRoom = roomCode;
  isHost = host;

  menu.hidden = true;
  game.hidden = false;

  document.getElementById("roomCode").innerText = "Room Code: " + roomCode;

  if (isHost) {
    startRoundBtn.hidden = false;
    modeSelect.disabled = false;
  } else {
    startRoundBtn.hidden = true;
    modeSelect.disabled = true;
  }
});

startRoundBtn.onclick = () => {
  socket.emit("startRound", { roomCode: currentRoom });
};

socket.on("playerList", (list) => {
  players = list;
  playersList.innerHTML = "";
  list.forEach((p) => {
    const li = document.createElement("li");
    li.innerText = p.name;
    playersList.appendChild(li);
  });
});

socket.on("roundInfo", (info) => {
  if (info.role === "chameleon") {
    let html = `<div class="chameleon">CHAMELEON</div>`;

    if (info.category) {
      html += `
        <div class="category">${info.category}</div>
        <div class="words">${info.words.join(" · ")}</div>
      `;
    }

    roleDisplay.innerHTML = html;
  }

  if (info.role === "grid") {
    roleDisplay.innerHTML = `<div class="grid">${info.gridId}</div>`;
  }

  if (info.role === "word") {
    roleDisplay.innerHTML = `
      <div class="chosen-word">${info.chosenWord}</div>
      <div class="category">${info.category}</div>
      <div class="words">${info.words.join(" · ")}</div>
    `;
  }
});

socket.on("startingPlayer", ({ playerId }) => {
  const player = players.find((p) => p.id === playerId);
  startingPlayerText.innerText =
    "Starting Player: " + (player ? player.name : "");
});
