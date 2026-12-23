<script setup>
// Marketplace : annonces des autres clients (achat), et suivi de ses propres annonces.
import { ref, computed, onMounted, watch } from 'vue';
import { useAuth } from '../stores/auth';
import { api } from '../api';
import { PEN, penProps } from '../pen3d';

const auth = useAuth();
const tab = ref('browse');
const listings = ref([]);
const mine = ref([]);
const rarity = ref('All');
const sort = ref('recent');
const qty = ref({});
const busy = ref(null);
const error = ref('');
const flash = ref('');

async function load() {
  error.value = '';
  try { listings.value = await api('/market'); } catch (e) { error.value = e.message; }
  if (auth.isLogged) {
    try { mine.value = await api('/market/mine'); } catch { mine.value = []; }
  } else {
    mine.value = [];
  }
}
onMounted(load);
watch(() => auth.user?.id, load);

const rarities = computed(() => ['All', ...new Set(listings.value.map(l => l.rarity))]);
const shown = computed(() => {
  let list = rarity.value === 'All' ? listings.value : listings.value.filter(l => l.rarity === rarity.value);
  if (sort.value === 'asc') list = [...list].sort((a, b) => a.price - b.price);
  if (sort.value === 'desc') list = [...list].sort((a, b) => b.price - a.price);
  return list;
});

function notify(msg) { flash.value = msg; setTimeout(() => (flash.value = ''), 2500); }

async function buy(l) {
  error.value = '';
  busy.value = l.id;
  try {
    await api(`/market/${l.id}/buy`, { method: 'POST', body: { quantity: qty.value[l.id] || 1 } });
    notify(`${l.name} added to your collection`);
    await Promise.all([load(), auth.fetchMe()]);
  } catch (e) { error.value = e.message; }
  finally { busy.value = null; }
}

async function cancel(l) {
  if (!window.confirm(`Remove "${l.name}" from sale? The pens go back to your collection.`)) return;
  error.value = '';
  try {
    await api(`/market/${l.id}/cancel`, { method: 'POST' });
    notify('Listing cancelled');
    await load();
  } catch (e) { error.value = e.message; }
}

const STATUS = { active: 'On sale', sold: 'Sold out', cancelled: 'Cancelled' };
const fmt = n => Number(n).toFixed(2) + ' €';
const fmtDate = d => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
</script>

<template>
  <section class="market">
    <header class="head">
      <div>
        <p class="eyebrow">Between collectors</p>
        <h1 class="section-title">Marketplace</h1>
        <p class="section-sub">Buy pens from other collectors, or resell the ones you own.</p>
      </div>
      <RouterLink v-if="auth.isLogged" to="/collection" class="btn btn-primary btn-lg">+ Sell a pen</RouterLink>
    </header>

    <nav class="tabs">
      <button :class="{ on: tab === 'browse' }" @click="tab = 'browse'">Browse ({{ listings.length }})</button>
      <button v-if="auth.isLogged" :class="{ on: tab === 'mine' }" @click="tab = 'mine'">My listings ({{ mine.length }})</button>
    </nav>

    <p v-if="flash" class="flash">✔ {{ flash }}</p>
    <p v-if="error" class="error">{{ error }}</p>

    <template v-if="tab === 'browse'">
      <div class="tools">
        <div class="filters">
          <button v-for="r in rarities" :key="r" :class="{ on: rarity === r }" @click="rarity = r">{{ r }}</button>
        </div>
        <select v-model="sort">
          <option value="recent">Most recent</option>
          <option value="asc">Price: low to high</option>
          <option value="desc">Price: high to low</option>
        </select>
      </div>

      <p v-if="!shown.length" class="muted empty">No pens on sale right now.</p>

      <div class="grid">
        <article v-for="l in shown" :key="l.id" class="card" :style="{ '--r': l.rarityColor }">
          <div class="media">
            <model-viewer :src="'/' + l.model" :alt="l.name" v-bind="penProps"
                          :camera-orbit="`30deg 90deg ${PEN.distance}`"
                          disable-zoom disable-pan disable-tap interaction-prompt="none" loading="lazy"></model-viewer>
            <span class="rarity">{{ l.rarity }}</span>
            <span class="stock">×{{ l.quantity }}</span>
          </div>
          <div class="body">
            <h3>{{ l.name }}</h3>
            <p class="seller">Sold by <b>{{ l.isMine ? 'you' : l.seller }}</b> · {{ fmtDate(l.createdAt) }}</p>
            <div class="price">
              <b>{{ fmt(l.price) }}</b>
              <small v-if="l.lastSale != null">Last sale {{ fmt(l.lastSale) }}</small>
            </div>

            <button v-if="l.isMine" class="btn btn-ghost" @click="cancel(l)">Cancel listing</button>
            <div v-else-if="auth.isLogged" class="buy">
              <input v-if="l.quantity > 1" v-model.number="qty[l.id]" type="number" min="1" :max="l.quantity" placeholder="1" />
              <button class="btn btn-primary" :disabled="busy === l.id" @click="buy(l)">
                Buy {{ fmt(l.price * (qty[l.id] || 1)) }}
              </button>
            </div>
            <RouterLink v-else to="/login" class="btn btn-ghost">Sign in to buy</RouterLink>
          </div>
        </article>
      </div>
    </template>

    <template v-else>
      <p v-if="!mine.length" class="muted empty">You have no listings yet. Go to your collection and click "Sell" on a pen.</p>
      <table v-else class="table">
        <thead><tr><th>Pen</th><th>Price</th><th>Left</th><th>Sold</th><th>Earned</th><th>Status</th><th></th></tr></thead>
        <tbody>
          <tr v-for="l in mine" :key="l.id">
            <td><span class="dot" :style="{ background: l.rarityColor }"></span>{{ l.name }}</td>
            <td>{{ fmt(l.price) }}</td>
            <td>{{ l.quantity }}</td>
            <td>{{ l.sold }}</td>
            <td class="earned">{{ fmt(l.earned) }}</td>
            <td><span class="state" :class="l.status">{{ STATUS[l.status] }}</span></td>
            <td><button v-if="l.status === 'active'" class="btn btn-ghost" @click="cancel(l)">Cancel</button></td>
          </tr>
        </tbody>
      </table>
    </template>
  </section>
