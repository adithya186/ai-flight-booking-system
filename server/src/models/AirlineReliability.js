import mongoose from 'mongoose';

const airlineReliabilitySchema = new mongoose.Schema(
  {
    carrierCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      minlength: 2,
      maxlength: 3,
    },
    airlineName: {
      type: String,
      required: true,
      trim: true,
    },
    onTimePerformance: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
      default: 78,
    },
    cancellationRate: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
      default: 2.0,
    },
    customerRating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      default: 3.8,
    },
  },
  { timestamps: true }
);

export const AirlineReliability = mongoose.model('AirlineReliability', airlineReliabilitySchema);
