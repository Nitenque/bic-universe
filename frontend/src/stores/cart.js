// Store du panier, conservé dans le navigateur.
import { defineStore } from 'pinia';

const KEY = 'bic-cart';
function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
}

export const useCart = defineStore('cart', {
  state: () => ({ items: load(), open: false }),
  getters: {
    count: s => s.items.reduce((n, i) => n + i.qty, 0),
    total: s => s.items.reduce((t, i) => t + i.qty * i.price, 0),
  },
  actions: {
    add(product, type) {
      const key = `${type}-${product.id}`;
      const line = this.items.find(i => i.key === key);
      if (line) line.qty++;
      else this.items.push({ key, type, id: product.id, name: product.name, price: product.price, qty: 1 });
      this.save();
    },
    remove(key) {
      const line = this.items.find(i => i.key === key);
      if (!line) return;
      line.qty--;
      if (line.qty <= 0) this.items = this.items.filter(i => i.key !== key);
      this.save();
    },
    clear() { this.items = []; this.save(); },
    save() {
      try { localStorage.setItem(KEY, JSON.stringify(this.items)); } catch {  }
    },
  },
});
