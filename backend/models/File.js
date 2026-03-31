const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['document', 'spreadsheet', 'presentation', 'folder'],
    required: true
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  parent: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'File',
    default: null
  },
  size: {
    type: Number,
    default: 0
  },
  content: {
    type: String,
    default: ""
  }
}, { timestamps: true });

module.exports = mongoose.model('File', fileSchema);
