import mongoose from 'mongoose';

const seatReservationSchema = new mongoose.Schema(
  {
    flightKey: {
      type: String,
      required: true,
      index: true,
    },
    seatNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

// Atomic uniqueness guarantee: a seat on a flightKey can only be held once
seatReservationSchema.index({ flightKey: 1, seatNumber: 1 }, { unique: true });

export const SeatReservation = mongoose.model('SeatReservation', seatReservationSchema);
