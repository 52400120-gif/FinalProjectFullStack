import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const lastMessageSchema = new mongoose.Schema(
  {
    senderId: { type: ObjectId, ref: 'User' },
    type: { type: String },
    content: String,
    createdAt: Date,
  },
  { _id: false },
);

const conversationSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['direct', 'group'], required: true },
    name: { type: String, trim: true, maxlength: 100 },
    avatarUrl: { type: String, default: '' },
    members: [{ type: ObjectId, ref: 'User', required: true }],
    adminId: { type: ObjectId, ref: 'User' },
    directKey: { type: String }, // chỉ có ở chat 1-1
    lastMessage: { type: lastMessageSchema, default: null },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

conversationSchema.pre('validate', function () {
  const ids = this.members.map(String);
  if (new Set(ids).size !== ids.length) {
    this.invalidate('members', 'Thành viên bị trùng');
  }

  if (this.type === 'direct') {
    if (ids.length !== 2) this.invalidate('members', 'Chat 1-1 cần đúng 2 người');
    this.directKey = [...ids].sort().join('_');
  }

  if (this.type === 'group') {
    if (!this.name) this.invalidate('name', 'Nhóm cần có tên');
    if (!this.adminId || !ids.includes(String(this.adminId))) {
      this.invalidate('adminId', 'Trưởng nhóm phải là thành viên');
    }
  }
});

conversationSchema.index({ members: 1, lastMessageAt: -1 });
conversationSchema.index(
  { directKey: 1 },
  { unique: true, partialFilterExpression: { directKey: { $exists: true } } },
);

export const Conversation = mongoose.model('Conversation', conversationSchema);