</template>

<style scoped>
.market { padding: 7rem 5vw 2rem; min-height: 100vh; }
.head { display: flex; justify-content: space-between; align-items: flex-end; gap: 1.5rem; flex-wrap: wrap; margin-bottom: 2rem; }
.tabs { display: flex; gap: .5rem; border-bottom: 1px solid var(--line); margin-bottom: 1.5rem; }
.tabs button { background: none; border: none; color: var(--muted); padding: .8rem 1.2rem; font-weight: 600; border-bottom: 2px solid transparent; }
.tabs button.on { color: var(--white); border-color: var(--accent); }
.flash { color: var(--balance); margin-bottom: 1rem; }
.error { margin-bottom: 1rem; }
.muted { color: var(--muted); }
.empty { margin-top: 2rem; }
.tools { display: flex; justify-content: space-between; gap: 1rem; flex-wrap: wrap; margin-bottom: 1.5rem; }
.filters { display: flex; gap: .5rem; flex-wrap: wrap; }
.filters button { background: var(--surface); border: 1px solid var(--line); color: var(--muted); padding: .5rem 1.1rem; border-radius: 999px; font-weight: 600; }
.filters button.on { color: var(--ink); background: var(--accent); border-color: var(--accent); }
select, input {
  background: var(--surface); border: 1px solid var(--line); border-radius: 999px;
  padding: .5rem .9rem; color: var(--white); font: inherit; color-scheme: dark;
}
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 1.5rem; }
.card { background: var(--surface); border: 1px solid var(--line); border-top: 3px solid var(--r); border-radius: var(--radius); overflow: hidden; display: flex; flex-direction: column; }
.media { position: relative; height: 220px; background: radial-gradient(circle at 50% 55%, var(--surface-2), transparent 70%); }
.media model-viewer { width: 100%; height: 100%; pointer-events: none; }
.rarity {
  position: absolute; top: .8rem; left: .8rem; font-size: .7rem; font-weight: 700; letter-spacing: .08em;
  text-transform: uppercase; padding: .25rem .6rem; border-radius: 999px;
  color: var(--r); border: 1px solid var(--r); background: rgb(20 10 24 / .6);
}
.stock { position: absolute; top: .8rem; right: .8rem; background: var(--surface-2); color: var(--white); font-weight: 700; font-size: .8rem; padding: .2rem .55rem; border-radius: 999px; }
.body { padding: 1.1rem; display: flex; flex-direction: column; gap: .6rem; flex: 1; }
h3 { font-size: 1.05rem; }
.seller { color: var(--muted); font-size: .85rem; }
.seller b { color: var(--white); }
.price { display: flex; align-items: baseline; gap: .6rem; margin-top: auto; }
.price b { font-size: 1.4rem; color: var(--accent); }
.price small { color: var(--muted); font-size: .78rem; }
.buy { display: flex; gap: .5rem; }
.buy input { width: 70px; }
.buy .btn { flex: 1; }
.table { width: 100%; border-collapse: collapse; }
.table th { text-align: left; font-size: .75rem; text-transform: uppercase; letter-spacing: .1em; color: var(--muted); padding: .7rem; border-bottom: 1px solid var(--line); }
.table td { padding: .7rem; border-bottom: 1px solid var(--line); }
.dot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: .5rem; }
.earned { color: var(--balance); font-weight: 600; }
.state { font-size: .75rem; font-weight: 700; text-transform: uppercase; padding: .2rem .55rem; border-radius: 999px; }
.state.active { color: var(--orange); background: rgb(255 122 61 / .12); }
.state.sold { color: var(--balance); background: rgb(94 230 160 / .12); }
.state.cancelled { color: var(--muted); background: var(--surface-2); }
@media (max-width: 700px) { .table { display: block; overflow-x: auto; } }
</style>
