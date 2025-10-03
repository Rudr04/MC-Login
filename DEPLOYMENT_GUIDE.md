# Live Status Check Feature - Deployment Guide

## Overview
This feature checks if a YouTube video is currently live before redirecting users, preventing access to streams that haven't started yet or have already ended.

## Changes Made

### Backend Changes

1. **Updated `backend/.env.example`** - Added YouTube API key configuration
2. **Updated `backend/src/routes/stream.js`** - Added new endpoint `/api/stream/check-live-status/:videoId`

### Frontend Changes

1. **Updated `frontend/src/js/api/endpoints.js`** - Added `CHECK_LIVE_STATUS` endpoint
2. **Updated `frontend/src/js/api/apiClient.js`** - Added `checkLiveStatus()` method
3. **Updated `frontend/src/js/login.js`** - Added live status check before redirect

---

## Deployment Steps for Live Server

### Step 1: Get YouTube Data API v3 Key

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable **YouTube Data API v3**:
   - Navigate to "APIs & Services" > "Library"
   - Search for "YouTube Data API v3"
   - Click "Enable"
4. Create API credentials:
   - Go to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "API Key"
   - Copy the generated API key
   - (Optional) Restrict the key to YouTube Data API v3 for security

### Step 2: Update Backend Environment Variables

1. SSH into your live server
2. Navigate to your backend directory
3. Edit the `.env` file:
   ```bash
   nano .env
   # or
   vim .env
   ```
4. Add the YouTube API key:
   ```env
   YOUTUBE_API_KEY=YOUR_ACTUAL_API_KEY_HERE
   ```
5. Save and exit

### Step 3: Install Dependencies (if needed)

The backend now uses `axios` for HTTP requests. Install it if not already installed:

```bash
cd backend
npm install axios
```

### Step 4: Update Frontend API Base URL

1. Edit `frontend/src/js/api/apiClient.js`
2. Update line 4 to point to your production backend:
   ```javascript
   this.baseURL = 'https://your-backend-domain.com';
   ```

### Step 5: Deploy Code Changes

#### Option A: Git Pull (Recommended)
```bash
# On your live server
cd /path/to/your/app
git pull origin main
```

#### Option B: Manual Upload
- Upload modified files to your server:
  - `backend/src/routes/stream.js`
  - `frontend/src/js/api/apiClient.js`
  - `frontend/src/js/api/endpoints.js`
  - `frontend/src/js/login.js`

### Step 6: Restart Backend Server

Restart your Node.js backend to load the new code:

```bash
# If using PM2
pm2 restart backend

# If using systemd
sudo systemctl restart your-app-name

# If using forever
forever restart backend/src/index.js

# If running manually
# Stop the current process (Ctrl+C) and restart:
cd backend
node src/index.js
```

### Step 7: Clear Frontend Cache

1. Clear browser cache or do a hard refresh (Ctrl+Shift+R / Cmd+Shift+R)
2. If using a CDN or caching service, purge the cache for:
   - `login.js`
   - `apiClient.js`
   - `endpoints.js`

### Step 8: Test the Feature

1. **Test Case 1: Live Stream**
   - Set a currently live video ID in Firebase RTDB
   - Try to login → Should redirect to YouTube

2. **Test Case 2: Upcoming Stream**
   - Set a scheduled (but not started) video ID
   - Try to login → Should show: "MasterClass is not live yet. The stream is scheduled but hasn't started."

3. **Test Case 3: Ended/Non-Live Video**
   - Set a regular video ID or ended stream
   - Try to login → Should show: "MasterClass is not live yet. The stream has ended or is not a live broadcast."

---

## Environment Variables Checklist

Make sure your live server has these environment variables set:

```env
# Server Configuration
PORT=3001
NODE_ENV=production

# Firebase Configuration
FIREBASE_PROJECT_ID=your-actual-project-id
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_CLIENT_EMAIL=your-service-account@project.iam.gserviceaccount.com
FIREBASE_DATABASE_URL=https://your-project.firebaseio.com

# YouTube Configuration
YOUTUBE_VIDEO_ID=GyUQDxkH_08
YOUTUBE_API_KEY=your-actual-youtube-api-key  # ← NEW!

# JWT Configuration
JWT_SECRET=your-actual-jwt-secret
JWT_EXPIRY=24h

# CORS Configuration
FRONTEND_URL=https://your-frontend-domain.com

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100
```

---

## Monitoring & Troubleshooting

### Check Backend Logs

Monitor logs for any errors:

```bash
# If using PM2
pm2 logs backend

# If using systemd
journalctl -u your-app-name -f

# If using manual logs
tail -f /path/to/logs/app.log
```

### Common Issues

1. **Error: "YouTube API not configured"**
   - Solution: Make sure `YOUTUBE_API_KEY` is set in `.env`
   - Verify: `echo $YOUTUBE_API_KEY` (should show your key)

2. **Error: "Failed to check video live status"**
   - Check if YouTube API key is valid
   - Verify API quota hasn't been exceeded (Google Cloud Console)
   - Check network connectivity from server to YouTube API

3. **Error: "Video not found"**
   - Verify the video ID exists on YouTube
   - Check if video is public or unlisted (private videos won't work)

4. **Frontend shows old behavior**
   - Clear browser cache completely
   - Check browser console for JavaScript errors
   - Verify `apiClient.js` has been updated on the server

---

## API Quota Considerations

YouTube Data API v3 has daily quotas:
- **Default quota**: 10,000 units/day
- **Each API call**: ~1 unit
- **Estimated capacity**: ~10,000 live status checks/day

For high-traffic applications:
- Consider implementing caching (cache result for 30-60 seconds)
- Request quota increase from Google Cloud Console if needed

---

## Rollback Plan

If issues occur, rollback by:

1. **Revert code changes:**
   ```bash
   git revert HEAD
   git push
   ```

2. **Or remove the live check temporarily:**
   - Comment out lines 41-56 in `frontend/src/js/login.js`
   - Restart servers

---

## Success Criteria

✅ Users see "MasterClass is not live yet" when stream hasn't started
✅ Users are redirected to YouTube only when stream is actually live
✅ Error messages are clear and informative
✅ No impact on login flow for live streams
✅ Backend logs show successful API calls to YouTube

---

## Support

If you encounter issues during deployment:
1. Check backend logs for errors
2. Verify all environment variables are set correctly
3. Test the endpoint directly: `curl https://your-backend.com/api/stream/check-live-status/VIDEO_ID -H "Authorization: Bearer YOUR_TOKEN"`
4. Verify YouTube API key has proper permissions in Google Cloud Console
