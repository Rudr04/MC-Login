const jwt = require('jsonwebtoken');
const axios = require('axios');
const { admin, db } = require('../config/firebase');
const config = require('../config/config');
const { logger } = require('../utils/logger');
const { FIREBASE_PATHS, MESSAGES, ROLES } = require('../config/constants');

class AuthService {
 async authenticateParticipant(phone) {
    // STEP 1: Check whitelist and get user data       
    const whitelistEntry = await db.ref(`${FIREBASE_PATHS.WHITELIST}/${phone}`).once('value');
    if (!whitelistEntry.exists()) {
      logger.warn(`Login attempt with non-whitelisted phone: ${phone}`);
      throw new
      Error(MESSAGES.ERROR.NOT_WHITELISTED);
    }

    // STEP 2: Extract and validate user name
    const whitelistData = whitelistEntry.val();        
    let name;

    if (typeof whitelistData === 'boolean' && whitelistData === true) {
      // Old format - backward compatibility
      throw new Error('Name not found in whitelist.Please contact administrator.');
    } else if (typeof whitelistData === 'object' && whitelistData.name) {
      // New format - extract name
      name = whitelistData.name;
    } else {
      // Invalid format
      throw new Error('Invalid whitelist entry format. Please contact administrator.');
    }

    // Validate extracted name
    if (!name || name.trim().length === 0) {
      throw new Error('Name not found in whitelist. Please contact administrator.');
    }

    // STEP 3: Get video ID from Firebase
    const videoSnapshot = await db.ref(FIREBASE_PATHS.STREAM_CURRENT_VIDEO).once('value');
    const videoId = videoSnapshot.val() || config.youtube.videoId || 'GyUQDxkH_08';

    logger.info(`Login attempt for ${name} (${phone}) - Checking video ${videoId} live status`);

    // STEP 4: CHECK IF YOUTUBE VIDEO IS LIVE -CRITICAL GATE
    // This MUST happen BEFORE any database writes     
    /*const liveCheckResult = await this.checkYouTubeLiveStatus(videoId);

  if (!liveCheckResult.isLive) {
    logger.warn(`Login rejected for ${phone} - Video ${videoId} is ${liveCheckResult.status}, not live`);

    // Throw descriptive error based on video status
    if (liveCheckResult.status === 'upcoming') {       
      throw new Error('MasterClass is scheduled but hasn\'t started yet. Please try again when it goes live.');
    } else if (liveCheckResult.status === 'none') {    
      throw new Error('MasterClass has ended or is not available. Please check back later.');
    } else {
      throw new Error('MasterClass is not currently live. Please try again when the session starts.');
    }
  }

    // STEP 5: Video is confirmed LIVE - proceed with authentication
    logger.info(`Video ${videoId} is LIVE - proceeding with authentication for ${name} (${phone})`);
	*/

    const user = {
      phone: phone,
      name: name.trim(),
      role: ROLES.PARTICIPANT,
      uid: phone
    };

    // STEP 6: Add participant to users and activeUsers/participants
    // These writes only happen if video is LIVE       
    await db.ref(`${FIREBASE_PATHS.USERS}/${phone}`).set({
	  ...user,
      timestamp: Date.now(),
      videoId: videoId, // Track which video they joined for
      joinedWhileLive: true
    });

    await db.ref(`${FIREBASE_PATHS.ACTIVE_USERS_PARTICIPANTS}/${phone}`).set({
      state: 'active',
      stateUpdatedAt: Date.now(),
      stateSource: 'login',
      lastSeen: Date.now(),
      videoId: videoId
    });

    // STEP 7: Increment participant count
    const participantCountRef = db.ref(FIREBASE_PATHS.ACTIVE_USERS_COUNTS_PARTICIPANTS);
    await participantCountRef.transaction((current) => (current || 0) + 1);

    // STEP 8: Generate JWT token
    const token = jwt.sign(user, config.jwt.secret,    
   	{
      expiresIn: config.jwt.expiry
    });
	 
	this.sendLoginWebhook({
      phone: phone,
      name: user.name,
      timestamp: Date.now()
    });

    logger.info(`✅ Participant authenticated successfully: ${name} (${phone}) for live video ${videoId}`);

    // Return videoId so frontend doesn't need to make another call
    return { token, user, videoId };
  }

