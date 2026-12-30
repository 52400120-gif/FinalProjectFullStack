import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const friendshipSchema = new mongoose.Schema(
  {
    requesterId: { type: ObjectId, ref: 'User', required: true },
    recipientId: { type: ObjectId, ref: 'User', required: true },
    pairKey: { type: String, unique: true }, // chặn A→B và B→A thành 2 bản ghi
    status: { type: String, enum: ['pending', 'accepted'], default: 'pending' },
  },
  { timestamps: true },
);

friendshipSchema.pre('validate', function () {
  if (!this.requesterId || !this.recipientId) return;
  if (this.requesterId.equals(this.recipientId)) {
    this.invalidate('recipientId', 'Không thể tự kết bạn');
  }
  this.pairKey = [String(this.requesterId), String(this.recipientId)].sort().join('_');
});

friendshipSchema.index({ recipientId: 1, status: 1 });
friendshipSchema.index({ requesterId: 1, status: 1 });

export const Friendship = mongoose.model('Friendship', friendshipSchema);
