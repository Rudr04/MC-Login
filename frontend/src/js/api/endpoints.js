/**
 * API Endpoint Definitions
 * Centralized location for all API endpoints
 */

const API_VERSION = '/api';

const ENDPOINTS = {
  // Authentication endpoints
  AUTH: {
    PARTICIPANT_LOGIN: `${API_VERSION}/auth/participant/login`,
    VERIFY_SESSION: `${API_VERSION}/auth/verify`,
    LOGOUT: `${API_VERSION}/auth/logout`
  },

  // Stream endpoints
  STREAM: {
    GET_VIDEO_INFO: `${API_VERSION}/stream/video-info`,
	CHECK_LIVE_STATUS: (videoId) => `${API_VERSION}/stream/check-live-status/${videoId}`
  },
  TIME: {
    GET_CURRENT: `${API_VERSION}/time/current`,
    GET_EVENT_STATUS: `${API_VERSION}/time/event-status`
  },

  // Health check (no API prefix)
  HEALTH: '/health'
};

// Export everything
window.ENDPOINTS = ENDPOINTS;
window.API_VERSION = API_VERSION;