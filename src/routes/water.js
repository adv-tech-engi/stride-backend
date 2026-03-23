const express = require('express');
const { getDB } = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);

const today = () => new Date().toISOString().split('T')[0];

router.get('/today', (req, res) => {
  const logs = getDB().get('water_logs').filter({ user_id:req.user.id, date:today() }).value();
  const total = logs.reduce((s,l)=>s+l.amount_ml,0);
  const goal = (req.user.daily_water_goal||2.5)*1000;
  res.json({ date:today(), totalMl:total, totalL:parseFloat((total/1000).toFixed(2)),
    goalMl:goal, goalL:goal/1000, percentage:Math.round(total/goal*100),
    remaining:Math.max(0,goal-total), logs, goalReached:total>=goal });
});

router.post('/log', (req, res) => {
  const { amount_ml } = req.body;
  if (!amount_ml||amount_ml<1||amount_ml>2000) return res.status(400).json({ error:'amount_ml must be 1-2000' });
  const db = getDB();
  db.get('water_logs').push({ id:Date.now(), user_id:req.user.id, amount_ml, date:today(), logged_at:new Date().toISOString() }).write();
  const total = db.get('water_logs').filter({ user_id:req.user.id, date:today() }).value().reduce((s,l)=>s+l.amount_ml,0);
  const goal = (req.user.daily_water_goal||2.5)*1000;
  res.json({ message:total>=goal?'🎉 Goal reached!':'💧 Water logged!', totalMl:total, goalReached:total>=goal });
});

router.delete('/reset', (req, res) => {
  getDB().get('water_logs').remove({ user_id:req.user.id, date:today() }).write();
  res.json({ message:'Reset for today' });
});

router.get('/history', (req, res) => {
  const { days=7 } = req.query;
  const since = new Date(Date.now()-parseInt(days)*864e5).toISOString().split('T')[0];
  const logs = getDB().get('water_logs').filter(l=>l.user_id===req.user.id&&l.date>=since).value();
  const byDate = {};
  logs.forEach(l=>{ if(!byDate[l.date]) byDate[l.date]={date:l.date,total_ml:0};
    byDate[l.date].total_ml+=l.amount_ml; });
  res.json({ history:Object.values(byDate).sort((a,b)=>a.date.localeCompare(b.date)) });
});

router.put('/goal', (req, res) => {
  const { goal_l } = req.body;
  if (!goal_l||goal_l<1||goal_l>6) return res.status(400).json({ error:'Goal must be 1-6L' });
  getDB().get('users').find({ id:req.user.id }).assign({ daily_water_goal:goal_l }).write();
  res.json({ message:`Water goal set to ${goal_l}L!` });
});

module.exports = router;
