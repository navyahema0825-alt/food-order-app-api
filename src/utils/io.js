// Holds the Socket.io instance so controllers can emit without circular imports
let io = null;

module.exports = {
  setIO: (instance) => {
    io = instance;
  },
  getIO: () => io,
  emitTo: (room, event, payload) => {
    if (io) io.to(room).emit(event, payload);
  },
};
