const mongoose = require('mongoose');
const sinon = require('sinon');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Mock external services
const mockPublishNotification = jest.fn().mockResolvedValue(true);
const mockSendOrderConfirmationEmail = jest.fn().mockResolvedValue(true);

// Mock models
const User = {
  findById: jest.fn(),
  create: jest.fn()
};

const Product = {
  findById: jest.fn(),
  create: jest.fn()
};

const Order = {
  find: jest.fn(),
  findById: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  create: jest.fn()
};

// Mock the order controller
const orderController = {
  getAllOrders: jest.fn(),
  createOrder: jest.fn(),
  updateOrderStatus: jest.fn()
};

// Mock the notification and email services
const notificationService = {
  publishNotification: mockPublishNotification
};

const emailService = {
  sendOrderConfirmationEmail: mockSendOrderConfirmationEmail
};

// Mock the module system
jest.mock('../../../src/models/User', () => User);
jest.mock('../../../src/models/Product', () => Product);
jest.mock('../../../src/models/Order', () => Order);
jest.mock('../../../src/controllers/orderController', () => orderController);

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
  save: jest.fn().mockImplementation(function() {
    return Promise.resolve(this);
  })
};

// Configure mocks before tests
beforeEach(() => {
  // Clear all mocks before each test
  jest.clearAllMocks();
  
  // Setup default mock implementations
  User.findById.mockResolvedValue(testUser);
  Product.findById.mockResolvedValue(testProduct);
  
  // Mock Order.find() for listing orders
  Order.find.mockResolvedValue([testOrder]);
  
  // Mock Order.findById
  Order.findById.mockResolvedValue(testOrder);
  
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
            price: testProduct.variants[0].price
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
  });
});
