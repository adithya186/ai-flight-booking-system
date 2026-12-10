import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const preferencesSchema = new mongoose.Schema(
  {
    cabinClass: {
      type: String,
      enum: ['ECONOMY', 'PREMIUM_ECONOMY', 'BUSINESS', 'FIRST'],
      default: 'ECONOMY',
    },
    preferDirect: {
      type: Boolean,
      default: false,
    },
    maxStops: {
      type: Number,
      min: 0,
      max: 3,
      default: 2,
    },
    preferredTimeOfDay: {
      type: String,
      enum: ['ANY', 'MORNING', 'AFTERNOON', 'EVENING', 'RED_EYE'],
      default: 'ANY',
    },
    priceSensitivity: {
      type: Number,
      min: 1,
      max: 5,
      default: 3,
    },
    comfortPriority: {
      type: Number,
      min: 1,
      max: 5,
      default: 3,
    },
    baggagePriority: {
      type: Number,
      min: 1,
      max: 5,
      default: 3,
    },
    flexibilityPriority: {
      type: Number,
      min: 1,
      max: 5,
      default: 3,
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    preferences: {
      type: preferencesSchema,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  }
);

userSchema.methods.comparePassword = async function comparePassword(plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    role: this.role,
    preferences: this.preferences,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const User = mongoose.model('User', userSchema);
