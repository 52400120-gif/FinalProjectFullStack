import express from 'express';
import cors from 'cors';

export const app = express();

app.use(cors());         // cho phép frontend gọi sang
app.use(express.json()); // đọc được dữ liệu JSON gửi lên

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});