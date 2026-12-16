const amqp = require('amqplib');
const Order = require('../models/Order');

let connection = null;
let channel = null;

const QUEUE_FROM_USER = process.env.QUEUE_FROM_USER || 'user_to_business_queue';
const QUEUE_TO_USER = process.env.QUEUE_TO_USER || 'business_to_user_queue';

const receivedMessages = [];

const buildRabbitUrl = () => {
  const user = process.env.RABBITMQ_USERNAME || 'guest';
  const pass = process.env.RABBITMQ_PASSWORD || 'guest';
  const host = process.env.RABBITMQ_HOST || 'app-queue-message';
  const port = process.env.RABBITMQ_AMQP_PORT || '5672';
  const vhost = process.env.RABBITMQ_VHOST || '/';
  const vhostPath = vhost === '/' ? '' : `/${encodeURIComponent(vhost)}`;
  return `amqp://${user}:${pass}@${host}:${port}${vhostPath}`;
};

const connectRabbitMQ = async (retries = 5, delay = 5000) => {
  const rabbitUrl = buildRabbitUrl();

  for (let i = 1; i <= retries; i++) {
    try {
      connection = await amqp.connect(rabbitUrl);
      channel = await connection.createChannel();

      await channel.assertQueue(QUEUE_FROM_USER, { durable: true });
      await channel.assertQueue(QUEUE_TO_USER, { durable: true });

      console.log('RabbitMQ успішно підключено до app-queue-message. Черги готові.');

      consumeFromUserService();
      return;
    } catch (error) {
      console.error(`Спроба ${i}/${retries} підключення до RabbitMQ не вдалася:`, error.message);
      if (i === retries) {
        throw error;
      }
      await new Promise((res) => setTimeout(res, delay));
    }
  }
};

// Надсилання повідомлення, призначеного для Користувацького мікросервісу
const sendToUserService = async (payload) => {
  if (!channel) {
    throw new Error('Канал RabbitMQ не ініціалізовано');
  }

  const messageObject = {
    source: 'business-service',
    timestamp: new Date().toISOString(),
    data: payload,
  };

  const buffer = Buffer.from(JSON.stringify(messageObject));
  channel.sendToQueue(QUEUE_TO_USER, buffer, { persistent: true });
  console.log(`[RabbitMQ -> User Service] Надіслано у ${QUEUE_TO_USER}:`, messageObject);
  return messageObject;
};

// Зчитування повідомлень від Користувацького мікросервісу
const consumeFromUserService = () => {
  if (!channel) return;

  console.log(`Очікування повідомлень у черзі: ${QUEUE_FROM_USER}...`);

  channel.consume(QUEUE_FROM_USER, async (msg) => {
    if (msg === null) return;

    const rawContent = msg.content.toString();
    let parsedContent;

    try {
      parsedContent = JSON.parse(rawContent);
    } catch {
      parsedContent = { text: rawContent };
    }

    console.log(`[RabbitMQ <- User Service] Отримано з ${QUEUE_FROM_USER}:`, parsedContent);

    receivedMessages.push({
      receivedAt: new Date().toISOString(),
      content: parsedContent,
    });

    try {
      const eventData = parsedContent.data || parsedContent;

      if (eventData.event === 'CREATE_ORDER') {
        const orderPayload = eventData.payload || {};
        const newOrder = await Order.create({
          title: orderPayload.product || orderPayload.title || 'Замовлення з User Service',
          description: orderPayload.description || 'Створено автоматично через RabbitMQ',
          quantity: orderPayload.quantity || 1,
          price: orderPayload.price || 0,
          status: 'approved',
          customerUsername: eventData.senderUsername || 'unknown_user',
          customerId: eventData.senderUserId || null,
        });

        await sendToUserService({
          event: 'ORDER_APPROVED',
          orderId: newOrder._id,
          title: newOrder.title,
          customerUsername: newOrder.customerUsername,
          status: newOrder.status,
        });
      }

      if (eventData.event === 'USER_REGISTERED') {
        await sendToUserService({
          event: 'USER_PROFILE_INITIALIZED',
          userId: eventData.userId,
          username: eventData.username,
          message: 'Бізнес-мікросервіс синхронізував нового користувача',
        });
      }

      channel.ack(msg);
    } catch (processingError) {
      console.error('Помилка обробки повідомлення з RabbitMQ:', processingError.message);
      channel.ack(msg);
    }
  });
};

const getReceivedMessages = () => receivedMessages;

module.exports = {
  connectRabbitMQ,
  sendToUserService,
  getReceivedMessages,
};