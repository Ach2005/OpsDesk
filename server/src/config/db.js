import mongoose from 'mongoose';

export default function connectDB(uri) {
  return mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
}
