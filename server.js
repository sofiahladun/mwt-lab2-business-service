require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { connectRabbitMQ } = require('./services/rabbitmq');
const businessRoutes = require('./routes/businessRoutes');

const app = express();
const PORT = process.env.API_PORT || 8801;

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'OK',
    service: 'Business Service',
    environment: process.env.PRODUCTION === 'true' ? 'production' : 'development',
  });
});

app.use('/api/business', businessRoutes);

const startServer = async () => {
  try {
    await connectDB();
    await connectRabbitMQ();

    app.listen(PORT, () => {
      console.log(`Business Service запущено на внутрішньому порту ${PORT}`);
      console.log(`Локальний доступ: http://localhost:${process.env.NODE_LOCAL_PORT || 8081}`);
    });
  } catch (error) {
    console.error('Критична помилка запуску сервера:', error.message);
    process.exit(1);
  }
};

startServer();