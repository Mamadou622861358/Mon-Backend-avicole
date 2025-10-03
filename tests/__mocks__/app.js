// Mock pour le module app qui contient l'instance Socket.IO
const io = {
  to: jest.fn().mockReturnThis(),
  emit: jest.fn()
};

module.exports = {
  io
};
