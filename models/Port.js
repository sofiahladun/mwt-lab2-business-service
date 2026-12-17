const mongoose = require('mongoose');
module.exports = mongoose.model('Port', new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  country: { type: String, required: true, trim: true },
  totalBerths: { type: Number, required: true, min: 1 },
}, { timestamps: true }));