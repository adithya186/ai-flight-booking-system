import mongoose from 'mongoose';

const recommendationLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    origin: {
      type: String,
      required: true,
      uppercase: true,
    },
    destination: {
      type: String,
      required: true,
      uppercase: true,
    },
    departureDate: {
      type: String,
      required: true,
    },
    prompt: {
      type: String,
      default: '',
    },
    candidateCount: {
      type: Number,
      default: 0,
    },
    topFlightIds: {
      type: [String],
      default: [],
    },
    topScores: {
      type: [Number],
      default: [],
    },
    dataSource: {
      type: String,
      enum: ['amadeus', 'mock'],
      required: true,
    },
    aiUsed: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

export const RecommendationLog = mongoose.model('RecommendationLog', recommendationLogSchema);
