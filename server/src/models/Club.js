import mongoose from 'mongoose';
import { SPORT_IDS } from '../utils/sports.js';

const { Schema } = mongoose;

export const CLUB_TYPES = ['turf', 'court', 'ground', 'gaming_lounge', 'academy', 'gym', 'board_cafe', 'pool'];

const clubSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: CLUB_TYPES, required: true },
    sports: [{ type: String, enum: SPORT_IDS }],
    address: { type: String, trim: true },
    area: { type: String, trim: true },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true },
    },
    rating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    pricePerHour: { type: Number, default: 0 },
    openHours: { type: String, default: '6 AM – 10 PM' },
    amenities: [String],
    about: { type: String, maxlength: 400 },
    verified: { type: Boolean, default: false },
    demo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

clubSchema.index({ location: '2dsphere' });

export const Club = mongoose.model('Club', clubSchema);
