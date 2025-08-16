@echo off
SETLOCAL ENABLEDELAYEDEXPANSION

echo === Pharmacy Management System Setup ===

:: Check Node.js
where node >NUL 2>&1
IF %ERRORLEVEL% NEQ 0 (
  echo [Error] Node.js is not installed. Please install Node.js 18+ and re-run.
  exit /b 1
)

:: Install backend deps
pushd backend 2>nul || (
  echo Creating backend directory...
  mkdir backend
  pushd backend
)

IF NOT EXIST package.json (
  echo Initializing backend package.json...
  echo {^{}}
  > package.json echo {
  >> package.json echo   "name": "pharmacy-backend",
  >> package.json echo   "version": "0.1.0",
  >> package.json echo   "private": true,
  >> package.json echo   "type": "module",
  >> package.json echo   "scripts": {
  >> package.json echo     "dev": "nodemon src/server.js",
  >> package.json echo     "start": "node src/server.js"
  >> package.json echo   }
  >> package.json echo }
)

echo Installing dependencies...
call npm install express mongoose dotenv cors helmet morgan express-rate-limit bcryptjs jsonwebtoken express-validator mongoose-paginate-v2 xss-clean
if %ERRORLEVEL% NEQ 0 (
  echo [Error] Failed to install dependencies.
  popd & exit /b 1
)

echo Installing dev dependencies...
call npm install -D nodemon
if %ERRORLEVEL% NEQ 0 (
  echo [Error] Failed to install dev dependencies.
  popd & exit /b 1
)

:: Ensure folder structure
mkdir src 2>nul
mkdir src\config 2>nul
mkdir src\routes 2>nul
mkdir src\middleware 2>nul

:: Create env.sample if missing
IF NOT EXIST env.sample (
  > env.sample echo PORT=5000
  >> env.sample echo MONGODB_URI=mongodb://127.0.0.1:27017/pharmacy
  >> env.sample echo JWT_SECRET=change_this_to_a_long_random_string
  >> env.sample echo NODE_ENV=development
  >> env.sample echo RATE_LIMIT_WINDOW_MS=900000
  >> env.sample echo RATE_LIMIT_MAX=100
  >> env.sample echo CORS_ORIGIN=*
)

:: Copy .env if not exists
IF NOT EXIST .env (
  copy env.sample .env >nul
  echo Created .env from env.sample
)

:: Create baseline files if missing
IF NOT EXIST src\server.js (
  > src\server.js echo import app from "./app.js";
  >> src\server.js echo import { connectDB } from "./config/db.js";
  >> src\server.js echo import dotenv from "dotenv";
  >> src\server.js echo dotenv.config();
  >> src\server.js echo const PORT = process.env.PORT || 5000;
  >> src\server.js echo (async () => {
  >> src\server.js echo   await connectDB();
  >> src\server.js echo   app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  >> src\server.js echo })();
)

IF NOT EXIST src\app.js (
  > src\app.js echo import express from "express";
  >> src\app.js echo import cors from "cors";
  >> src\app.js echo import helmet from "helmet";
  >> src\app.js echo import morgan from "morgan";
  >> src\app.js echo import rateLimit from "express-rate-limit";
  >> src\app.js echo import xss from "xss-clean";
  >> src\app.js echo import dotenv from "dotenv";
  >> src\app.js echo import router from "./routes/index.js";
  >> src\app.js echo import { notFound, errorHandler } from "./middleware/error.js";
  >> src\app.js echo dotenv.config();
  >> src\app.js echo const app = express();
  >> src\app.js echo app.set("trust proxy", 1);
  >> src\app.js echo app.use(helmet());
  >> src\app.js echo app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
  >> src\app.js echo app.use(express.json({ limit: "1mb" }));
  >> src\app.js echo app.use(xss());
  >> src\app.js echo if (process.env.NODE_ENV !== "test") app.use(morgan("dev"));
  >> src\app.js echo const limiter = rateLimit({
  >> src\app.js echo   windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS || 900000),
  >> src\app.js echo   max: Number(process.env.RATE_LIMIT_MAX || 100),
  >> src\app.js echo });
  >> src\app.js echo app.use(limiter);
  >> src\app.js echo app.use("/", router);
  >> src\app.js echo app.use(notFound);
  >> src\app.js echo app.use(errorHandler);
  >> src\app.js echo export default app;
)

IF NOT EXIST src\config\db.js (
  > src\config\db.js echo import mongoose from "mongoose";
  >> src\config\db.js echo export const connectDB = async () => {
  >> src\config\db.js echo   const uri = process.env.MONGODB_URI;
  >> src\config\db.js echo   if (!uri) throw new Error("MONGODB_URI is not set");
  >> src\config\db.js echo   mongoose.set("strictQuery", true);
  >> src\config\db.js echo   await mongoose.connect(uri, { dbName: undefined });
  >> src\config\db.js echo   console.log("MongoDB connected");
  >> src\config\db.js echo };
)

IF NOT EXIST src\routes\index.js (
  > src\routes\index.js echo import { Router } from "express";
  >> src\routes\index.js echo const router = Router();
  >> src\routes\index.js echo router.get("/health", (req, res) => {
  >> src\routes\index.js echo   res.json({ status: "ok", timestamp: new Date().toISOString() });
  >> src\routes\index.js echo });
  >> src\routes\index.js echo export default router;
)

IF NOT EXIST src\middleware\error.js (
  > src\middleware\error.js echo export const notFound = (req, res, next) => {
  >> src\middleware\error.js echo   res.status(404);
  >> src\middleware\error.js echo   res.json({ message: "Not Found" });
  >> src\middleware\error.js echo };
  >> src\middleware\error.js echo export const errorHandler = (err, req, res, next) => {
  >> src\middleware\error.js echo   const status = res.statusCode && res.statusCode !== 200 ? res.statusCode : 500;
  >> src\middleware\error.js echo   res.status(status).json({
  >> src\middleware\error.js echo     message: err.message || "Server Error",
  >> src\middleware\error.js echo   });
  >> src\middleware\error.js echo };
)

IF NOT EXIST test-connection.js (
  > test-connection.js echo import dotenv from "dotenv";
  >> test-connection.js echo import { connectDB } from "./src/config/db.js";
  >> test-connection.js echo import mongoose from "mongoose";
  >> test-connection.js echo dotenv.config();
  >> test-connection.js echo (async () => {
  >> test-connection.js echo   try {
  >> test-connection.js echo     await connectDB();
  >> test-connection.js echo     console.log("Database connection OK");
  >> test-connection.js echo     await mongoose.connection.close();
  >> test-connection.js echo     process.exit(0);
  >> test-connection.js echo   } catch (e) {
  >> test-connection.js echo     console.error("Database connection FAILED:", e.message);
  >> test-connection.js echo     process.exit(1);
  >> test-connection.js echo   }
  >> test-connection.js echo })();
)

popd

echo Running database connection test...
node backend\test-connection.js
IF %ERRORLEVEL% NEQ 0 (
  echo [Error] DB connection failed. Check backend/.env MONGODB_URI.
  exit /b 1
)

echo Starting development server...
call npm --prefix backend run dev

ENDLOCAL
