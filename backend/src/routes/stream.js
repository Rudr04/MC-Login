const express = require('express');
const config = require('../config/config');
const { verifyToken } = require('../middleware/auth');
const { db } = require('../config/firebase');
const { FIREBASE_PATHS, HTTP_STATUS } = require('../config/constants');
const { logger } = require('../utils/logger');
const axios = require('axios');

const router = express.Router();

// Get stream configuration
router.get('/config',
  verifyToken,
  async (req, res) => {
  try {
    const videoSnapshot = await db.ref(FIREBASE_PATHS.STREAM_CURRENT_VIDEO).once('value');
    const videoId = videoSnapshot.val();

    if (!videoId) {
      logger.warn('No video ID found in Firebase RTDB, using fallback from .env');
      return res.json({
        videoId: config.youtube.videoId || 'GyUQDxkH_08'
      });
    }

    res.json({
      videoId: videoId
    });
  } catch (error) {
    logger.error('Error fetching stream config from Firebase:', error);
    res.status(HTTP_STATUS.INTERNAL_ERROR).json({
      error: 'Failed to fetch stream configuration'
    });
  }
});

// Get video information for YouTube redirect
router.get('/video-info',
  verifyToken,
  async (req, res) => {
  try {
    const videoSnapshot = await db.ref(FIREBASE_PATHS.STREAM_CURRENT_VIDEO).once('value');
    const videoId = videoSnapshot.val();

    if (!videoId) {
      logger.warn('No video ID found in Firebase RTDB, using fallback from .env');
      return res.json({
        videoId: config.youtube.videoId || 'GyUQDxkH_08'
      });
    }

    logger.info(`Retrieved video ID from Firebase: ${videoId}`);
    res.json({
      videoId: videoId
    });
  } catch (error) {
    logger.error('Error fetching video info from Firebase:', error);
    res.status(HTTP_STATUS.INTERNAL_ERROR).json({
      error: 'Failed to fetch video information'
    });
  }
});
// Check if video is currently live
router.get('/check-live-status/:videoId',
  verifyToken,
  async (req, res) => {
  try {
    const { videoId } = req.params;
    const apiKey = process.env.YOUTUBE_API_KEY;

    if (!apiKey) {
      logger.error('YouTube API key not configured');
      return res.status(HTTP_STATUS.INTERNAL_ERROR).json({
        error: 'YouTube API not configured',
        isLive: false
      });
    }

    // Call YouTube Data API v3 to check video status
    const youtubeApiUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${videoId}&key=${apiKey}`;

    logger.info(`Checking live status for video: ${videoId}`);
    const response = await axios.get(youtubeApiUrl);

    if (!response.data.items || response.data.items.length === 0) {
      logger.warn(`Video not found: ${videoId}`);
      return res.status(HTTP_STATUS.NOT_FOUND).json({
        error: 'Video not found',
        isLive: false
      });
    }

    const video = response.data.items[0];
    const liveBroadcastContent = video.snippet.liveBroadcastContent;

    logger.info(`Video ${videoId} status: ${liveBroadcastContent}`);

    res.json({
      isLive: liveBroadcastContent === 'live',
      status: liveBroadcastContent,
      videoId: videoId,
      title: video.snippet.title
    });

  } catch (error) {
    logger.error('Error checking video live status:', error.response?.data || error.message);
    res.status(HTTP_STATUS.INTERNAL_ERROR).json({
      error: 'Failed to check video live status',
      isLive: false,
      details: error.response?.data?.error?.message || error.message
    });
  }
});

module.exports = router;