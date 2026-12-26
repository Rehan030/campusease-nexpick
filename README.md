# CampusEase (NexPick) — React.js + Node.js + Express + MySQL

Simple React.js frontend (HTTP polling — no Socket.IO / WebSockets) connected to the same Node.js + Express + MySQL backend logic.

## 1. MySQL Setup (First Time Only)
Run `schema.sql` in MySQL Command Line Client or MySQL Workbench, then update `password` in `server.js` (line 41) to your MySQL root password.

## 2. Run Backend Server (Terminal 1)
```cmd
npm install
node server.js
```
Backend API runs at `http://localhost:3000`.

## 3. Run React Frontend (Terminal 2)
```cmd
cd client
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.
