import mongoose from 'mongoose';

const passengerSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    dateOfBirth: { type: String, required: true },
    passportNumber: { type: String, trim: true, default: '' },
    seatNumber: { type: String, required: true, uppercase: true, trim: true },
    seatFee: { type: Number, default: 0 },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    bookingReference: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    flightKey: {
      type: String,
      required: true,
      index: true,
    },
    flightSnapshot: {
      id: { type: String, required: true },
      airlineCode: { type: String, required: true },
      airlineName: { type: String, required: true },
      flightNumber: { type: String, required: true },
      origin: { type: String, required: true },
      destination: { type: String, required: true },
      departureTime: { type: String, required: true },
      arrivalTime: { type: String, required: true },
      totalDurationMinutes: { type: Number, required: true },
      stops: { type: Number, required: true },
      layovers: { type: Array, default: [] },
      segments: { type: Array, default: [] },
      baggage: { type: Object, default: {} },
      fareRules: { type: Object, default: {} },
      cabinClass: { type: String, default: 'ECONOMY' },
      dataSource: { type: String, enum: ['amadeus', 'mock'], required: true },
      isMock: { type: Boolean, default: false },
    },
    passengers: {
      type: [passengerSchema],
      validate: [(v) => Array.isArray(v) && v.length > 0, 'At least one passenger is required'],
    },
    selectedSeats: {
      type: [String],
      required: true,
    },
    pricing: {
      baseFarePerPassenger: { type: Number, required: true },
      seatFeesTotal: { type: Number, default: 0 },
      taxesAndFees: { type: Number, default: 0 },
      totalAmount: { type: Number, required: true },
      currency: { type: String, default: 'USD' },
    },
    aiRecommendationMeta: {
      wasAiRecommended: { type: Boolean, default: false },
      rank: { type: Number, default: null },
      overallScore: { type: Number, default: null },
    },
    status: {
      type: String,
      enum: ['CONFIRMED', 'CANCELLED'],
      default: 'CONFIRMED',
      index: true,
    },
    cancellation: {
      cancelledAt: { type: Date, default: null },
      reason: { type: String, default: '' },
      refundAmount: { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

export const Booking = mongoose.model('Booking', bookingSchema);
