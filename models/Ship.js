const mongoose = require('mongoose');
module.exports = mongoose.model('Ship', new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  imoNumber: { type: String, required: true, unique: true, trim: true },
  flag: { type: String, default: 'Ukraine' },
  shipType: { type: String, default: 'Cargo' },
}, { timestamps: true }));