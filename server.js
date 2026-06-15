const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');
const db = require('./database');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ noServer: true });

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_key_antigravity';

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Helper for JWT generation
const generateToken = (user) => {
  return jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
};

// Authentication Middleware
const authenticateJWT = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access token missing or invalid' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Token is invalid or expired' });
  }
};

// WebSocket connection handling with JWT validation
server.on('upgrade', (request, socket, head) => {
  try {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
    const token = url.searchParams.get('token');
    
    if (!token) {
      socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
      socket.destroy();
      return;
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    wss.handleUpgrade(request, socket, head, (ws) => {
      ws.userId = decoded.id;
      wss.emit('connection', ws, request);
    });
  } catch (err) {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    socket.destroy();
  }
});

wss.on('connection', (ws) => {
  // Connection succeeded. Log locally.
  console.log(`WebSocket client connected for user: ${ws.userId}`);

  ws.on('close', () => {
    console.log(`WebSocket client disconnected for user: ${ws.userId}`);
  });
});

// Broadcast changes to all open tabs of a specific user
const broadcastTaskUpdate = (userId, action, task) => {
  const payload = JSON.stringify({ action, task });
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN && client.userId === userId) {
      client.send(payload);
    }
  });
};

/* --- REST ROUTES --- */

// Register Route
app.post('/api/auth/register', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const existingUser = db.users.findOne({ username });
  if (existingUser) {
    return res.status(400).json({ error: 'Username is already taken' });
  }

  const hashedPassword = bcrypt.hashSync(password, 10);
  const newUser = db.users.insert({
    username,
    password: hashedPassword
  });

  const token = generateToken(newUser);
  res.status(201).json({
    message: 'User registered successfully',
    token,
    user: { id: newUser.id, username: newUser.username }
  });
});

// Login Route
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const user = db.users.findOne({ username });
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  const token = generateToken(user);
  res.json({
    message: 'Login successful',
    token,
    user: { id: user.id, username: user.username }
  });
});

// Get User Profile Route
app.get('/api/auth/me', authenticateJWT, (req, res) => {
  res.json({ user: req.user });
});

// Get User Tasks Route
app.get('/api/tasks', authenticateJWT, (req, res) => {
  const tasks = db.tasks.find({ userId: req.user.id });
  // Sort tasks by updated/created date descending
  tasks.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  res.json({ tasks });
});

// Create Task Route
app.post('/api/tasks', authenticateJWT, (req, res) => {
  const { title, description, status, dueDate } = req.body;

  if (!title) {
    return res.status(400).json({ error: 'Task title is required' });
  }

  const newTask = db.tasks.insert({
    title,
    description: description || '',
    status: status || 'pending', // pending, in_progress, completed
    dueDate: dueDate || null,
    userId: req.user.id
  });

  broadcastTaskUpdate(req.user.id, 'create', newTask);
  res.status(201).json({ task: newTask });
});

// Update Task Route
app.put('/api/tasks/:id', authenticateJWT, (req, res) => {
  const { id } = req.params;
  const { title, description, status, dueDate } = req.body;

  const task = db.tasks.findById(id);
  if (!task) {
    return res.status(404).json({ error: 'Task not found' });
  }

  if (task.userId !== req.user.id) {
    return res.status(403).json({ error: 'Not authorized to update this task' });
  }

  const updates = {};
  if (title !== undefined) updates.title = title;
  if (description !== undefined) updates.description = description;
  if (status !== undefined) updates.status = status;
  if (dueDate !== undefined) updates.dueDate = dueDate;

  const updatedTask = db.tasks.update(id, updates);
  broadcastTaskUpdate(req.user.id, 'update', updatedTask);
  res.json({ task: updatedTask });
});

// Delete Task Route
app.delete('/api/tasks/:id', authenticateJWT, (req, res) => {
  const { id } = req.params;

  const task = db.tasks.findById(id);
  if (!task) {
    return res.status(404).json({ error: 'Task not found' });
  }

  if (task.userId !== req.user.id) {
    return res.status(403).json({ error: 'Not authorized to delete this task' });
  }

  db.tasks.delete(id);
  broadcastTaskUpdate(req.user.id, 'delete', { id });
  res.json({ message: 'Task deleted successfully', id });
});

// Wildcard fallback to serve index.html for client-side routing if any
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
server.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
