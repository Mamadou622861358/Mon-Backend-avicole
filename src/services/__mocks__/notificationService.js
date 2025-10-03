// Mock pour le service de notification
const publishNotification = jest.fn().mockImplementation(({ user, title, message, type, relatedId, data }) => {
  console.log(`[MOCK] Notification publiée pour l'utilisateur ${user}: ${title} - ${message}`);
  return Promise.resolve({
    success: true,
    notification: {
      _id: 'mocked-notification-id',
      user,
      title,
      message,
      type,
      relatedId,
      data,
      read: false,
      createdAt: new Date()
    }
  });
});

// Simuler l'objet io pour les tests
const io = {
  to: jest.fn().mockReturnThis(),
  emit: jest.fn()
};

module.exports = {
  publishNotification,
  io
};
