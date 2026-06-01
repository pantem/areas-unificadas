const mongoose = require('mongoose');

const inmuebleSchema = new mongoose.Schema({
  inmueble_id: {
    type: String,
    required: true,
    trim: true
  },
  area: {
    type: String,
    index: true,
    trim: true
  },
  data: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Inmueble', inmuebleSchema);