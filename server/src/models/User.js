import mongoose from 'mongoose';
import { SPORT_IDS, KUDOS_TYPES } from '../utils/sports.js';

const { Schema } = mongoose;

const kudosShape = Object.fromEntries(KUDOS_TYPES.map((k) => [k, { type: Number, default: 0 }]));

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 40 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    age: { type: Number, min: 16, max: 99 },
    city: { type: String, trim: true, maxlength: 60 },
    bio: { type: String, trim: true, maxlength: 160 },
    sports: [{ type: String, enum: SPORT_IDS }],
    skill: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'intermediate' },
    goals: [{ type: String }],
    weeklyGoal: { type: Number, default: 3, min: 1, max: 14 },
    avatarHue: { type: Number, default: () => Math.floor(Math.random() * 360) },
    onboarded: { type: Boolean, default: false },
    plan: { type: String, enum: ['free', 'pro'], default: 'free' },
    planSince: Date,
    stats: {
      checkIns: { type: Number, default: 0 },
      hosted: { type: Number, default: 0 },
    },
    kudos: kudosShape,
    demo: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

userSchema.methods.toSelf = function toSelf() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    age: this.age ?? null,
    city: this.city || '',
    bio: this.bio || '',
    sports: this.sports || [],
    skill: this.skill,
    goals: this.goals || [],
    weeklyGoal: this.weeklyGoal,
    avatarHue: this.avatarHue,
    onboarded: this.onboarded,
    plan: this.plan,
    planSince: this.planSince || null,
    stats: { checkIns: this.stats?.checkIns || 0, hosted: this.stats?.hosted || 0 },
    kudos: Object.fromEntries(KUDOS_TYPES.map((k) => [k, this.kudos?.[k] || 0])),
    createdAt: this.createdAt,
  };
};

userSchema.methods.toPublic = function toPublic() {
  const self = this.toSelf();
  delete self.email;
  delete self.planSince;
  delete self.goals;
  delete self.weeklyGoal;
  delete self.onboarded;
  return self;
};

export const User = mongoose.model('User', userSchema);

/** Small shape used inside other documents (players, hosts, chat authors). */
export const userBrief = (u) =>
  u && u._id
    ? { id: u._id.toString(), name: u.name, avatarHue: u.avatarHue ?? 90, plan: u.plan || 'free' }
    : null;
