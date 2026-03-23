const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuid } = require('uuid');
const { getDB } = require('../db/database');
const { generateToken, requireAuth } = require('../middleware/auth');
const router = express.Router();

router.post('/signup', async (req, res) => {
  try {
    const { email, password, name, primarySport } = req.body;
    if (!email||!password||!name) return res.status(400).json({ error:'Email, password and name required' });
    if (password.length < 8) return res.status(400).json({ error:'Password must be 8+ characters' });
    const db = getDB();
    if (db.get('users').find({ email: email.toLowerCase() }).value())
      return res.status(409).json({ error:'Email already registered' });
    const hashed = await bcrypt.hash(password, 12);
    const user = { id:uuid(), email:email.toLowerCase(), password:hashed, name,
      primary_sport:primarySport||'Run', daily_water_goal:2.5, daily_cal_goal:2000,
      weekly_goal_km:50, created_at:new Date().toISOString() };
    db.get('users').push(user).write();
    const token = generateToken(user.id);
    const { password:_, ...safe } = user;
    res.status(201).json({ message:'Account created!', token, user:safe });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email||!password) return res.status(400).json({ error:'Email and password required' });
    const db = getDB();
    const user = db.get('users').find({ email:email.toLowerCase() }).value();
    if (!user) return res.status(401).json({ error:'Invalid email or password' });
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error:'Invalid email or password' });
    const token = generateToken(user.id);
    const { password:_, ...safe } = user;
    res.json({ message:'Login successful!', token, user:safe });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

router.get('/me', requireAuth, (req, res) => {
  const { password, ...safe } = req.user; res.json({ user:safe });
});

router.put('/profile', requireAuth, (req, res) => {
  try {
    const updates = {};
    ['name','bio','location','weight_kg','height_cm','age','gender',
     'weekly_goal_km','daily_cal_goal','daily_water_goal','primary_sport','fcm_token']
      .forEach(k => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });
    updates.updated_at = new Date().toISOString();
    getDB().get('users').find({ id:req.user.id }).assign(updates).write();
    const updated = getDB().get('users').find({ id:req.user.id }).value();
    const { password, ...safe } = updated;
    res.json({ message:'Profile updated!', user:safe });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

router.get('/stats', requireAuth, (req, res) => {
  try {
    const db = getDB(); const uid = req.user.id;
    const workouts = db.get('workouts').filter({ user_id:uid }).value();
    const weekAgo = new Date(Date.now()-7*864e5).toISOString().split('T')[0];
    const weekWorkouts = workouts.filter(w => w.date >= weekAgo);
    res.json({
      totalWorkouts: workouts.length,
      totalKm: parseFloat(workouts.reduce((s,w)=>s+(w.distance_km||0),0).toFixed(2)),
      totalCalories: workouts.reduce((s,w)=>s+(w.calories||0),0),
      weekKm: parseFloat(weekWorkouts.reduce((s,w)=>s+(w.distance_km||0),0).toFixed(2)),
      followers: db.get('follows').filter({ following_id:uid }).size().value(),
      following: db.get('follows').filter({ follower_id:uid }).size().value()
    });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

module.exports = router;
