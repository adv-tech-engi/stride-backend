const express = require('express');
const { v4: uuid } = require('uuid');
const { getDB } = require('../db/database');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);

router.post('/token', (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ error:'Token required' });
  getDB().get('users').find({ id:req.user.id }).assign({ fcm_token:token }).write();
  res.json({ message:'Push token registered!' });
});

router.get('/reminders', (req, res) => {
  res.json({ reminders: getDB().get('reminders').filter({ user_id:req.user.id }).value() });
});

router.post('/reminders', (req, res) => {
  const { title,type,time,days,message } = req.body;
  if (!title||!type||!time||!days?.length) return res.status(400).json({ error:'title, type, time, days required' });
  const r = { id:uuid(), user_id:req.user.id, title, type, time, days, message:message||'Time to workout! 💪', is_active:true, created_at:new Date().toISOString() };
  getDB().get('reminders').push(r).write();
  res.status(201).json({ message:'Reminder set!', reminder:r });
});

router.put('/reminders/:id/toggle', (req, res) => {
  const r = getDB().get('reminders').find({ id:req.params.id, user_id:req.user.id }).value();
  if (!r) return res.status(404).json({ error:'Not found' });
  getDB().get('reminders').find({ id:req.params.id }).assign({ is_active:!r.is_active }).write();
  res.json({ message: r.is_active?'Reminder off':'Reminder on!' });
});

router.delete('/reminders/:id', (req, res) => {
  getDB().get('reminders').remove({ id:req.params.id, user_id:req.user.id }).write();
  res.json({ message:'Deleted' });
});

router.get('/history', (req, res) => {
  res.json({ notifications: getDB().get('notification_logs').filter({ user_id:req.user.id }).value().slice(-50) });
});

module.exports = router;
