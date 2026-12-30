import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 50 },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true, select: false }, // không tự trả ra API
    avatarUrl: { type: String, default: '' },
    lastSeenAt: { type: Date, default: null },
  },
  { timestamps: true },
);

userSchema.index({ name: 1 });

export const User = mongoose.model('User', userSchema);
