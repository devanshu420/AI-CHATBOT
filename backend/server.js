require('dotenv').config();
const mongoose = require('mongoose');
const app = require('./src/app');
const { createServer } = require('http');
const { Server } = require('socket.io');
const generateResponse = require('./src/services/ai.service');

const { MONGO_URI } = process.env;

if (!MONGO_URI) {
  console.error('MONGO_URI is not set');
  process.exit(1);
}

mongoose
  .connect(MONGO_URI)
  .then(() => console.log('MongoDB connected'))
  .catch((error) => {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  });

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: 'http://localhost:5173',
  },
});

const chatHistory = [];

io.on('connection', (socket) => {
  console.log('A user connected');

  socket.on('disconnect', () => {
    console.log('A user disconnected');
  });

  /* ai-message */

  socket.on('ai-message', async (data) => {
    console.log('Ai message received:', data);

    chatHistory.push({
      role: 'user',
      parts: [{ text: data }],
    });

    const response = await generateResponse(chatHistory);

    chatHistory.push({
      role: 'model',
      parts: [{ text: response }],
    });
    console.log(response);

    socket.emit('ai-message-response', response);
  });
});

httpServer.listen(3000, () => {
  console.log('Server is running on port 3000');
});
