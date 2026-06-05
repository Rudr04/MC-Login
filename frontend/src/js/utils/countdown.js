/**
 * Countdown Timer for MasterClass
 * Uses server time instead of local machine clock
 */

const EVENT_CONFIG = {
  eventDate: new Date('2026-06-03T10:30:00+05:30').getTime() // Store as timestamp
};

class CountdownManager {
  constructor() {
    this.countdownInterval = null;
    this.eventDate = EVENT_CONFIG.eventDate;
    this.serverTimeOffset = 0; // Difference between server and client
    this.isServerTimeLoaded = false;
  }

  async init() {
    // Fetch server time first
    await this.fetchServerTime();
    
    const now = this.getCurrentTime();
    
    if (now < this.eventDate) {
      this.showCountdown();
      this.startCountdown();
    } else {
      this.showLogin();
    }
  }

async fetchServerTime() {
  try {
    // Use apiClient instead of raw fetch
    const data = await window.apiClient.getCurrentServerTime();
    
    const serverTime = data.serverTime;
    const clientTime = Date.now();
    
    this.serverTimeOffset = serverTime - clientTime;
    this.isServerTimeLoaded = true;
    
    console.log(`Server time synced. Offset: ${this.serverTimeOffset}ms`);
  } catch (error) {
    console.error('Failed to fetch server time, falling back to client time:', error);
    this.serverTimeOffset = 0;
    this.isServerTimeLoaded = false;
  }
}

  getCurrentTime() {
    // Always use server-adjusted time
    return Date.now() + this.serverTimeOffset;
  }

  showCountdown() {
    const countdown = document.querySelector('.countdown-container');
    const login = document.querySelector('.container');
    
    if (countdown) countdown.classList.add('active');
    if (login) login.style.display = 'none';
  }

  showLogin() {
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
    }
    
    const countdown = document.querySelector('.countdown-container');
    const login = document.querySelector('.container');
    
    if (countdown) countdown.classList.remove('active');
    if (login) login.style.display = 'block';
  }

  startCountdown() {
    this.updateCountdown();
    
    this.countdownInterval = setInterval(() => {
      const now = this.getCurrentTime();
      
      if (now >= this.eventDate) {
        this.showLogin();
        return;
      }
      
      this.updateCountdown();
    }, 1000);
  }

  updateCountdown() {
    const now = this.getCurrentTime();
    const diff = this.eventDate - now;
    
    if (diff <= 0) {
      this.showLogin();
      return;
    }
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
    
    const hoursEl = document.getElementById('hours');
    const minutesEl = document.getElementById('minutes');
    const secondsEl = document.getElementById('seconds');
    
    if (hoursEl) hoursEl.textContent = String(hours).padStart(2, '0');
    if (minutesEl) minutesEl.textContent = String(minutes).padStart(2, '0');
    if (secondsEl) secondsEl.textContent = String(seconds).padStart(2, '0');
  }

  cleanup() {
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
    }
  }
}

let countdownManager;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', async () => {
    countdownManager = new CountdownManager();
    await countdownManager.init();
  });
} else {
  countdownManager = new CountdownManager();
  countdownManager.init();
}

window.addEventListener('beforeunload', () => {
  if (countdownManager) {
    countdownManager.cleanup();
  }
});