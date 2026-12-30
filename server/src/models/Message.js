import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

const messageSchema = new mongoose.Schema(
  {
    conversationId: { type: ObjectId, ref: 'Conversation', required: true },
    senderId: { type: ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['text', 'image', 'file'], default: 'text' },
    content: { type: String, default: '', maxlength: 5000 }, // chữ hoặc Markdown
    fileUrl: String,
    fileName: String,
    mimeType: String,
    size: { type: Number, min: 0 },
    seenBy: [{ type: ObjectId, ref: 'User' }],
    clientId: String, // mã do client tạo, chống gửi trùng khi mạng chập chờn
  },
  { timestamps: true },
);

messageSchema.pre('validate', function () {
  if (this.type === 'text' && !this.content.trim()) {
    this.invalidate('content', 'Tin nhắn rỗng');
  }
  if (this.type !== 'text' && !this.fileUrl) {
    this.invalidate('fileUrl', 'Thiếu đường dẫn file');
  }
});

messageSchema.index({ conversationId: 1, createdAt: -1, _id: -1 });
messageSchema.index(
  { senderId: 1, clientId: 1 },
  { unique: true, partialFilterExpression: { clientId: { $exists: true } } },
);

export const Message = mongoose.model('Message', messageSchema);
