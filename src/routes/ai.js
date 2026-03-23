const express = require('express');
const { getDB } = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);

router.post('/chat', async (req, res) => {
  try {
    const { message } = req.body;
    if (!message?.trim()) return res.status(400).json({ error:'Message required' });
    const db = getDB();
    const uid = req.user.id;
    const user = db.get('users').find({ id:uid }).value();
    const workouts = db.get('workouts').filter({ user_id:uid }).value().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
    const since7 = new Date(Date.now()-7*864e5).toISOString().split('T')[0];
    const weekW = db.get('workouts').filter(w=>w.user_id===uid&&w.date>=since7).value();
    const todayWater = db.get('water_logs').filter({ user_id:uid, date:new Date().toISOString().split('T')[0] }).value().reduce((s,l)=>s+l.amount_ml,0);
    const history = db.get('ai_chats').filter({ user_id:uid }).value().slice(-10);

    const system = `You are STRIDE Coach, expert AI fitness and nutrition coach. Friendly, motivating, specific.
User: ${user.name}. Weight: ${user.weight_kg||'?'}kg. Sport: ${user.primary_sport}.
Last workout: ${workouts[0]?`${workouts[0].type} ${workouts[0].distance_km}km ${workouts[0].calories}kcal ${workouts[0].duration_sec?Math.round(workouts[0].duration_sec/60)+'min':''}  HR:${workouts[0].avg_hr||'?'}bpm`:'None yet'}.
Week: ${weekW.reduce((s,w)=>s+(w.distance_km||0),0).toFixed(1)}km, ${weekW.reduce((s,w)=>s+(w.calories||0),0)}kcal, ${weekW.length} workouts.
Water today: ${(todayWater/1000).toFixed(1)}L / ${user.daily_water_goal||2.5}L.
Give specific advice. Suggest Indian foods (dal, rice, roti, idli, banana, paneer etc). Use emojis. Max 200 words. Factor in actual calories burned from last workout.`;

    db.get('ai_chats').push({ id:Date.now(), user_id:uid, role:'user', content:message, created_at:new Date().toISOString() }).write();

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method:'POST',
      headers:{ 'Content-Type':'application/json', 'x-api-key':process.env.ANTHROPIC_API_KEY, 'anthropic-version':'2023-06-01' },
      body:JSON.stringify({ model:'claude-sonnet-4-20250514', max_tokens:500, system,
        messages:[...history.slice(-6), { role:'user', content:message }] })
    });

    if (!response.ok) throw new Error(`AI API error ${response.status}`);
    const data = await response.json();
    const reply = data.content[0].text;
    db.get('ai_chats').push({ id:Date.now()+1, user_id:uid, role:'assistant', content:reply, created_at:new Date().toISOString() }).write();
    res.json({ reply });
  } catch(e) { res.status(500).json({ error:e.message }); }
});

router.get('/chat-history', (req, res) => {
  const history = getDB().get('ai_chats').filter({ user_id:req.user.id }).value().slice(-50);
  res.json({ history });
});

router.delete('/chat-history', (req, res) => {
  getDB().get('ai_chats').remove({ user_id:req.user.id }).write();
  res.json({ message:'Chat cleared' });
});

module.exports = router;
