import dotenv from "dotenv";
import { connectDB } from "./src/config/db.js";
import mongoose from "mongoose";

dotenv.config();

(async () => {
  try {
    await connectDB();
    console.log("Database connection OK");
    await mongoose.connection.close();
    process.exit(0);
  } catch (e) {
    console.error("Database connection FAILED:", e.message);
    process.exit(1);
  }
})();
