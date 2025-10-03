const jwt = require('jsonwebtoken');
const { admin, db } = require('../config/firebase');
const config = require('../config/config');
const { logger } = require('../utils/logger');
const { FIREBASE_PATHS, MESSAGES, ROLES } = require('../config/constants');

class AuthService {


  async authenticateParticipant(phone) {
    // Check whitelist and get user data
    const whitelistEntry = await db.ref(`${FIREBASE_PATHS.WHITELIST}/${phone}`).once('value');
    if (!whitelistEntry.exists()) {
      throw new Error(MESSAGES.ERROR.NOT_WHITELISTED);
    }

    // Handle both old format (phone: true) and new format (phone: {name: "...", source: "..."})
    const whitelistData = whitelistEntry.val();
    let name;

    if (typeof whitelistData === 'boolean' && whitelistData === true) {
      // Old format - backward compatibility
      throw new Error('Name not found in whitelist. Please contact administrator.');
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

    const user = {
      phone: phone,
      name: name.trim(),
      role: ROLES.PARTICIPANT,
      uid: phone
    };

    // Add participant to users and activeUsers/participants
    await db.ref(`${FIREBASE_PATHS.USERS}/${phone}`).set({
      ...user,
      timestamp: Date.now()
    });

    await db.ref(`${FIREBASE_PATHS.ACTIVE_USERS_PARTICIPANTS}/${phone}`).set({
      state: 'active',
      stateUpdatedAt: Date.now(),
      stateSource: 'login',
      lastSeen: Date.now()
    });

    // Increment participant count
    const participantCountRef = db.ref(FIREBASE_PATHS.ACTIVE_USERS_COUNTS_PARTICIPANTS);
    await participantCountRef.transaction((current) => (current || 0) + 1);

    // Generate JWT token
    const token = jwt.sign(user, config.jwt.secret, {
      expiresIn: config.jwt.expiry
    });

    logger.info(`Participant authenticated: ${name} (${phone})`);

    return { token, user };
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
}

module.exports = new AuthService();

  // async authenticateParticipant(phone) {
  //   // Check whitelist and get user data
  //   const whitelistEntry = await db.ref(`${FIREBASE_PATHS.WHITELIST}/${phone}`).once('value');
  //   if (!whitelistEntry.exists()) {
  //     throw new Error(MESSAGES.ERROR.NOT_WHITELISTED);
  //   }

  //   // Handle both old format (phone: true) and new format (phone: {name: "...", source: "..."})
  //   const whitelistData = whitelistEntry.val();
  //   let name;
    
  //   if (typeof whitelistData === 'boolean' && whitelistData === true) {
  //     // Old format - backward compatibility
  //     throw new Error('Name not found in whitelist. Please contact administrator.');
  //   } else if (typeof whitelistData === 'object' && whitelistData.name) {
  //     // New format - extract name
  //     name = whitelistData.name;
  //   } else {
  //     // Invalid format
  //     throw new Error('Invalid whitelist entry format. Please contact administrator.');
  //   }

  //   // Validate extracted name
  //   if (!name || name.trim().length === 0) {
  //     throw new Error('Name not found in whitelist. Please contact administrator.');
  //   }

  //   // Check if user is already in an active session (not offline)
  //   const userSession = await db.ref(`${FIREBASE_PATHS.ACTIVE_USERS_PARTICIPANTS}/${phone}`).once('value');
  //   if (userSession.exists()) {
  //     const userData = userSession.val();
  //     // Allow login only if user is offline
  //     if (userData.state !== 'offline') {
  //       throw new Error(MESSAGES.ERROR.ALREADY_IN_SESSION);
  //     }
  //     logger.info(`User ${phone} was offline, allowing re-login`);
  //   }

  //   // Check if any host is active
  //   const hostCount = await db.ref(FIREBASE_PATHS.ACTIVE_USERS_COUNTS_HOSTS).once('value');
  //   if (!hostCount.exists() || hostCount.val() <= 0) {
  //     throw new Error(MESSAGES.ERROR.NO_ACTIVE_SESSION);
  //   }

  //   const user = {
  //     phone: phone,
  //     name: name.trim(),
  //     role: ROLES.PARTICIPANT,
  //     uid: phone // Using phone as UID for participants
  //   };

  //   // ATOMIC OPERATION: Participant session and counter must be updated together
  //   // This ensures participant count matches actual active sessions
  //   await db.ref().transaction((current) => {
  //     if (current === null) current = {};
      
  //     // Double-check session doesn't exist or is offline (race condition protection)
  //     const existingParticipant = current[FIREBASE_PATHS.ACTIVE_USERS] && current[FIREBASE_PATHS.ACTIVE_USERS].participants && current[FIREBASE_PATHS.ACTIVE_USERS].participants[phone];
  //     if (existingParticipant && existingParticipant.state !== 'offline') {
  //       throw new Error(MESSAGES.ERROR.ALREADY_IN_SESSION);
  //     }
      
  //     // Initialize paths if they don't exist
  //     if (!current[FIREBASE_PATHS.USERS]) current[FIREBASE_PATHS.USERS] = {};
  //     if (!current[FIREBASE_PATHS.ACTIVE_USERS]) current[FIREBASE_PATHS.ACTIVE_USERS] = {};
  //     if (!current[FIREBASE_PATHS.ACTIVE_USERS].participants) current[FIREBASE_PATHS.ACTIVE_USERS].participants = {};
      
  //     // Create participant session with state tracking
  //     current[FIREBASE_PATHS.ACTIVE_USERS].participants[phone] = {
  //       state: 'active',
  //       stateUpdatedAt: Date.now(),
  //       stateSource: 'login',
  //       lastSeen: Date.now()
  //     };
      
  //     // Create user data with heartbeat fields
  //     current[FIREBASE_PATHS.USERS][phone] = {
  //       ...user,
  //       timestamp: Date.now()
  //     };
      
  //     // Increment participant count atomically with session creation
  //     if (!current[FIREBASE_PATHS.ACTIVE_USERS].counts) current[FIREBASE_PATHS.ACTIVE_USERS].counts = {};
  //     current[FIREBASE_PATHS.ACTIVE_USERS].counts.participants = (current[FIREBASE_PATHS.ACTIVE_USERS].counts.participants || 0) + 1;
      
  //     return current;
  //   });

  //   // Set up onDisconnect for participant
  //   const participantRef = db.ref(`${FIREBASE_PATHS.ACTIVE_USERS_PARTICIPANTS}/${phone}`);
  //   await participantRef.onDisconnect().update({
  //     state: 'offline',
  //     stateUpdatedAt: admin.database.ServerValue.TIMESTAMP,
  //     stateSource: 'connection'
  //   });
    
  //   // Set up counter decrement on disconnect
  //   const participantCounterRef = db.ref(FIREBASE_PATHS.ACTIVE_USERS_COUNTS_PARTICIPANTS);
  //   // Note: onDisconnect doesn't support transactions, we'll handle counter consistency via other means

  //   const sanitizedPhone = phone.replace(/[^0-9]/g, '');
  //   const participantUid = `participant_${sanitizedPhone}`; //sanitize before passing for token generation firebase

  //   // PARALLEL OPERATION: JWT and Firebase token generation are independent
  //   // These can be done simultaneously to improve performance
  //   const [token, firebaseToken] = await Promise.all([
  //     // JWT token generation (synchronous but wrapped for consistency)
  //     Promise.resolve(jwt.sign(user, config.jwt.secret, {
  //       expiresIn: config.jwt.expiry
  //     })),
  //     // Firebase token generation (asynchronous)
  //     this.generateFirebaseToken(participantUid, {
  //       ...user,
  //       uid: participantUid
  //     })
  //   ]);

  //   logger.info(`Participant joined: ${name} (${phone}) - Name from whitelist`);

  //   return { firebaseToken, token, user };
  // }