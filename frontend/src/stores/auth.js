// Store de l'utilisateur connecté (profil, rôle, solde).
import { defineStore } from 'pinia';
import { api } from '../api';

export const useAuth = defineStore('auth', {
  state: () => ({ user: null, ready: false }),
  getters: {
    isLogged: s => !!s.user,
    isPremium: s => !!s.user?.isPremium,
    isAdmin: s => s.user?.role === 'admin',
  },
  actions: {
    async fetchMe() {
      try { this.user = await api('/auth/me'); } catch { this.user = null; }
      this.ready = true;
    },
    async login(email, password) {
      this.user = await api('/auth/login', { method: 'POST', body: { email, password } });
    },
    async register(firstName, email, password) {
      this.user = await api('/auth/register', { method: 'POST', body: { firstName, email, password } });
    },
    async logout() {
      await api('/auth/logout', { method: 'POST' });
      this.user = null;
    },
  },
});
