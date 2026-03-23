const express = require('express');
const { v4: uuid } = require('uuid');
const { getDB } = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);

router.post('/start', (req, res) => {
  try {
    const { type='Run', name } = req.body;
    const db = getDB();
    const workoutId = uuid();
    const now = new Date().toISOString();
    const w = { id:workoutId, user_id:req.user.id, type, name:name||`${type} Session`,
      date:now.split('T')[0], start_time:now, duration_sec:0, distance_km:0, calories:0,
      is_public:true, created_at:now };
    db.get('workouts').push(w).write();
    res.json({ workout_id:workoutId, started_at:now });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

router.post('/batch', (req, res) => {
  try {
    const { workout_id, points } = req.body;
    if (!workout_id||!points?.length) return res.status(400).json({ error:'workout_id and points required' });
    const db = getDB();
    const w = db.get('workouts').find({ id:workout_id, user_id:req.user.id }).value();
    if (!w) return res.status(403).json({ error:'Workout not found' });
    let seq = db.get('gps_points').filter({ workout_id }).size().value();
    points.forEach(p => { db.get('gps_points').push({
      id: seq++, workout_id, latitude:p.lat, longitude:p.lng,
      altitude_m:p.alt||0, speed_kmh:p.speed||0, hr:p.hr||0,
      timestamp:p.ts, sequence:seq
    }).write(); });
    const allPts = db.get('gps_points').filter({ workout_id }).value();
    const stats = calcStats(allPts);
    db.get('workouts').find({ id:workout_id }).assign({ distance_km:stats.distanceKm, elevation_m:stats.elevGain }).write();
    res.json({ message:`${points.length} points saved`, liveStats:stats });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

router.get('/:workoutId', (req, res) => {
  try {
    const db = getDB();
    const w = db.get('workouts').find({ id:req.params.workoutId }).value();
    if (!w) return res.status(404).json({ error:'Not found' });
    const points = db.get('gps_points').filter({ workout_id:req.params.workoutId }).sortBy('sequence').value();
    res.json({ workout:w, points, stats:calcStats(points) });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

router.post('/finish/:workoutId', (req, res) => {
  try {
    const db = getDB();
    const { calories,steps,avg_hr,max_hr,feeling,notes } = req.body;
    const now = new Date().toISOString();
    const w = db.get('workouts').find({ id:req.params.workoutId, user_id:req.user.id }).value();
    if (!w) return res.status(404).json({ error:'Not found' });
    const durationSec = Math.round((new Date(now)-new Date(w.start_time))/1000);
    const pts = db.get('gps_points').filter({ workout_id:req.params.workoutId }).value();
    const stats = calcStats(pts);
    const pace = stats.distanceKm>0 ? (() => {
      const s = Math.round(durationSec/stats.distanceKm);
      return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
    })() : '--:--';
    db.get('workouts').find({ id:req.params.workoutId }).assign({
      end_time:now, duration_sec:durationSec, distance_km:stats.distanceKm,
      calories:calories||0, steps:steps||0, avg_hr, max_hr,
      elevation_m:stats.elevGain, avg_pace:pace, feeling, notes
    }).write();
    res.json({ message:'Workout saved!', workout:db.get('workouts').find({ id:req.params.workoutId }).value() });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

function haversine(lat1,lon1,lat2,lon2){
  const R=6371000, toRad=d=>d*Math.PI/180;
  const dLat=toRad(lat2-lat1), dLon=toRad(lon2-lon1);
  const a=Math.sin(dLat/2)**2+Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)**2;
  return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}

function calcStats(pts){
  if(pts.length<2) return { distanceKm:0, elevGain:0, avgSpeed:0 };
  let dist=0, elev=0;
  for(let i=1;i<pts.length;i++){
    dist+=haversine(pts[i-1].latitude,pts[i-1].longitude,pts[i].latitude,pts[i].longitude);
    const d=(pts[i].altitude_m||0)-(pts[i-1].altitude_m||0);
    if(d>0) elev+=d;
  }
  const hrs=(new Date(pts[pts.length-1].timestamp)-new Date(pts[0].timestamp))/3600000;
  const km=dist/1000;
  return { distanceKm:parseFloat(km.toFixed(3)), elevGain:parseFloat(elev.toFixed(1)), avgSpeed:hrs>0?parseFloat((km/hrs).toFixed(2)):0 };
}

module.exports = router;
