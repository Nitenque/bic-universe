<script setup>
// Événements en cours et participations de l'utilisateur.
import { ref, watch, onMounted, onUnmounted } from 'vue';
import EventCard from './EventCard.vue';
import { useAuth } from '../stores/auth';
import { useShop } from '../stores/shop';
import { api } from '../api';

const auth = useAuth();
const shop = useShop();
const events = ref([]);
const mine = ref([]);

async function load() {
  try { events.value = await api('/events/active'); } catch { events.value = []; }
  if (auth.isLogged) {
    try { mine.value = await api('/events/mine'); } catch { mine.value = []; }
  } else {
    mine.value = [];
  }
}

async function refreshAll() {
  await Promise.all([load(), auth.fetchMe(), shop.loadInventory()]);
}

let poll;
onMounted(() => {
  load();
  poll = setInterval(refreshAll, 15000);
});
onUnmounted(() => clearInterval(poll));
watch(() => auth.user?.id, load);

const STATUS = {
  active:   { label: 'In progress', cls: 'live' },
  won:      { label: 'Won 🏆', cls: 'won' },
  refunded: { label: 'Refunded', cls: 'refunded' },
};
const fmtDate = d => new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
</script>

<template>
  <section v-if="events.length" class="section" id="events">
    <div class="section-head">
      <p class="eyebrow">Limited time</p>
      <h2 class="section-title">Live events</h2>
    </div>
    <div class="events">
      <EventCard v-for="e in events" :key="e.id" :event="e" @changed="refreshAll" />
    </div>
  </section>

  <section v-if="mine.length" class="section mine">
    <div class="section-head">
      <p class="eyebrow">Your activity</p>
      <h2 class="section-title small">My bids & draws</h2>
    </div>
    <ul>
      <li v-for="m in mine" :key="m.id">
        <span>{{ m.type === 'auction' ? '🔨' : '🎟️' }} <b>{{ m.title }}</b></span>
        <span class="muted">ends {{ fmtDate(m.endDate) }}</span>
        <span>{{ m.amount.toFixed(2) }} €</span>
        <span class="pill" :class="STATUS[m.status].cls">{{ STATUS[m.status].label }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.events { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 1.5rem; }
.small { font-size: clamp(1.8rem, 4vw, 2.6rem); }
.mine ul { list-style: none; display: flex; flex-direction: column; gap: .5rem; max-width: 820px; }
.mine li {
  display: grid; grid-template-columns: 2fr 1.2fr .8fr auto; gap: 1rem; align-items: center;
  background: var(--surface); border: 1px solid var(--line); border-radius: 12px; padding: .8rem 1rem;
}
.muted { color: var(--muted); font-size: .85rem; }
.pill { font-size: .72rem; font-weight: 700; text-transform: uppercase; padding: .25rem .6rem; border-radius: 999px; text-align: center; }
.pill.live { color: var(--orange); background: rgb(255 122 61 / .12); }
.pill.won { color: var(--balance); background: rgb(94 230 160 / .12); }
.pill.refunded { color: var(--muted); background: var(--surface-2); }
@media (max-width: 700px) { .mine li { grid-template-columns: 1fr 1fr; } }
</style>
