const cron = require('node-cron');
const { getDB } = require('../db/database');

function scheduleCronJobs() {
  // Check workout reminders every minute
  cron.schedule('* * * * *', () => {
    try {
      const db = getDB(); if(!db) return;
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;
      const day = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][now.getDay()];
      const reminders = db.get('reminders').filter({ is_active:true, time }).value();
      reminders.forEach(r => {
        if (!(r.days||[]).includes(day)) return;
        const last = r.last_sent?.split('T')[0];
        if (last === now.toISOString().split('T')[0]) return;
        console.log(`📱 Reminder: ${r.title} for user ${r.user_id}`);
        db.get('reminders').find({ id:r.id }).assign({ last_sent:now.toISOString() }).write();
        db.get('notification_logs').push({ id:Date.now(), user_id:r.user_id, type:'reminder', title:r.title, body:r.message, sent_at:now.toISOString() }).write();
      });
    } catch(e) { console.error('Cron error:', e.message); }
  });

  // Water reminder every hour
  cron.schedule('0 * * * *', () => {
    const h = new Date().getHours();
    if (h<7||h>22) return;
    console.log('💧 Checking water reminders...');
  });

  console.log('✅ Cron jobs scheduled');
}
module.exports = { scheduleCronJobs };
