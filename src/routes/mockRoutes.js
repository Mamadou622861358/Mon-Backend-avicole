/**
 * Routes mock pour tester sans MongoDB
 */

const express = require('express');
const router = express.Router();

// Données simulées pour les tests
const mockData = {
  users: [
    { id: 1, name: 'Admin User', email: 'admin@guinee-avicole.com', role: 'admin', status: 'active' },
    { id: 2, name: 'Mamadou Diallo', email: 'mamadou@example.com', role: 'client', status: 'active' },
    { id: 3, name: 'Fatoumata Camara', email: 'fatoumata@example.com', role: 'farmer', status: 'active' }
  ],
  products: [
    { id: 1, name: 'Poussins Brahma', price: 5000, stock: 150, category: 'poussins', status: 'active' },
    { id: 2, name: 'Poules Pondeuses', price: 25000, stock: 85, category: 'poules', status: 'active' },
    { id: 3, name: 'Aliment Bio', price: 15000, stock: 200, category: 'aliments', status: 'active' }
  ],
  orders: [
    { id: 1, customer: 'Mamadou Diallo', total: 125000, status: 'pending', items: 5, date: '2024-01-20' },
    { id: 2, customer: 'Fatoumata Camara', total: 75000, status: 'completed', items: 3, date: '2024-01-19' }
  ],
  farms: [
    { id: 1, name: 'Ferme Conakry', owner: 'Amadou Barry', location: 'Conakry', animals: 250, status: 'active' },
    { id: 2, name: 'Élevage Kindia', owner: 'Saliou Diallo', location: 'Kindia', animals: 180, status: 'active' }
  ],
  animals: [
    { id: 1, type: 'Poussins', breed: 'Brahma', quantity: 150, age: '2 semaines', health: 'Excellente', farm: 'Ferme Conakry' },
    { id: 2, type: 'Poules', breed: 'ISA Brown', quantity: 85, age: '18 mois', health: 'Bonne', farm: 'Élevage Kindia' }
  ],
  deliveries: [
    { id: 'LIV-001', order: 'CMD-001', customer: 'Mamadou Diallo', status: 'in_transit', driver: 'Saliou Barry' },
    { id: 'LIV-002', order: 'CMD-002', customer: 'Fatoumata Camara', status: 'delivered', driver: 'Amadou Diallo' }
  ],
  reviews: [
    { id: 1, customer: 'Mamadou Diallo', product: 'Poussins Brahma', rating: 5, status: 'approved', comment: 'Excellente qualité' },
    { id: 2, customer: 'Fatoumata Camara', product: 'Aliment Bio', rating: 4, status: 'pending', comment: 'Très bon produit' }
  ],
  notifications: [
    { id: 1, title: 'Nouvelle promotion', message: '20% de réduction sur les poussins', type: 'promotion', status: 'sent' },
    { id: 2, title: 'Maintenance programmée', message: 'Maintenance du site demain', type: 'maintenance', status: 'draft' }
  ]
};

// Dashboard stats
router.get('/admin/dashboard/stats', (req, res) => {
  res.json({
    success: true,
    data: {
      totalUsers: mockData.users.length,
      totalProducts: mockData.products.length,
      totalOrders: mockData.orders.length,
      totalRevenue: mockData.orders.reduce((sum, order) => sum + order.total, 0),
      recentOrders: mockData.orders.slice(0, 5),
      topProducts: mockData.products.slice(0, 5)
    }
  });
});

// Users endpoints
router.get('/admin/users', (req, res) => {
  res.json({
    success: true,
    data: { users: mockData.users, total: mockData.users.length }
  });
});

// Products endpoints
router.get('/admin/products', (req, res) => {
  res.json({
    success: true,
    data: { products: mockData.products, total: mockData.products.length }
  });
});

// Orders endpoints
router.get('/admin/orders', (req, res) => {
  res.json({
    success: true,
    data: { orders: mockData.orders, total: mockData.orders.length }
  });
});

router.post('/admin/orders', (req, res) => {
  const newOrder = { id: Date.now(), ...req.body };
  mockData.orders.push(newOrder);
  res.json({ success: true, data: newOrder });
});

router.put('/admin/orders/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const index = mockData.orders.findIndex(order => order.id === id);
  if (index !== -1) {
    mockData.orders[index] = { ...mockData.orders[index], ...req.body };
    res.json({ success: true, data: mockData.orders[index] });
  } else {
    res.status(404).json({ success: false, message: 'Commande non trouvée' });
  }
});

router.delete('/admin/orders/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const index = mockData.orders.findIndex(order => order.id === id);
  if (index !== -1) {
    mockData.orders.splice(index, 1);
    res.json({ success: true, message: 'Commande supprimée' });
  } else {
    res.status(404).json({ success: false, message: 'Commande non trouvée' });
  }
});

// Farms endpoints
router.get('/admin/farms', (req, res) => {
  res.json({
    success: true,
    data: { farms: mockData.farms, total: mockData.farms.length }
  });
});

// Animals endpoints
router.get('/admin/animals', (req, res) => {
  res.json({
    success: true,
    data: { animals: mockData.animals, total: mockData.animals.length }
  });
});

router.post('/admin/animals', (req, res) => {
  const newAnimal = { id: Date.now(), ...req.body };
  mockData.animals.push(newAnimal);
  res.json({ success: true, data: newAnimal });
});

router.put('/admin/animals/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const index = mockData.animals.findIndex(animal => animal.id === id);
  if (index !== -1) {
    mockData.animals[index] = { ...mockData.animals[index], ...req.body };
    res.json({ success: true, data: mockData.animals[index] });
  } else {
    res.status(404).json({ success: false, message: 'Animal non trouvé' });
  }
});

router.delete('/admin/animals/:id', (req, res) => {
  const id = parseInt(req.params.id);
  const index = mockData.animals.findIndex(animal => animal.id === id);
  if (index !== -1) {
    mockData.animals.splice(index, 1);
    res.json({ success: true, message: 'Animal supprimé' });
  } else {
    res.status(404).json({ success: false, message: 'Animal non trouvé' });
  }
});

// Deliveries endpoints
router.get('/admin/deliveries', (req, res) => {
  res.json({
    success: true,
    data: { deliveries: mockData.deliveries, total: mockData.deliveries.length }
  });
});

// Reviews endpoints
router.get('/admin/reviews', (req, res) => {
  res.json({
    success: true,
    data: { reviews: mockData.reviews, total: mockData.reviews.length }
  });
});

// Notifications endpoints
router.get('/admin/notifications', (req, res) => {
  res.json({
    success: true,
    data: { notifications: mockData.notifications, total: mockData.notifications.length }
  });
});

module.exports = router;
