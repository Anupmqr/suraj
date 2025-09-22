import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  initialScores: {
    listening: Number,
    reading: Number,
    writing: Number,
    speaking: Number,
  },
  targetScores: {
    listening: Number,
    reading: Number,
    writing: Number,
    speaking: Number,
    overall: Number,
  },
});

export default mongoose.models.Session || mongoose.model('Session', sessionSchema);
