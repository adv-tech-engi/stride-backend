# 🏃 STRIDE Backend API

Complete Node.js + Express backend for the STRIDE Fitness Tracker app.

## 📁 Project Structure

```
stride-backend/
├── src/
│   ├── index.js              ← Main server
│   ├── db/
│   │   └── database.js       ← SQLite setup & all tables
│   ├── middleware/
│   │   └── auth.js           ← JWT authentication
│   ├── routes/
│   │   ├── auth.js           ← Signup, login, profile
│   │   ├── workouts.js       ← Save/get workouts, splits, PBs
│   │   ├── gps.js            ← Real GPS tracking & routes
│   │   ├── notifications.js  ← Push notifications & reminders
│   │   ├── social.js         ← Friends, feed, leaderboard, kudos
│   │   ├── ai.js             ← AI Coach (Claude API)
│   │   └── water.js          ← Water intake tracking
│   └── services/
│       └── cronService.js    ← Scheduled reminders & summaries
├── .env.example              ← Copy to .env and fill in values
├── package.json
└── README.md
```

## 🚀 Setup (Step by Step)

### 1. Install Node.js
Download from: https://nodejs.org (LTS version)

### 2. Clone / download this folder

### 3. Install dependencies
```bash
cd stride-backend
npm install
```

### 4. Set up environment variables
```bash
cp .env.example .env
# Edit .env and fill in your values
```

### 5. Start the server
```bash
npm run dev     # Development (auto-restarts)
npm start       # Production
```

The API will run at: **http://localhost:4000**

---

## 📡 API Endpoints

### 🔐 Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/signup` | Create new account |
| POST | `/api/auth/login` | Login, get JWT token |
| GET | `/api/auth/me` | Get current user profile |
| PUT | `/api/auth/profile` | Update profile |
| PUT | `/api/auth/password` | Change password |
| GET | `/api/auth/stats` | Get user stats |

### 🏃 Workouts
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/workouts` | Get all workouts (paginated) |
| POST | `/api/workouts` | Save a workout |
| GET | `/api/workouts/:id` | Get single workout + splits |
| PUT | `/api/workouts/:id` | Update workout |
| DELETE | `/api/workouts/:id` | Delete workout |
| GET | `/api/workouts/stats/summary` | Week/month/year stats |
| GET | `/api/workouts/stats/pbs` | Personal bests |
| GET | `/api/workouts/planned/all` | Get planned workouts |
| POST | `/api/workouts/planned` | Add planned workout |
| PUT | `/api/workouts/planned/:id/done` | Toggle done |
| DELETE | `/api/workouts/planned/:id` | Delete plan |

### 📍 GPS Tracking
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/gps/start` | Start GPS session |
| POST | `/api/gps/batch` | Save GPS points batch |
| GET | `/api/gps/:workoutId` | Get full route |
| POST | `/api/gps/finish/:workoutId` | Finish & finalize |

### 🔔 Notifications
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/notifications/token` | Register FCM token |
| GET | `/api/notifications/reminders` | Get reminders |
| POST | `/api/notifications/reminders` | Add reminder |
| PUT | `/api/notifications/reminders/:id/toggle` | Toggle on/off |
| DELETE | `/api/notifications/reminders/:id` | Delete reminder |
| POST | `/api/notifications/send` | Send instant notification |

### 👥 Social
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/social/search?q=name` | Search users |
| POST | `/api/social/follow/:userId` | Follow/unfollow |
| GET | `/api/social/following` | Who you follow |
| GET | `/api/social/followers` | Your followers |
| GET | `/api/social/feed` | Activity feed |
| POST | `/api/social/kudos/:workoutId` | Give/remove kudos |
| POST | `/api/social/comments/:workoutId` | Add comment |
| GET | `/api/social/leaderboard` | Weekly leaderboard |
| GET | `/api/social/profile/:userId` | View user profile |

### 🤖 AI Coach
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/ai/chat` | Chat with AI coach |
| GET | `/api/ai/chat-history` | Get chat history |
| DELETE | `/api/ai/chat-history` | Clear chat |
| POST | `/api/ai/meal-plan` | Generate weekly meal plan |
| POST | `/api/ai/workout-analysis` | Analyze 14-day training |

### 💧 Water
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/water/today` | Today's intake |
| POST | `/api/water/log` | Log water intake |
| DELETE | `/api/water/reset` | Reset today |
| GET | `/api/water/history` | Last N days |
| PUT | `/api/water/goal` | Set daily goal |

---

## 🔑 Authentication

All routes (except `/api/auth/signup` and `/api/auth/login`) require a JWT token:

```javascript
// Add to every request header:
Authorization: Bearer YOUR_JWT_TOKEN
```

Example login + use token:
```javascript
// 1. Login
const res = await fetch('http://localhost:4000/api/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'you@example.com', password: 'password123' })
});
const { token } = await res.json();

// 2. Use token
const workouts = await fetch('http://localhost:4000/api/workouts', {
  headers: { Authorization: `Bearer ${token}` }
});
```

---

## 🛠️ Connect Frontend to Backend

In your `stride-app.html`, replace `localStorage` calls with API calls:

```javascript
const API = 'http://localhost:4000/api';  // or your deployed URL
let TOKEN = localStorage.getItem('stride_token');

// Save workout
async function saveWorkoutToServer(workout) {
  const res = await fetch(`${API}/workouts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify(workout)
  });
  return res.json();
}

// Log GPS point
async function logGPSPoint(workoutId, lat, lng, alt, hr) {
  await fetch(`${API}/gps/batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify({ workout_id: workoutId, points: [{ lat, lng, alt, hr, ts: new Date().toISOString() }] })
  });
}
```

---

## ☁️ Deploy to Railway (Free)

1. Go to **railway.app** → New Project → Deploy from GitHub
2. Add environment variables from `.env.example`
3. Your API URL: `https://your-app.railway.app`
4. Update `FRONTEND_URL` in `.env` to your GitHub Pages URL

---

## 🔮 What's Next

- [ ] Connect real Firebase for push notifications
- [ ] Add Mapbox for real map tiles
- [ ] Add Strava OAuth import
- [ ] WebSockets for real-time friend activity
- [ ] Add image uploads (avatar, workout photos)
- [ ] Stripe for premium subscription