  async verifySession(token) {
    try {
      const decoded = jwt.verify(token, config.jwt.secret);
      return {
        valid: true,
        user: decoded
      };
    } catch (error) {
      return { valid: false };
    }
  }

  async logout(token) {
    try {
      const decoded = jwt.verify(token, config.jwt.secret);
      logger.info(`User logged out: ${decoded.name}`);
    } catch (error) {
      logger.error('Logout error:', error);
    }
  }

   /**
   * Check if a YouTube video is currently live        
   * This is a CRITICAL security gate - it prevents    
   users from being added to the database
   * when the stream is not actually live
   *
   * @param {string} videoId - YouTube video ID to     
  check
   * @returns {Promise<{isLive: boolean, status:       
  string, title?: string}>}
   */
  async checkYouTubeLiveStatus(videoId) {
    const apiKey = process.env.YOUTUBE_API_KEY;        

    // If no API key configured, we MUST fail closed (reject login)
    // This prevents database pollution when we can't verify stream status
    if (!apiKey) {
      logger.error('CRITICAL: YouTube API key not configured - rejecting login for security');
      throw new Error('Stream verification service is not configured. Please contact administrator.');
    }

    try {
      const youtubeApiUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,liveStreamingDetails&id=${videoId}&key=${apiKey}`;

      logger.info(`Calling YouTube API to verify live status for video: ${videoId}`);
      const response = await axios.get(youtubeApiUrl, {
        timeout: 10000 // 10 second timeout
      });

      // Video not found
      if (!response.data.items || response.data.items.length === 0) {
       logger.error(`YouTube API returned no results for video: ${videoId}`);
        return {
          isLive: false,
          status: 'not_found',
          error: 'Video not found'
        };
      }

      const video = response.data.items[0];
      const liveBroadcastContent =
  video.snippet.liveBroadcastContent;
      const liveStreamingDetails =
  video.liveStreamingDetails;

      // Log detailed status for debugging
      logger.info(`YouTube API Response for ${videoId}:`, {
        liveBroadcastContent,
        actualStartTime: liveStreamingDetails?.actualStartTime,
        scheduledStartTime: liveStreamingDetails?.scheduledStartTime,
        actualEndTime: liveStreamingDetails?.actualEndTime,
        title: video.snippet.title
      });

      const isLive = liveBroadcastContent === 'live';

      return {
        isLive,
        status: liveBroadcastContent, // 'live','upcoming', or 'none'
        title: video.snippet.title,
        actualStartTime: liveStreamingDetails?.actualStartTime,
        scheduledStartTime: liveStreamingDetails?.scheduledStartTime
      };

    } catch (error) {
      // Network or API errors
      if (error.response) {
        // YouTube API returned an error
        logger.error('YouTube API error:', {
          status: error.response.status,
          data: error.response.data,
          videoId
        });

        // Check if it's a quota error
        if(error.response.data?.error?.errors?.[0]?.reason === 'quotaExceeded') {
          throw new Error('Stream verification service is temporarily unavailable. Please try again later.');
        }
      } else if (error.request) {
        // Request made but no response
        logger.error('YouTube API timeout or network error:', error.message);
      } else {
        // Something else went wrong
        logger.error('Unexpected error checking YouTube status:', error.message);
      }

      // FAIL CLOSED: If we can't verify the streams live, reject the login
      // This is safer than allowing potentially invalid logins
      throw new Error('Unable to verify stream status. Please try again in a moment.');
    }
  }

async sendLoginWebhook(userData) {
  const webhookUrl = 'https://cg-crm-backend-646797305264.asia-south1.run.app';
  
  try {
    // Fire-and-forget: don't await, don't block login
    axios.post(webhookUrl, {
      event: 'user_login',
      timestamp: new Date().toISOString(),
      data: {
        phone: userData.phone,
        name: userData.name,
        loginTimestamp: userData.timestamp
      }
    }, {
      timeout: 5000
    }).catch(error => {
      logger.error('Webhook notification failed:', {
        error: error.message,
        phone: userData.phone
      });
    });
    
    logger.info(`Webhook triggered for ${userData.phone}`);
  } catch (error) {
    logger.error('Unexpected webhook error:', error);
  }
}
}

module.exports = new AuthService();