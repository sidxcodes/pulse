import mongoose from 'mongoose';

const { Schema } = mongoose;

const reviewSchema = new Schema(
  {
    club: { type: Schema.Types.ObjectId, ref: 'Club', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    text: { type: String, trim: true, maxlength: 400 },
    demo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

reviewSchema.index({ club: 1, user: 1 }, { unique: true });

export const Review = mongoose.model('Review', reviewSchema);
