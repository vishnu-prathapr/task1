const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const Product = require('./models/Product');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// In-memory fallback database
let useMockDb = false;
let mockProducts = [
  {
    _id: 'mock1',
    name: 'Wireless Noise-Canceling Headphones',
    price: 199.99,
    description: 'Premium over-ear headphones with active noise cancellation, 30-hour battery life, and crystal-clear sound.',
    category: 'Electronics',
    imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&q=80',
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    _id: 'mock2',
    name: 'Minimalist Leather Watch',
    price: 125.00,
    description: 'Classic analog watch featuring a genuine leather strap, water-resistant casing, and a sleek, modern watch face.',
    category: 'Accessories',
    imageUrl: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80',
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    _id: 'mock3',
    name: 'Ergonomic Mechanical Keyboard',
    price: 89.99,
    description: 'Tactile mechanical keyboard with customizable RGB backlighting, brown switches, and a comfortable wrist rest.',
    category: 'Electronics',
    imageUrl: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600&q=80',
    createdAt: new Date(),
    updatedAt: new Date()
  }
];

// Database Connection
const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/mern-basic-app';

mongoose.connect(mongoUri, {
  serverSelectionTimeoutMS: 2000 // Timeout quickly if MongoDB isn't running
})
.then(async () => {
  console.log('✅ Successfully connected to MongoDB.');
  // Seed database if empty
  try {
    const count = await Product.countDocuments();
    if (count === 0) {
      console.log('🌱 Seeding database with initial products...');
      // Remove _id from mock products so Mongoose generates them
      const seedData = mockProducts.map(({ _id, ...rest }) => rest);
      await Product.insertMany(seedData);
      console.log('🌱 Seeding complete.');
    }
  } catch (err) {
    console.error('Error seeding database:', err);
  }
})
.catch((err) => {
  console.warn('⚠️ Could not connect to MongoDB. Falling back to an IN-MEMORY mock database.');
  console.warn('💡 To use MongoDB, make sure MongoDB is installed and running on your system (e.g., run `mongod`).');
  useMockDb = true;
});

// API Status Route
app.get('/api/status', (req, res) => {
  res.json({
    status: 'online',
    database: useMockDb ? 'mock-in-memory' : 'mongodb',
    mongoUri: useMockDb ? 'N/A' : mongoUri
  });
});

// CRUD Routes for Products
// 1. GET all products
app.get('/api/products', async (req, res) => {
  try {
    if (useMockDb) {
      return res.json(mockProducts);
    }
    const products = await Product.find().sort({ createdAt: -1 });
    res.json(products);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching products', error: error.message });
  }
});

// 2. GET a single product
app.get('/api/products/:id', async (req, res) => {
  try {
    if (useMockDb) {
      const product = mockProducts.find(p => p._id === req.params.id);
      if (!product) return res.status(404).json({ message: 'Product not found' });
      return res.json(product);
    }
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json(product);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching product', error: error.message });
  }
});

// 3. POST a new product
app.post('/api/products', async (req, res) => {
  try {
    const { name, price, description, category, imageUrl } = req.body;
    if (!name || price === undefined) {
      return res.status(400).json({ message: 'Name and price are required' });
    }

    const productData = {
      name,
      price: Number(price),
      description: description || '',
      category: category || 'General',
      imageUrl: imageUrl || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=500&q=80'
    };

    if (useMockDb) {
      const newProduct = {
        _id: 'mock_' + Math.random().toString(36).substr(2, 9),
        ...productData,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      mockProducts.unshift(newProduct);
      return res.status(201).json(newProduct);
    }

    const newProduct = new Product(productData);
    const savedProduct = await newProduct.save();
    res.status(201).json(savedProduct);
  } catch (error) {
    res.status(400).json({ message: 'Error creating product', error: error.message });
  }
});

// 4. PUT (update) an existing product
app.put('/api/products/:id', async (req, res) => {
  try {
    const { name, price, description, category, imageUrl } = req.body;

    if (useMockDb) {
      const index = mockProducts.findIndex(p => p._id === req.params.id);
      if (index === -1) return res.status(404).json({ message: 'Product not found' });

      mockProducts[index] = {
        ...mockProducts[index],
        name: name !== undefined ? name : mockProducts[index].name,
        price: price !== undefined ? Number(price) : mockProducts[index].price,
        description: description !== undefined ? description : mockProducts[index].description,
        category: category !== undefined ? category : mockProducts[index].category,
        imageUrl: imageUrl !== undefined ? imageUrl : mockProducts[index].imageUrl,
        updatedAt: new Date()
      };
      return res.json(mockProducts[index]);
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      { name, price, description, category, imageUrl },
      { new: true, runValidators: true }
    );

    if (!updatedProduct) return res.status(404).json({ message: 'Product not found' });
    res.json(updatedProduct);
  } catch (error) {
    res.status(400).json({ message: 'Error updating product', error: error.message });
  }
});

// 5. DELETE a product
app.delete('/api/products/:id', async (req, res) => {
  try {
    if (useMockDb) {
      const index = mockProducts.findIndex(p => p._id === req.params.id);
      if (index === -1) return res.status(404).json({ message: 'Product not found' });

      mockProducts.splice(index, 1);
      return res.json({ message: 'Product deleted successfully' });
    }

    const deletedProduct = await Product.findByIdAndDelete(req.params.id);
    if (!deletedProduct) return res.status(404).json({ message: 'Product not found' });
    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting product', error: error.message });
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  if (useMockDb) {
    console.log('👉 [MOCK MODE] Working with mock database. No MongoDB connection required.');
  } else {
    console.log(`👉 Connecting to MongoDB at ${mongoUri}`);
  }
});
