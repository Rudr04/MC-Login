class AuthManager {
  constructor() {
    this.currentUser = null;
  }

  async loginParticipant(phone) {
    const response = await apiClient.loginParticipant(phone);
    this.currentUser = response.user;
    return response;
  }

  async logout() {
    await apiClient.logout();
    this.currentUser = null;
  }

  isAuthenticated() {
    return !!apiClient.token;
  }

  getUser() {
    return this.currentUser;
  }
}

const authManager = new AuthManager();
window.authManager = authManager;