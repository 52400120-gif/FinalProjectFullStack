import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT) || 5000, // không có PORT thì dùng 5000
};