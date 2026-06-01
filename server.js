require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const XLSX = require('xlsx');
const path = require('path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Inmueble = require('./models/Inmueble');
const Area = require('./models/Area');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your_jwt_secret_change_in_production';

// Middleware
app.use(express.json());
app.use(express.static('public'));

// MongoDB connection and index management
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unificacion')
.then(async () => {
  console.log('Connected to MongoDB');
  // Drop the unique index on inmueble_id to allow duplicates
  try {
    await mongoose.connection.db.collection('inmuebles').dropIndex('inmueble_id_1');
    console.log('Dropped unique index inmueble_id_1');
  } catch (_) {
    // Index may not exist, that's fine
  }
})
.catch(err => console.error('MongoDB connection error:', err));

// Multer storage configuration (memory storage for immediate processing)
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// Middleware to verify JWT token
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>
  if (!token) return res.sendStatus(401); // No token provided

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.sendStatus(403); // Invalid token
    req.user = user;
    next();
  });
};

// Middleware to check role (optional, can be used per route)
const authorizeRole = (roles) => {
  return (req, res, next) => {
    if (!req.user) return res.sendStatus(401);
    if (!roles.includes(req.user.role)) {
      return res.sendStatus(403); // Insufficient permissions
    }
    next();
  };
};

// Route for registering a new user
app.post('/register', async (req, res) => {
  try {
    const { username, password, role, area } = req.body;

    // Validate input
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    // Create new user
    const user = new User({
      username,
      password, // will be hashed by pre-save hook
      role: role || 'area_user',
      area: role === 'area_user' ? area : undefined // area_user must have area, super_admin can have undefined
    });

    // Validate area for area_user
    if (role === 'area_user' && !area) {
      return res.status(400).json({ error: 'Area is required for area_user role' });
    }

    // Hash password before saving
    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(user.password, salt);

    await user.save();
    res.status(201).json({ message: 'User created successfully' });
  } catch (error) {
    console.error('Error registering user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route for logging in
app.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    // Find user by username
    const user = await User.findOne({ username });
    if (!user) {
      return res.status(400).json({ error: 'Invalid username or password' });
    }

    // Check if user is active (explicit false check to allow undefined/null from old users)
    if (user.active === false) {
      return res.status(403).json({ error: 'User account is disabled. Contact an administrator.' });
    }

    // Check password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(400).json({ error: 'Invalid username or password' });
    }

    // Generate JWT
    const token = jwt.sign(
      { userId: user._id, username: user.username, role: user.role, area: user.area },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    res.json({ token, user: { id: user._id, username: user.username, role: user.role, area: user.area } });
  } catch (error) {
    console.error('Error logging in:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route to get current user info
app.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-password');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Protected routes: All API routes below require authentication
// We'll apply authenticateToken to all the existing API routes

// Route for uploading Excel file (now protected)
app.post('/upload', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).send('No file uploaded.');
    }

    // Determine the area for this upload
    let uploadArea;
    if (req.user.role === 'area_user') {
      // Area user: use their area, ignore any area sent in the form
      uploadArea = req.user.area;
    } else {
      // Super admin: area must be provided in the form
      uploadArea = req.body.area;
      if (!uploadArea) {
        return res.status(400).json({ error: 'Area is required for super admin upload' });
      }
    }

    // Parse Excel file
    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { defval: null });

    // Process each row
    for (const row of jsonData) {
      const inmueble_id = row.inmueble_id;
      if (!inmueble_id) {
        continue; // Skip rows without inmueble_id
      }

      // Insert each row as a new document regardless of inmueble_id duplicates
      const { inmueble_id: _, ...restData } = row;
      await Inmueble.create({ inmueble_id, data: restData, area: uploadArea });
    }

    res.status(200).json({ message: 'File processed successfully', rowsProcessed: jsonData.length });
  } catch (error) {
    console.error('Error processing file:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route to get all inmuebles (with pagination, search, and area filtering)
app.get('/inmuebles', authenticateToken, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;
    const search = req.query.search?.trim() || '';

    // Build filter
    let filter = {};
    // If area query param is provided, filter by it
    const areaParam = req.query.area?.trim();
    if (areaParam) {
      filter.area = areaParam;
    } else if (req.user.role === 'area_user') {
      // Fallback: area_user without explicit area sees only their own
      filter.area = req.user.area;
    }
    // If there's a search, add it to the filter
    if (search) {
      filter.inmueble_id = { $regex: search, $options: 'i' };
    }

    const [results, total] = await Promise.all([
      Inmueble.find(filter).sort({ _id: -1 }).skip(skip).limit(limit),
      Inmueble.countDocuments(filter)
    ]);

    res.json({
      data: results,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        search
      }
    });
  } catch (error) {
    console.error('Error fetching inmuebles:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route to get a single inmueble by ID (now with area check for area_user)
app.get('/inmuebles/:id', authenticateToken, async (req, res) => {
  try {
    // Build query: by inmueble_id and area if area_user
    let query = { _id: req.params.id };
    if (req.user.role === 'area_user') {
      query.area = req.user.area;
    }

    const inmueble = await Inmueble.findOne(query);
    if (!inmueble) {
      return res.status(404).json({ error: 'Inmueble not found or access denied' });
    }
    res.json(inmueble);
  } catch (error) {
    console.error('Error fetching inmueble:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route to update an inmueble by ID
app.put('/inmuebles/:id', authenticateToken, async (req, res) => {
  try {
    let query = { _id: req.params.id };
    if (req.user.role === 'area_user') {
      query.area = req.user.area;
    }

    const { data, area } = req.body;

    // Build update object
    let update = {};
    if (data !== undefined) update.data = data;
    if (area !== undefined && req.user.role === 'super_admin') update.area = area;

    const inmueble = await Inmueble.findOneAndUpdate(query, { $set: update }, { new: true });
    if (!inmueble) {
      return res.status(404).json({ error: 'Inmueble not found or access denied' });
    }
    res.json({ message: 'Inmueble updated', inmueble });
  } catch (error) {
    console.error('Error updating inmueble:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route to delete an inmueble by ID
app.delete('/inmuebles/:id', authenticateToken, async (req, res) => {
  try {
    let query = { _id: req.params.id };
    if (req.user.role === 'area_user') {
      query.area = req.user.area;
    }

    const inmueble = await Inmueble.findOneAndDelete(query);
    if (!inmueble) {
      return res.status(404).json({ error: 'Inmueble not found or access denied' });
    }
    res.json({ message: 'Inmueble deleted successfully' });
  } catch (error) {
    console.error('Error deleting inmueble:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Route for dashboard summary (per-area counts for all users, own area for area_user)
app.get('/dashboard/summary', authenticateToken, async (req, res) => {
  try {
    if (req.user.role === 'super_admin') {
      // Get counts per area using aggregation
      const perArea = await Inmueble.aggregate([
        { $group: { _id: '$area', count: { $sum: 1 } } },
        { $sort: { _id: 1 } }
      ]);
      const areas = await Area.find().sort({ name: 1 }).lean();
      // Build result with all registered areas (show 0 for areas with no records)
      const areaCounts = {};
      perArea.forEach(a => { if (a._id) areaCounts[a._id] = a.count; });
      const result = areas.map(a => ({ area: a.name, count: areaCounts[a.name] || 0 }));
      const total = result.reduce((s, a) => s + a.count, 0);
      res.json({ totalInmuebles: total, perArea: result });
    } else {
      // Area user: only their area count
      const total = await Inmueble.countDocuments({ area: req.user.area });
      res.json({ totalInmuebles: total, perArea: [{ area: req.user.area, count: total }] });
    }
  } catch (error) {
    console.error('Error fetching dashboard summary:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== AREAS ====================

// GET /areas - List all areas
app.get('/areas', authenticateToken, async (req, res) => {
  try {
    const areas = await Area.find().sort({ name: 1 });
    res.json(areas);
  } catch (error) {
    console.error('Error listing areas:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /areas - Create a new area (super_admin only)
app.post('/areas', authenticateToken, authorizeRole(['super_admin']), async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Area name is required' });
    }
    const existing = await Area.findOne({ name: name.trim() });
    if (existing) {
      return res.status(400).json({ error: 'Area already exists' });
    }
    const area = await Area.create({ name: name.trim() });
    res.status(201).json(area);
  } catch (error) {
    console.error('Error creating area:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /areas/:id - Delete an area (super_admin only)
app.delete('/areas/:id', authenticateToken, authorizeRole(['super_admin']), async (req, res) => {
  try {
    const area = await Area.findByIdAndDelete(req.params.id);
    if (!area) return res.status(404).json({ error: 'Area not found' });
    res.json({ message: 'Area deleted' });
  } catch (error) {
    console.error('Error deleting area:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==================== ADMIN: User Management ====================
// All admin routes require super_admin role

// GET /admin/users - List users with pagination and search
app.get('/admin/users', authenticateToken, authorizeRole(['super_admin']), async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    const search = req.query.search?.trim() || '';

    let filter = {};
    if (search) {
      filter.$or = [
        { username: { $regex: search, $options: 'i' } },
        { area: { $regex: search, $options: 'i' } }
      ];
    }

    const [users, total] = await Promise.all([
      User.find(filter).select('-password').skip(skip).limit(limit).sort({ createdAt: -1 }),
      User.countDocuments(filter)
    ]);

    res.json({
      data: users,
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit), search }
    });
  } catch (error) {
    console.error('Error listing users:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /admin/users/:id - Get single user
app.get('/admin/users/:id', authenticateToken, authorizeRole(['super_admin']), async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (error) {
    console.error('Error getting user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /admin/users - Create new user
app.post('/admin/users', authenticateToken, authorizeRole(['super_admin']), async (req, res) => {
  try {
    const { username, password, role, area } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    const existing = await User.findOne({ username });
    if (existing) return res.status(400).json({ error: 'Username already exists' });

    if (role === 'area_user' && !area) {
      return res.status(400).json({ error: 'Area is required for area_user role' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = new User({
      username,
      password: hashedPassword,
      role: role || 'area_user',
      area: role === 'area_user' ? area : undefined
    });

    await user.save();
    const { password: _, ...userWithoutPassword } = user.toObject();
    res.status(201).json({ message: 'User created successfully', user: userWithoutPassword });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PUT /admin/users/:id - Update user
app.put('/admin/users/:id', authenticateToken, authorizeRole(['super_admin']), async (req, res) => {
  try {
    const { username, password, role, area, active } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (username && username !== user.username) {
      const existing = await User.findOne({ username });
      if (existing) return res.status(400).json({ error: 'Username already taken' });
      user.username = username;
    }

    if (password) {
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(password, salt);
    }

    if (role !== undefined) user.role = role;
    if (area !== undefined) user.area = role === 'super_admin' ? undefined : area;
    if (active !== undefined) user.active = active;

    await user.save();
    const { password: _, ...userWithoutPassword } = user.toObject();
    res.json({ message: 'User updated', user: userWithoutPassword });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /admin/users/:id - Delete user
app.delete('/admin/users/:id', authenticateToken, authorizeRole(['super_admin']), async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /admin/users/:id/toggle-active - Toggle active status
app.patch('/admin/users/:id/toggle-active', authenticateToken, authorizeRole(['super_admin']), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Prevent deactivating yourself
    if (user._id.toString() === req.user.userId) {
      return res.status(400).json({ error: 'Cannot deactivate yourself' });
    }

    user.active = !user.active;
    await user.save();
    res.json({ message: `User ${user.active ? 'activated' : 'deactivated'}`, active: user.active });
  } catch (error) {
    console.error('Error toggling user:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});