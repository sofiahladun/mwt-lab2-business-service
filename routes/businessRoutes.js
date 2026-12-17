const express = require('express');
const Port = require('../models/Port');
const Ship = require('../models/Ship');
const BerthRecord = require('../models/BerthRecord');
const { sendToUserService, getReceivedMessages } = require('../services/rabbitmq');

const router = express.Router();

const requireAdmin = (req, res, next) => {
  if (req.headers['x-user-role'] !== 'admin') {
    return res.status(403).json({ message: 'Дія дозволена лише оператору з правами адміністратора' });
  }
  next();
};

// Додавання/зміна інформації про порти (тільки admin)
router.post('/ports', requireAdmin, async (req, res) => {
  const port = await Port.create(req.body);
  await sendToUserService({ event: 'PORT_ADDED', portId: port._id, name: port.name });
  res.status(201).json({ port });
});

router.put('/ports/:id', requireAdmin, async (req, res) => {
  const port = await Port.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!port) return res.status(404).json({ message: 'Порт не знайдено' });
  res.status(200).json({ port });
});

router.get('/ports', async (req, res) => {
  res.status(200).json({ ports: await Port.find() });
});

// Додавання/зміна інформації про кораблі (тільки admin)
router.post('/ships', requireAdmin, async (req, res) => {
  const ship = await Ship.create(req.body);
  await sendToUserService({ event: 'SHIP_ADDED', shipId: ship._id, name: ship.name });
  res.status(201).json({ ship });
});

router.put('/ships/:id', requireAdmin, async (req, res) => {
  const ship = await Ship.findByIdAndUpdate(req.params.id, req.body, { new: true });
  if (!ship) return res.status(404).json({ message: 'Корабель не знайдено' });
  res.status(200).json({ ship });
});

router.get('/ships', async (req, res) => {
  res.status(200).json({ ships: await Ship.find() });
});

// Додавання оператором інформації про кораблі на причалах порту (operator або admin)
router.post('/berths', async (req, res) => {
  const record = await BerthRecord.create(req.body);
  await sendToUserService({
    event: 'SHIP_ASSIGNED_TO_BERTH',
    berthRecordId: record._id,
    berthNumber: record.berthNumber,
    operatorUsername: record.operatorUsername,
  });
  res.status(201).json({ record });
});

router.get('/berths', async (req, res) => {
  const records = await BerthRecord.find().populate('portId').populate('shipId');
  res.status(200).json({ count: records.length, records });
});

router.get('/messages', (req, res) => {
  res.status(200).json({ count: getReceivedMessages().length, messages: getReceivedMessages() });
});

module.exports = router;