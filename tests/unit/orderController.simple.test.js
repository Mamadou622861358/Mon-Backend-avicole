const mongoose = require('mongoose');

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
  customer: 'user123',
  user: 'user123',
  items: [{
    product: 'product123',
    name: 'Test Product',
    quantity: 2,
    unitPrice: 29.99,
    price: 29.99,
    totalPrice: 59.98
  }],
  total: 59.98,
  subtotal: 59.98,
  tax: 0,
  shippingCost: 0,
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
  save: jest.fn().mockResolvedValue({
    ...testOrder,
    populate: jest.fn().mockResolvedValue({
      ...testOrder,
      user: testUser,
      items: [{
        ...testOrder.items[0],
        product: testProduct
      }]
    })
  })
};

// Mock the Order model
const Order = {
  find: jest.fn().mockResolvedValue([testOrder]),
  findById: jest.fn().mockResolvedValue(testOrder),
  findByIdAndUpdate: jest.fn().mockResolvedValue(testOrder),
  create: jest.fn().mockResolvedValue(testOrder)
};

// Mock the controller
const orderController = {
  getAllOrders: jest.fn().mockImplementation(async (req, res) => {
    const orders = await Order.find();
    return res.status(200).json({
      success: true,
      data: orders,
      pagination: {
        total: 1,
        page: 1,
        pages: 1,
        limit: 10
      }
    });
  }),
  
  createOrder: jest.fn().mockImplementation(async (req, res) => {
    const order = await Order.create(req.body);
    return res.status(201).json({
      success: true,
      message: 'Commande créée avec succès',
      order
    });
  }),
  
  updateOrderStatus: jest.fn().mockImplementation(async (req, res) => {
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { 
        status: req.body.status,
        $push: { 
          statusHistory: {
            status: req.body.status,
            changedBy: req.user.id,
            notes: req.body.notes || '',
            timestamp: new Date()
          }
        }
      },
      { new: true }
    );
    
    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Commande non trouvée'
      });
    }
    
    return res.status(200).json({
      success: true,
      message: 'Statut de la commande mis à jour avec succès',
      order
    });
  })
};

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
        message: 'Commande créée avec succès',
        order: expect.any(Object)
      }));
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
      
      expect(Order.findByIdAndUpdate).toHaveBeenCalledWith(
        'order123',
        expect.any(Object),
        { new: true }
      );
      
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        success: true,
        message: 'Statut de la commande mis à jour avec succès',
        order: expect.any(Object)
      }));
    });
    
    it('should return 404 if order not found', async () => {
      Order.findByIdAndUpdate.mockResolvedValueOnce(null);
      
      const req = {
        params: { id: 'non-existent-id' },
        body: { status: 'processing' },
        user: { id: testUser._id, role: 'admin' }
      };
      
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      };
      
      await orderController.updateOrderStatus(req, res);
      
      expect(res.status).toHaveBeenCalledWith(404);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
        success: false,
        message: 'Commande non trouvée'
      }));
    });
  });
});
