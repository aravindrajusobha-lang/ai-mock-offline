import mongoose from 'mongoose';
import {
  IndustryDomain,
  InterviewBook,
  InterviewQuestion,
  InterviewReport,
  InterviewSession,
  JobRole,
} from '../models/careerLibrary.js';

export async function connectMongo(uri) {
  if (!uri) return false;
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    autoIndex: process.env.NODE_ENV !== 'production',
  });
  await Promise.all([
    IndustryDomain,
    JobRole,
    InterviewBook,
    InterviewQuestion,
    InterviewSession,
    InterviewReport,
  ].map(model => model.createIndexes()));
  return true;
}

export function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}
