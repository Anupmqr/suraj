import mongoose from 'mongoose';

const sectionStateSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
  },
  section: {
    type: String,
    enum: ['listening', 'reading', 'writing', 'speaking'],
    required: true,
  },
  // Track which JSON pool index has been consumed per difficulty for this section
  poolCursor: {
    easy: { type: Number, default: 0 },
    medium: { type: Number, default: 0 },
    hard: { type: Number, default: 0 },
    veryHard: { type: Number, default: 0 },
  },
  currentBand: {
    type: Number,
  },
  lastDifficulty: {
    type: String,
    enum: ['easy', 'medium', 'hard', 'veryHard'],
  },
  history: [
    {
      at: Date,
      scorePercent: Number,
      band: Number,
      difficulty: String,
    },
  ],
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

sectionStateSchema.index({ sessionId: 1, section: 1 }, { unique: true });

export default mongoose.models.SectionState || mongoose.model('SectionState', sectionStateSchema);
