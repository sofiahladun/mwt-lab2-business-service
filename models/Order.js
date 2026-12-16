const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Назва замовлення/позиції є обовʼязковою'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    quantity: {
      type: Number,
      default: 1,
      min: 1,
    },
    price: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'in_progress', 'completed', 'cancelled'],
      default: 'pending',
    },
    customerUsername: {
      type: String,
      required: [true, 'Потрібно вказати username клієнта'],
      trim: true,
    },
    customerId: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', orderSchema);