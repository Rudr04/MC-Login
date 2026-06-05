const express = require('express');
const authService = require('../services/authService');
const { verifyToken } = require('../middleware/auth');
const { validateParticipantLogin } = require('../utils/validator');
const { MESSAGES } = require('../config/constants');

const router = express.Router();

// Participant login with validation
router.post('/participant/login',
  validateParticipantLogin,
  async (req, res, next) => {
    try {
      const { phone } = req.body;
      const result = await authService.authenticateParticipant(phone);
      res.json({
        ...result,
        message: MESSAGES.SUCCESS.LOGIN
      });
    } catch (error) {
      next(error);
    }
});

// Verify session
router.get('/verify',
  verifyToken,
  async (req, res, next) => {
  try {
    const result = await authService.verifySession(req.headers.authorization?.split(' ')[1]);
    res.json({
      ...result,
      user: req.user
    });
  } catch (error) {
    next(error);
  }
});

// Logout
router.post('/logout',
  async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    await authService.logout(token);
    res.json({ message: MESSAGES.SUCCESS.LOGOUT });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
