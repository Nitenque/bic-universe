// Store du catalogue et de l'inventaire de boosters.
import { defineStore } from 'pinia';
import { api } from '../api';

export const useShop = defineStore('shop', {
  state: () => ({ pens: [], boosters: [], inventory: [], error: '' }),
  actions: {
    async loadCatalog() {
      try {
        [this.pens, this.boosters] = await Promise.all([api('/pens'), api('/boosters')]);
        this.error = '';
      } catch {
        this.error = 'Unable to load the shop. Is the API (Node) running?';
      }
    },
    async loadInventory() {
      try { this.inventory = await api('/boosters/inventory'); } catch { this.inventory = []; }
    },
    async openBooster(id) {
      const pen = await api(`/boosters/${id}/open`, { method: 'POST' });
      await this.loadInventory();
      return pen;
    },
  },
});
