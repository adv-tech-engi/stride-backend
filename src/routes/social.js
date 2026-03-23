const express = require('express');
const { getDB } = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);

router.get('/search', (req, res) => {
  const { q } = req.query;
  if (!q||q.length<2) return res.status(400).json({ error:'Query too short' });
  const users = getDB().get('users').filter(u=>u.id!==req.user.id&&(u.name.toLowerCase().includes(q.toLowerCase())||u.email.includes(q.toLowerCase()))).value();
  res.json({ users: users.map(({password,...u})=>u) });
});

router.post('/follow/:userId', (req, res) => {
  const db = getDB();
  if (req.params.userId===req.user.id) return res.status(400).json({ error:'Cannot follow yourself' });
  const target = db.get('users').find({ id:req.params.userId }).value();
  if (!target) return res.status(404).json({ error:'User not found' });
  const existing = db.get('follows').find({ follower_id:req.user.id, following_id:req.params.userId }).value();
  if (existing) {
    db.get('follows').remove({ follower_id:req.user.id, following_id:req.params.userId }).write();
    res.json({ message:`Unfollowed ${target.name}`, following:false });
  } else {
    db.get('follows').push({ follower_id:req.user.id, following_id:req.params.userId, created_at:new Date().toISOString() }).write();
    res.json({ message:`Following ${target.name}!`, following:true });
  }
});

router.get('/feed', (req, res) => {
  const db = getDB();
  const followingIds = db.get('follows').filter({ follower_id:req.user.id }).value().map(f=>f.following_id);
  followingIds.push(req.user.id);
  const feed = db.get('workouts').filter(w=>followingIds.includes(w.user_id)&&w.is_public).value()
    .sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,20)
    .map(w=>{
      const user = db.get('users').find({ id:w.user_id }).value();
      return { ...w, user_name:user?.name, kudos_count:db.get('kudos').filter({ workout_id:w.id }).size().value() };
    });
  res.json({ feed });
});

router.post('/kudos/:workoutId', (req, res) => {
  const db = getDB();
  const existing = db.get('kudos').find({ workout_id:req.params.workoutId, user_id:req.user.id }).value();
  if (existing) {
    db.get('kudos').remove({ workout_id:req.params.workoutId, user_id:req.user.id }).write();
  } else {
    db.get('kudos').push({ workout_id:req.params.workoutId, user_id:req.user.id, created_at:new Date().toISOString() }).write();
  }
  const count = db.get('kudos').filter({ workout_id:req.params.workoutId }).size().value();
  res.json({ kudos:count, gave:!existing });
});

router.get('/leaderboard', (req, res) => {
  const db = getDB();
  const since = new Date(Date.now()-7*864e5).toISOString().split('T')[0];
  const followingIds = db.get('follows').filter({ follower_id:req.user.id }).value().map(f=>f.following_id);
  followingIds.push(req.user.id);
  const board = followingIds.map(uid=>{
    const user = db.get('users').find({ id:uid }).value();
    if (!user) return null;
    const workouts = db.get('workouts').filter(w=>w.user_id===uid&&w.date>=since).value();
    return { id:uid, name:user.name, primary_sport:user.primary_sport,
      total_km:parseFloat(workouts.reduce((s,w)=>s+(w.distance_km||0),0).toFixed(2)),
      workout_count:workouts.length, is_me:uid===req.user.id };
  }).filter(Boolean).sort((a,b)=>b.total_km-a.total_km);
  res.json({ leaderboard:board });
});

module.exports = router;
