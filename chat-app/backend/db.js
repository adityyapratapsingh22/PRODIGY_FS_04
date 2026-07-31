import mongoose from "mongoose";
import { MONGODB_URI } from "./config.js";
import Room from "./models/Room.js";

export async function connectDB() {
  mongoose.connection.on("connected", () => {
    console.log(`MongoDB connected -> ${mongoose.connection.name}`);
  });
  mongoose.connection.on("error", (err) => {
    console.error("MongoDB connection error:", err.message);
  });

  await mongoose.connect(MONGODB_URI);

  // Seed a default public room so new users always have somewhere to talk
  const existing = await Room.findOne({ name: "general" });
  if (!existing) {
    await Room.create({ name: "general", createdBy: null, members: [] });
    console.log('Seeded default "general" room');
  }
}

export default mongoose;
