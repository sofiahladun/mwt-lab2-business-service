const mongoose = require('mongoose');
module.exports = mongoose.model('BerthRecord', new mongoose.Schema({
  portId: { type: mongoose.Schema.Types.ObjectId, ref: 'Port', required: true },
  shipId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ship', required: true },
  berthNumber: { type: String, required: true },
  status: { type: String, enum: ['scheduled', 'moored', 'departed'], default: 'moored' },
  operatorUsername: { type: String, required: true },
  arrivedAt: { type: Date, default: Date.now },
}, { timestamps: true }));