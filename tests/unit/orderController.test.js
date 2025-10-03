const mongoose = require('mongoose');
const sinon = require('sinon');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Mock external services
jest.mock('../../../src/services/notificationService', () => ({
  publishNotification: jest.fn().mockResolvedValue(true)
}));

jest.mock('../../../src/services/emailService', () => ({
  sendOrderConfirmationEmail: jest.fn().mockResolvedValue(true)
}));

// Import mocks first to avoid hoisting issues
const { publishNotification } = require('../../../src/services/notificationService');
const { sendOrderConfirmationEmail } = require('../../../src/services/emailService');

// Mock models
jest.mock('../../../src/models/User', () => ({
  findById: jest.fn(),
  create: jest.fn()
}));

jest.mock('../../../src/models/Product', () => ({
  findById: jest.fn(),
  create: jest.fn()
}));

jest.mock('../../../src/models/Order', () => ({
  find: jest.fn(),
  findById: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  create: jest.fn()
}));

// Import the controller
const orderController = require('../../../src/controllers/orderController');

// Import models after mocks are set up
const User = require('../../../src/models/User');
const Product = require('../../../src/models/Product');
const Order = require('../../../src/models/Order');

// Configure mocks before tests
beforeEach(() => {
  // Clear all mocks before each test
  jest.clearAllMocks();
  
  // Setup default mock implementations
  User.findById.mockResolvedValue({
    _id: 'user123',
    prenom: 'John',
    nom: 'Doe',
    email: 'john@example.com',
    role: 'client',
    adresse: {
      rue: '123 Test St',
      ville: 'Test City',
      codePostal: '12345',
      pays: 'Test Country'
    },
    save: jest.fn()
  });
  
  Product.findById.mockResolvedValue({
    _id: 'product123',
    name: 'Test Product',
    price: 29.99,
    stock: 10,
    category: 'category123',
    save: jest.fn()
  });
  
  // Mock Order.find() for listing orders
  Order.find.mockResolvedValue([{
    _id: 'order123',
    orderNumber: 'ORD-123',
    user: 'user123',
    items: [{
      product: 'product123',
      quantity: 2,
      price: 29.99
    }],
    total: 59.98,
    status: 'pending',
    paymentMethod: 'credit_card',
    shippingAddress: {
      rue: '123 Test St',
      ville: 'Test City',
      codePostal: '12345',
      pays: 'Test Country'
    },
    statusHistory: [{
      status: 'pending',
      changedBy: 'user123',
      timestamp: new Date(),
      notes: 'Order created'
    }]
  }]);
  
  // Mock Order.findById
  Order.findById.mockResolvedValue({
    _id: 'order123',
    orderNumber: 'ORD-123',
    user: 'user123',
    items: [{
      product: 'product123',
      quantity: 2,
      price: 29.99
    }],
    total: 59.98,
    status: 'pending',
    paymentMethod: 'credit_card',
    shippingAddress: {
      rue: '123 Test St',
      ville: 'Test City',
      codePostal: '12345',
      pays: 'Test Country'
    },
    statusHistory: [{
      status: 'pending',
      changedBy: 'user123',
      timestamp: new Date(),
      notes: 'Order created'
    }],
    save: jest.fn().mockImplementation(function() {
      return Promise.resolve(this);
    })
  });
  
  // Mock Order.create
  Order.create.mockImplementation((data) => {
    return Promise.resolve({
      ...data,
      _id: 'new-order-123',
      orderNumber: 'ORD-' + Math.floor(Math.random() * 10000),
      status: 'pending',
      statusHistory: [{
        status: 'pending',
        changedBy: data.user,
        timestamp: new Date(),
        notes: 'Order created'
      }]
    });
  });
});

// Test data
const testUser = {
  _id: 'user123',
  prenom: 'John',
  nom: 'Doe',
  email: 'test@example.com',
  telephone: '6123456789',
  role: 'client',
  adresse: {
    rue: '123 Test St',
    ville: 'Test City',
    codePostal: '12345',
    pays: 'Test Country'
  },
  isEmailVerified: true,
  isPhoneVerified: true,
  save: jest.fn()
};

const testProduct = {
  _id: 'product123',
  name: 'Test Product',
  description: 'Test product description',
  price: 29.99,
  stock: 10,
  category: 'category123',
  creator: new mongoose.Types.ObjectId(),
  farm: new mongoose.Types.ObjectId(),
  type: 'physical',
  variants: [{
    name: 'Standard',
    price: 29.99,
    stock: 10
  }],
  save: jest.fn()
};

const testOrder = {
  _id: 'order123',
  orderNumber: 'ORD-123',
  customer: testUser._id,
  user: testUser._id,
  items: [{
    product: testProduct._id,
    name: testProduct.name,
    quantity: 2,
    unitPrice: testProduct.variants[0].price,
    price: testProduct.variants[0].price,
    totalPrice: testProduct.variants[0].price * 2
  }],
  total: 59.98,
  subtotal: 59.98,
  tax: 0,
  shippingCost: 0,
  status: 'pending',
  paymentMethod: 'credit_card',
  shippingAddress: testUser.adresse,
  statusHistory: [{
    status: 'pending',
    changedBy: testUser._id,
    timestamp: new Date(),
    notes: 'Order created'
  }],
  save: jest.fn()
};

      ['taille', 'M'],
      ['couleur', 'Noir']
    ]),
    price: 1000,
    quantity: 10,
    weight: {
      value: 1,
      unit: 'kg'
    },
    barcode: '1234567890123',
    images: ['test.jpg'],
    status: 'active',
    trackInventory: true,
    inventoryPolicy: 'deny',
    lowStockThreshold: 0,
    taxExempt: false,
    requiresShipping: true
  }],
  seo: {
    title: 'Produit de test - Guinée Avicole',
    description: 'Description SEO du produit de test',
    slug: 'test-product'
  },
  tags: ['test', 'produit'],
  status: 'active',
  createdAt: new Date(),
  updatedAt: new Date()
};

