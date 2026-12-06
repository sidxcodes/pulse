import mongoose from 'mongoose';
import { KUDOS_TYPES } from '../utils/sports.js';

const { Schema } = mongoose;

const kudosSchema = new Schema(
  {
    from: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    to: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    game: { type: Schema.Types.ObjectId, ref: 'Game', required: true },
    type: { type: String, enum: KUDOS_TYPES, required: true },
  },
  { timestamps: true }
);

// One kudos per teammate per game.
kudosSchema.index({ from: 1, to: 1, game: 1 }, { unique: true });

export const Kudos = mongoose.model('Kudos', kudosSchema);
