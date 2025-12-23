const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const { WORD_CATEGORIES } = require("./words");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

/**
 * @typedef {Object} RoomInfo
 * @property {string} hostId - the socket id of the host player
 * @property {Array<{id: string, name: string}>} players - a list of players including their socket ids and self-chosen names
 * @property {string | null} lastChameleonId - the id of the most recent chameleon or null if no games have been played yet
 * @property {"grid" | "word"} mode - the game mode, i.e. wether to show grid coordinates or actual words (default: grid)
 */
/** @type {Array<RoomInfo>} */
const rooms = {};

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
}

function generateRoomCode() {
  return Math.random().toString(36).substring(2, 6).toUpperCase();
}

io.on("connection", (socket) => {
  socket.on("createRoom", (name) => {
    const roomCode = generateRoomCode();
    rooms[roomCode] = {
      hostId: socket.id,
      players: [{ id: socket.id, name }],
      lastChameleonId: null,
      mode: "grid", // default
    };

    socket.join(roomCode);
    socket.emit("roomJoined", { roomCode, isHost: true });
    io.to(roomCode).emit("playerList", rooms[roomCode].players);
  });

  socket.on("joinRoom", ({ roomCode, name }) => {
    const room = rooms[roomCode];
    if (!room) return;

    room.players.push({ id: socket.id, name });
    socket.join(roomCode);

    socket.emit("roomJoined", {
      roomCode,
      isHost: socket.id === room.hostId,
    });

    io.to(roomCode).emit("playerList", room.players);
  });

  socket.on("setMode", ({ roomCode, mode }) => {
    const room = rooms[roomCode];
    if (!room) return;
    if (socket.id !== room.hostId) return;

    room.mode = mode;

    io.to(roomCode).emit("modeUpdate", mode);
  });

  socket.on("startRound", ({ roomCode }) => {
    const room = rooms[roomCode];
    if (!room) return;

    const mode = room.mode;

    const players = room.players.map((p) => p.id);
    const chameleonId = players[Math.floor(Math.random() * players.length)];

    // GRID MODE
    if (mode === "grid") {
      const gridPositions = [];
      const letters = ["A", "B", "C", "D"];
      for (let l of letters) {
        for (let n = 1; n <= 4; n++) {
          gridPositions.push(`${l}${n}`);
        }
      }

      shuffle(gridPositions);
      const sharedGridId = gridPositions[0]; // one cell for everyone

      room.players.forEach((player) => {
        if (player.id === chameleonId) {
          io.to(player.id).emit("roundInfo", {
            role: "chameleon",
          });
        } else {
          io.to(player.id).emit("roundInfo", {
            role: "grid",
            gridId: sharedGridId,
          });
        }
      });
    }

    if (mode === "word") {
      const category =
        WORD_CATEGORIES[Math.floor(Math.random() * WORD_CATEGORIES.length)];

      const chosenWord =
        category.words[Math.floor(Math.random() * category.words.length)];

      room.players.forEach((player) => {
        if (player.id === chameleonId) {
          io.to(player.id).emit("roundInfo", {
            role: "chameleon",
            category: category.category,
            words: category.words,
          });
        } else {
          io.to(player.id).emit("roundInfo", {
            role: "word",
            category: category.category,
            words: category.words,
            chosenWord,
          });
        }
      });
    }

    io.to(roomCode).emit("startingPlayer", {
      playerId:
        room.lastChameleonId ??
        players[Math.floor(Math.random() * players.length)],
    });
    room.lastChameleonId = chameleonId;
  });

  socket.on("disconnect", () => {
    for (const roomCode in rooms) {
      const room = rooms[roomCode];
      room.players = room.players.filter((p) => p.id !== socket.id);

      if (room.players.length === 0) {
        delete rooms[roomCode];
      } else {
        if (room.hostId === socket.id) {
          room.hostId = room.players[0].id;
        }
        io.to(roomCode).emit("playerList", room.players);
      }
    }
  });
});

server.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});
