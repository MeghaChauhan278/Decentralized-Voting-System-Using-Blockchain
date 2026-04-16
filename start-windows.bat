@echo off
echo =======================================================
echo          Decentralized Voting System Startup
echo =======================================================
echo.
echo Installing main dependencies...
call npm install

echo Installing Blockchain dependencies...
cd blockchain
call npm install
cd ..

echo Installing Server dependencies...
cd server
call npm install
cd ..

echo Installing Client dependencies...
cd client
call npm install
cd ..

echo.
echo =======================================================
echo Starting all services in separate Command Prompts...
echo =======================================================
echo.

echo 1. Starting Local Hardhat Blockchain...
start "Hardhat Blockchain Node" cmd /k "npm run blockchain"

echo Waiting 5 seconds for Blockchain to initialize...
timeout /t 5 /nobreak >nul

echo 2. Deploying Smart Contracts...
start "Contract Deployment" cmd /c "npm run deploy:local & echo. & echo Deployment completed! & timeout /t 3"

echo Waiting 3 seconds for Deployment to finish...
timeout /t 3 /nobreak >nul

echo 3. Starting App Frontend and Backend Server...
start "Voting System Frontend & Backend" cmd /k "npm run dev"

echo.
echo =======================================================
echo Done! 
echo Frontend: http://localhost:5173
echo Backend:  http://localhost:3001
echo =======================================================
echo You can close this window.
pause
