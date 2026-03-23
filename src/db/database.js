// STRIDE BACKEND - database.js - uses lowdb (no Python needed)
const low = require('lowdb');
const FileSync = require('lowdb/adapters/FileSync');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../../stride-db.json');
let db;

function getDB() { return db; }

async function initDB() {
  const adapter = new FileSync(DB_PATH);
  db = low(adapter);
  db.defaults({ users:[], workouts:[], gps_points:[], km_splits:[],
    planned_workouts:[], reminders:[], water_logs:[], follows:[],
    kudos:[], comments:[], personal_bests:[], ai_chats:[], notification_logs:[] }).write();
  console.log('✅ Database ready at', DB_PATH);
  return db;
}

module.exports = { initDB, getDB };
