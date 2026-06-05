function showAlert(message, type = 'error') {
  const alertContainer = document.getElementById('alertContainer');
  alertContainer.innerHTML = `<div class="alert ${type}" style="display: block">${message}</div>`;
  
  // Longer display for important messages
  const duration = type === 'error' ? 10000 : 5000;
  setTimeout(() => alertContainer.innerHTML = '', duration);

  // Show help button only on "not registered" error
  const helpBtn = document.getElementById('helpBtn');
  if (type === 'error' && message.toLowerCase().includes('not registered')) {
    helpBtn.style.display = 'block';
  } else {
    helpBtn.style.display = 'none';
  }
}

function setLoading(btnId, textId, loading, loadingText, defaultText) {
  const btn = document.getElementById(btnId);
  const textEl = document.getElementById(textId);
  btn.disabled = loading;
  textEl.innerHTML = loading ? `<span class="loading"></span>${loadingText || ''}` : defaultText;
}

// Participant Login Handler
document.getElementById('participantJoinBtn').addEventListener('click', async () => {
  const phoneInput = document.getElementById('phone');
  const phone = window.helpers.sanitizeInput(phoneInput.value);

  // Validation
  if (!window.helpers.validatePhone(phone)) {
    showAlert('Please enter a valid phone number in international format', 'error');
    return phoneInput.focus();
  }

  setLoading('participantJoinBtn', 'participantBtnText', true, ' Processing...', 'Join Now');

    try {
    // Backend now checks if stream is live BEFORE creating any database entries
    // If stream is not live, this call will throw an error
    const result = await authManager.loginParticipant(phone);

    // If we reach here, authentication succeeded AND stream is confirmed live
    // Backend returns videoId in the response, no need for additional API calls
    const videoId = result.videoId;

    if (!videoId) {
      // Fallback - should never happen with updated backend
      logger.error('No videoId in authentication response');
      showAlert('Unable to get stream information. Please try again.', 'error');
      setLoading('participantJoinBtn', 'participantBtnText', false, '', 'Join Now');
      return;
    }

    const youtubeUrl = `https://www.youtube.com/watch?v=${videoId}`;
    showAlert('Authorization successful! Redirecting to YouTube...', 'success');
	setLoading('participantJoinBtn', 'participantBtnText', false, '', 'Join Now');

    // Redirect to YouTube after short delay
    setTimeout(() => {
      window.location.href = youtubeUrl;
    }, 1000);

  } catch (error) {
    // Enhanced error handling for different scenarios
    const errorMessages = {
      'not authorized': 'This phone number is not registered. Please contact the administrator.',
      'not whitelisted': 'This phone number is not registered. Please contact the administrator.',
      'already in use': 'This phone number is already in use in another session.',
      'Name not found': 'Your registration data is incomplete. Please contact the administrator.',
      'MasterClass': error.message, // Use exact backend message for MasterClass errors
      'not currently live': error.message,
      'hasn\'t started yet': error.message,
      'has ended': error.message,
      'not available': error.message,
      'verification service': 'MasterClass verification is temporarily unavailable. Please try again later.',
      'Unable to verify': 'Unable to verify MasterClass status. Please try again in a moment.'
    };

    // Find matching error message
    const errorKey = Object.keys(errorMessages).find(key =>
      error.message?.toLowerCase().includes(key.toLowerCase())
    );

    const displayMessage = errorKey
      ? errorMessages[errorKey]
      : 'Failed to join MasterClass. Please try again.';

    showAlert(displayMessage, 'error');
    setLoading('participantJoinBtn', 'participantBtnText', false, '', 'Join Now');
  }
});

// Input formatting and navigation
document.getElementById('phone').addEventListener('input', (e) => {
  let value = e.target.value.replace(/[^\d+]/g, '');
  e.target.value = value && !value.startsWith('+') ? '+' + value : value;
});

document.getElementById('phone').addEventListener('keypress', (e) => {
  if (e.key === 'Enter') document.getElementById('participantJoinBtn').click();
});

// Help modal functionality
const helpBtn = document.getElementById('helpBtn');
const helpModal = document.getElementById('helpModal');
const closeBtn = document.querySelector('.close');

helpBtn.addEventListener('click', () => {
  helpModal.style.display = 'block';
});

closeBtn.addEventListener('click', () => {
  helpModal.style.display = 'none';
});

// Close modal when clicking outside of it
window.addEventListener('click', (e) => {
  if (e.target === helpModal) {
    helpModal.style.display = 'none';
  }
});