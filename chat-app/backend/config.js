import dotenv from "dotenv";
dotenv.config();

export const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me-in-production";
export const PORT = process.env.PORT || 4000;
export const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
export const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/signal-room";
