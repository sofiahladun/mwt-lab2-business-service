const express = require('express');
const Order = require('../models/Order');
const { sendToUserService, getReceivedMessages } = require('../services/rabbitmq');

const router = express.Router();

// Отримати список замовлень
router.get('/orders', async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) {
      filter.status = req.query.status;
    }
    const orders = await Order.find(filter).sort({ createdAt: -1 });
    res.status(200).json({ count: orders.length, orders });
  } catch (error) {
    res.status(500).json({ message: 'Помилка отримання замовлень', error: error.message });
  }
});

// Отримати замовлення за ID
router.get('/orders/:id', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Замовлення не знайдено' });
    }
    res.status(200).json({ order });
  } catch (error) {
    res.status(400).json({ message: 'Некоректний ID замовлення', error: error.message });
  }
});

// Створити замовлення + надіслати подію для User Service у RabbitMQ
router.post('/orders', async (req, res) => {
  try {
    const { title, description, quantity, price, customerUsername, customerId } = req.body;

    if (!title || !customerUsername) {
      return res.status(400).json({ message: 'Поля title та customerUsername є обовʼязковими' });
    }

    const order = await Order.create({
      title,
      description,
      quantity,
      price,
      customerUsername,
      customerId,
    });

    await sendToUserService({
      event: 'ORDER_CREATED',
      orderId: order._id,
      title: order.title,
      customerUsername: order.customerUsername,
      status: order.status,
    });

    res.status(201).json({
      message: 'Замовлення створено та сповіщення надіслано до RabbitMQ',
      order,
    });
  } catch (error) {
    res.status(500).json({ message: 'Помилка створення замовлення', error: error.message });
  }
});

// Оновити статус замовлення + надіслати подію для User Service
router.patch('/orders/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const allowedStatuses = ['pending', 'approved', 'in_progress', 'completed', 'cancelled'];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: `Недопустимий статус. Дозволені: ${allowedStatuses.join(', ')}`,
      });
    }

    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );

    if (!order) {
      return res.status(404).json({ message: 'Замовлення не знайдено' });
    }

    await sendToUserService({
      event: 'ORDER_STATUS_UPDATED',
      orderId: order._id,
      title: order.title,
      customerUsername: order.customerUsername,
      newStatus: order.status,
    });

    res.status(200).json({
      message: 'Статус замовлення оновлено та надіслано в RabbitMQ',
      order,
    });
  } catch (error) {
    res.status(500).json({ message: 'Помилка оновлення статусу', error: error.message });
  }
});

// Видалити замовлення
router.delete('/orders/:id', async (req, res) => {
  try {
    const order = await Order.findByIdAndDelete(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Замовлення не знайдено' });
    }

    await sendToUserService({
      event: 'ORDER_DELETED',
      orderId: order._id,
      customerUsername: order.customerUsername,
    });

    res.status(200).json({ message: 'Замовлення видалено', deletedId: order._id });
  } catch (error) {
    res.status(500).json({ message: 'Помилка видалення замовлення', error: error.message });
  }
});

// Надіслати довільне повідомлення до Користувацького мікросервісу
router.post('/send-message', async (req, res) => {
  try {
    const { event, payload } = req.body;

    if (!event) {
      return res.status(400).json({ message: 'Поле event є обовʼязковим' });
    }

    const sent = await sendToUserService({
      event,
      payload: payload || {},
    });

    res.status(200).json({
      message: 'Повідомлення успішно надіслано до RabbitMQ для User Service',
      details: sent,
    });
  } catch (error) {
    res.status(500).json({ message: 'Помилка відправки в RabbitMQ', error: error.message });
  }
});

// Переглянути зчитані повідомлення від Користувацького мікросервісу
router.get('/messages', (req, res) => {
  res.status(200).json({
    count: getReceivedMessages().length,
    messages: getReceivedMessages(),
  });
});

module.exports = router;