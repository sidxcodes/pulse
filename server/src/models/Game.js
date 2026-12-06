import mongoose from 'mongoose';
import { SPORT_IDS, REACTIONS } from '../utils/sports.js';

const { Schema } = mongoose;

const playerSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    team: { type: String, enum: ['A', 'B', null], default: null },
    joinedAt: { type: Date, default: Date.now },
    checkedIn: { type: Boolean, default: false },
    checkedInAt: Date,
  },
  { _id: false }
);

const gameSchema = new Schema(
  {
    host: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, maxlength: 60 },
    sport: { type: String, enum: SPORT_IDS, required: true, index: true },
    // open = pick-up game, match = team A vs team B, session = bookable club session
    kind: { type: String, enum: ['open', 'match', 'session'], default: 'open' },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true, index: true },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true },
    },
    placeName: { type: String, trim: true, maxlength: 80 },
    club: { type: Schema.Types.ObjectId, ref: 'Club' },
    maxPlayers: { type: Number, min: 2, max: 50, default: 10 },
    players: [playerSchema],
    ageMin: { type: Number, min: 16, max: 99, default: 16 },
    ageMax: { type: Number, min: 16, max: 99, default: 60 },
    skill: { type: String, enum: ['any', 'beginner', 'intermediate', 'advanced'], default: 'any' },
    tags: [String],
    costPerHead: { type: Number, min: 0, default: 0 },
    notes: { type: String, trim: true, maxlength: 280 },
    teams: { A: { type: String, trim: true }, B: { type: String, trim: true } },
    reactions: [
      {
        _id: false,
        user: { type: Schema.Types.ObjectId, ref: 'User' },
        emoji: { type: String, enum: REACTIONS },
      },
    ],
    featured: { type: Boolean, default: false },
    cancelled: { type: Boolean, default: false },
    demo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

gameSchema.index({ location: '2dsphere' });

export const Game = mongoose.model('Game', gameSchema);
