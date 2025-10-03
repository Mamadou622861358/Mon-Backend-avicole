// Mock pour le service d'email
const sendEmail = jest.fn().mockResolvedValue({ messageId: 'mocked-message-id' });
const sendOrderConfirmationEmail = jest.fn().mockResolvedValue(true);

module.exports = {
  sendEmail,
  sendOrderConfirmationEmail
};