const testOrder = {
  _id: new mongoose.Types.ObjectId(),
  orderNumber: 'ORD-123456',
  customer: testUser._id,
  items: [{
    product: testProduct._id,
    name: testProduct.name,
    quantity: 2,
    unitPrice: testProduct.variants[0].price,
    totalPrice: testProduct.variants[0].price * 2
  }],
// Test configuration
describe('Order Controller', () => {
  describe('getAllOrders()', () => {
    it('should return all orders with pagination', async () => {
      const req = {
        query: { page: '1', limit: '10' },
        user: { id: testUser._id, role: 'admin' }
      };
      
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      };
      
      await orderController.getAllOrders(req, res);
      
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        success: true,
        data: expect.any(Array),
        pagination: expect.any(Object)
      }));
      
      const responseData = res.json.mock.calls[0][0];
      expect(Array.isArray(responseData.data)).toBe(true);
      expect(responseData.data[0]).toHaveProperty('orderNumber', 'ORD-123');
    });
    
    it('should filter orders by status', async () => {
      const req = {
        query: { status: 'pending' },
        user: { id: testUser._id, role: 'admin' }
      };
      
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      };
      
      await orderController.getAllOrders(req, res);
      
      expect(Order.find).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'pending' }),
        expect.any(String),
        expect.any(Object)
      );
    });
  });
  
  describe('createOrder()', () => {
    it('should create a new order successfully', async () => {
      const req = {
        body: {
          userId: testUser._id,
          items: [{
            productId: testProduct._id,
            quantity: 2,
            price: testProduct.price
          }],
          shippingAddress: testUser.adresse,
          paymentMethod: 'credit_card',
          total: 59.98
        },
        user: { id: testUser._id }
      };
      
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      };
      
      await orderController.createOrder(req, res);
      
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        success: true,
        message: expect.any(String),
        order: expect.any(Object)
      }));
      
      // Verify notifications were sent
      expect(publishNotification).toHaveBeenCalled();
      expect(sendOrderConfirmationEmail).toHaveBeenCalled();
    });
  });
  
  describe('updateOrderStatus()', () => {
    it('should update order status successfully', async () => {
      const req = {
        params: { id: 'order123' },
        body: { 
          status: 'processing', 
          notes: 'Processing order' 
        },
        user: { id: testUser._id, role: 'admin' }
      };
      
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      };
      
      await orderController.updateOrderStatus(req, res);
      
      expect(Order.findById).toHaveBeenCalledWith('order123');
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        success: true,
        message: 'Statut de la commande mis à jour avec succès',
        order: expect.any(Object)
      }));
    });
    
    it('should return 404 if order not found', async () => {
      Order.findById.mockResolvedValueOnce(null);
      
      const req = {
        params: { id: 'non-existent-id' },
        body: { status: 'processing' },
        user: { id: testUser._id, role: 'admin' }
      };
      
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
        statusCode: 200
      };
      
      await orderController.updateOrderStatus(req, res);
      
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        success: false,
        message: 'Commande non trouvée'
      }));
    });
  });
    it('should restore stock if order is cancelled', async () => {
      const req = {
        params: { id: 'order123' },
        body: { 
          status: 'cancelled',
          notes: 'Order cancelled by user'
        },
        user: { id: testUser._id, role: 'user' }
      };
      
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      };
      
      // Mock product update for stock restoration
      const originalProduct = { ...testProduct, stock: 8 };
      Product.findById.mockResolvedValueOnce(originalProduct);
      
      await orderController.updateOrderStatus(req, res);
      
      expect(Order.findById).toHaveBeenCalledWith('order123');
      expect(Product.findById).toHaveBeenCalledWith(testProduct._id);
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        success: true,
        message: 'Statut de la commande mis à jour avec succès'
      }));
    });
      // Créer une commande avec un produit
      const order = await Order.create({
        ...testOrder,
        _id: new mongoose.Types.ObjectId(),
        orderNumber: 'ORD-789012',
        status: 'processing'
      });
      
      const req = {
        params: { id: order._id },
        body: { status: 'cancelled', notes: 'Annulation par le client' },
        user: { id: testUser._id, role: 'admin' }
      };
      
      const res = {
        status: sinon.stub().returnsThis(),
        json: sinon.stub()
      };
      
      await orderController.updateOrderStatus(req, res);
      
      // Vérifier que le stock a été restauré
      const updatedProduct = await Product.findById(testProduct._id);
      expect(updatedProduct.stock).toBe(testProduct.stock + order.items[0].quantity);
      expect(updatedProduct.sold).toBe(testProduct.sold - order.items[0].quantity);
    });
  });
});
