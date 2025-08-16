@echo off
SETLOCAL ENABLEDELAYEDEXPANSION

echo === Pharmacy Management System Production Build ===

:: Check if Node.js is installed
where node >NUL 2>&1
IF %ERRORLEVEL% NEQ 0 (
  echo [Error] Node.js is not installed. Please install Node.js 18+ and re-run.
  exit /b 1
)

:: Set production environment
set NODE_ENV=production

echo Building production version...

:: Install production dependencies
echo Installing production dependencies...
cd backend
call npm ci --only=production
if %ERRORLEVEL% NEQ 0 (
  echo [Error] Failed to install backend dependencies.
  exit /b 1
)

:: Create production logs directory
if not exist logs mkdir logs

:: Copy production environment file
if exist env.production (
  copy env.production .env >nul
  echo Production environment configured
) else (
  echo [Warning] env.production not found, using development .env
)

:: Test production build
echo Testing production build...
call npm run start
if %ERRORLEVEL% NEQ 0 (
  echo [Error] Production build test failed.
  exit /b 1
)

echo.
echo === Production Build Complete ===
echo.
echo To deploy:
echo 1. Copy the entire project folder to your production server
echo 2. Set NODE_ENV=production on your server
echo 3. Run: npm start
echo 4. Access at: http://your-server:3000
echo.
echo Production files are ready in: %CD%
pause
