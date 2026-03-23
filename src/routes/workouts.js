const express = require('express');
const { v4: uuid } = require('uuid');
const { getDB } = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  try {
    const { page=1, limit=20, type } = req.query;
    const db = getDB();
    let list = db.get('workouts').filter({ user_id:req.user.id }).value();
    if (type) list = list.filter(w=>w.type===type);
    list.sort((a,b)=>b.date.localeCompare(a.date));
    const total = list.length;
    const skip = (parseInt(page)-1)*parseInt(limit);
    const workouts = list.slice(skip, skip+parseInt(limit));
    res.json({ workouts, total, page:parseInt(page) });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

router.post('/', (req, res) => {
  try {
    const { type,name,date,start_time,end_time,duration_sec,distance_km,
            calories,steps,avg_hr,max_hr,elevation_m,avg_pace,avg_speed,
            feeling,notes,is_public,splits } = req.body;
    if (!type||!name||!date) return res.status(400).json({ error:'type, name, date required' });
    const db = getDB();
    const w = { id:uuid(), user_id:req.user.id, type, name, date,
      start_time, end_time, duration_sec:duration_sec||0, distance_km:distance_km||0,
      calories:calories||0, steps:steps||0, avg_hr, max_hr, elevation_m:elevation_m||0,
      avg_pace, avg_speed, feeling, notes, is_public:is_public!==false,
      created_at:new Date().toISOString() };
    db.get('workouts').push(w).write();
    if (splits?.length) {
      splits.forEach(s => db.get('km_splits').push({
        id:db.get('km_splits').size().value()+1,
        workout_id:w.id, km_number:s.km, split_time:s.time, pace_sec_km:s.pace_sec, avg_hr:s.hr
      }).write());
    }
    res.status(201).json({ message:'Workout saved!', workout:w });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

router.get('/stats/summary', (req, res) => {
  try {
    const { period='week' } = req.query;
    const db = getDB();
    const days = period==='week'?7:period==='month'?30:365;
    const since = new Date(Date.now()-days*864e5).toISOString().split('T')[0];
    const all = db.get('workouts').filter({ user_id:req.user.id }).value()
                  .filter(w=>w.date>=since);
    const stats = {
      total_workouts:all.length,
      total_km:parseFloat(all.reduce((s,w)=>s+(w.distance_km||0),0).toFixed(2)),
      total_calories:all.reduce((s,w)=>s+(w.calories||0),0),
      total_seconds:all.reduce((s,w)=>s+(w.duration_sec||0),0),
      total_elevation:all.reduce((s,w)=>s+(w.elevation_m||0),0),
      total_steps:all.reduce((s,w)=>s+(w.steps||0),0),
    };
    // Daily breakdown
    const daily = {};
    all.forEach(w=>{ if(!daily[w.date]) daily[w.date]={date:w.date,km:0,cal:0,acts:0};
      daily[w.date].km+=w.distance_km||0; daily[w.date].cal+=w.calories||0; daily[w.date].acts++; });
    // By type
    const byType = {};
    all.forEach(w=>{ if(!byType[w.type]) byType[w.type]={type:w.type,count:0,km:0,cal:0};
      byType[w.type].count++; byType[w.type].km+=w.distance_km||0; byType[w.type].cal+=w.calories||0; });
    res.json({ stats, daily:Object.values(daily), byType:Object.values(byType), period });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

router.get('/:id', (req, res) => {
  try {
    const db = getDB();
    const workout = db.get('workouts').find({ id:req.params.id, user_id:req.user.id }).value();
    if (!workout) return res.status(404).json({ error:'Workout not found' });
    const splits = db.get('km_splits').filter({ workout_id:req.params.id }).value();
    const kudos = db.get('kudos').filter({ workout_id:req.params.id }).size().value();
    res.json({ workout, splits, kudos });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

router.delete('/:id', (req, res) => {
  try {
    const db = getDB();
    const w = db.get('workouts').find({ id:req.params.id, user_id:req.user.id }).value();
    if (!w) return res.status(404).json({ error:'Not found' });
    db.get('workouts').remove({ id:req.params.id }).write();
    res.json({ message:'Deleted!' });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

// Planned workouts
router.get('/planned/all', (req, res) => {
  try {
    const plans = getDB().get('planned_workouts').filter({ user_id:req.user.id })
      .sortBy(['date','time']).value();
    res.json({ plans });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

router.post('/planned', (req, res) => {
  try {
    const { date,type,title,time,duration_min,distance_km,intensity,notes } = req.body;
    if (!date||!type||!title) return res.status(400).json({ error:'date, type, title required' });
    const p = { id:uuid(), user_id:req.user.id, date, type, title, time,
      duration_min:duration_min||60, distance_km:distance_km||0,
      intensity:intensity||'Moderate', notes, is_done:false,
      created_at:new Date().toISOString() };
    getDB().get('planned_workouts').push(p).write();
    res.status(201).json({ message:'Planned!', plan:p });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

router.put('/planned/:id/done', (req, res) => {
  try {
    const p = getDB().get('planned_workouts').find({ id:req.params.id, user_id:req.user.id }).value();
    if (!p) return res.status(404).json({ error:'Not found' });
    getDB().get('planned_workouts').find({ id:req.params.id }).assign({ is_done:!p.is_done }).write();
    res.json({ message:'Updated!' });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

router.delete('/planned/:id', (req, res) => {
  try {
    getDB().get('planned_workouts').remove({ id:req.params.id, user_id:req.user.id }).write();
    res.json({ message:'Deleted!' });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

module.exports = router;
