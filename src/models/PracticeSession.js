import mongoose from 'mongoose';

const practiceSessionSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    index: true,
  },
  section: {
    type: String,
    enum: ['listening', 'reading', 'writing', 'speaking'],
    required: true,
  },
  difficulty: {
    type: String,
    enum: ['easy', 'medium', 'hard', 'veryHard'],
    required: true,
  },
  questions: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
  },
  userAnswers: {
    type: mongoose.Schema.Types.Mixed,
  },
  scorePercent: {
    type: Number,
  },
  predictedBand: {
    type: Number,
  },
  startedAt: {
    type: Date,
    default: Date.now,
  },
  endedAt: {
    type: Date,
  },
});

practiceSessionSchema.index({ sessionId: 1, section: 1 });

export default mongoose.models.PracticeSession || mongoose.model('PracticeSession', practiceSessionSchema);
