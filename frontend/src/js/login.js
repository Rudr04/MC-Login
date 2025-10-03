function showAlert(message, type = 'error') {
  const alertContainer = document.getElementById('alertContainer');
  alertContainer.innerHTML = `<div class="alert ${type}" style="display: block">${message}</div>`;
  setTimeout(() => alertContainer.innerHTML = '', 5000);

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
    const result = await authManager.loginParticipant(phone);

    // Get YouTube video ID from backend using apiClient
    const videoData = await apiClient.getVideoInfo();

    // Check if the video is currently live
    const liveStatus = await apiClient.checkLiveStatus(videoData.videoId);

    if (!liveStatus.isLive) {
      let errorMessage = 'MasterClass is not live yet. ';
      if (liveStatus.status === 'upcoming') {
        errorMessage += 'The stream is scheduled but hasn\'t started.';
      } else if (liveStatus.status === 'none') {
        errorMessage += 'The stream has ended or is not a live broadcast.';
      } else {
        errorMessage += 'Please try again later.';
      }
      showAlert(errorMessage, 'error');
      setLoading('participantJoinBtn', 'participantBtnText', false, '', 'Join Now');
      return;
    }

    const youtubeUrl = `https://www.youtube.com/watch?v=${videoData.videoId}`;
    showAlert('Authorization successful! Redirecting to YouTube...', 'success');

    setTimeout(() => {
      window.location.href = youtubeUrl;
    }, 1000);
  } catch (error) {
    const errorMessages = {
      'not authorized': 'This phone number is not registered. Please contact the administrator.',
      'already in use': 'This phone number is already in use in another session.',
      'Name not found': 'Your registration data is incomplete. Please contact the administrator.'
    };

    const errorMessage = Object.keys(errorMessages).find(key => error.message?.includes(key));
    showAlert(errorMessages[errorMessage] || 'Failed to join session. Please try again.', 'error');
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