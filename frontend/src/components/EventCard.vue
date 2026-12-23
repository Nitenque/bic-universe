<script setup>
// Carte d'un événement : achat, enchère ou participation au tirage.
import { ref, computed, watch, onMounted, onUnmounted } from 'vue';
import { useAuth } from '../stores/auth';
import { api } from '../api';

const props = defineProps({ event: { type: Object, required: true } });
const emit = defineEmits(['changed']);
const auth = useAuth();

const qty = ref(1);
const bid = ref(props.event.minBid);
const loading = ref(false);
const error = ref('');
const success = ref('');

watch(() => props.event.minBid, v => { if (v != null && (bid.value == null || bid.value < v)) bid.value = v; });

const now = ref(Date.now());
let timer;
onMounted(() => { timer = setInterval(() => (now.value = Date.now()), 1000); });
onUnmounted(() => clearInterval(timer));
const countdown = computed(() => {
  let s = Math.max(0, Math.floor((new Date(props.event.endDate) - now.value) / 1000));
  const d = Math.floor(s / 86400); s %= 86400;
  const h = Math.floor(s / 3600); s %= 3600;
  const m = Math.floor(s / 60); s %= 60;
  return (d ? `${d}d ` : '') + `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
});

const LABELS = {
  sale:    { icon: '🏷️', name: 'Special sale' },
  auction: { icon: '🔨', name: 'Auction' },
  raffle:  { icon: '🎟️', name: 'Raffle' },
};
const fmt = n => Number(n).toFixed(2) + ' €';

async function act(path, body, okMsg) {
  error.value = ''; success.value = '';
  loading.value = true;
  try {
    await api(`/events/${props.event.id}/${path}`, { method: 'POST', body });
    success.value = okMsg;
    emit('changed');
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}
const buy = () => act('buy', { qty: qty.value }, 'Purchased! Rewards added to your account.');
const placeBid = () => act('bid', { amount: bid.value }, 'Bid placed. The amount is held until the end.');
const enter = () => act('enter', {}, "You're in the draw!");
</script>

<template>
  <article class="event" :class="event.type">
    <header>
      <span class="type">{{ LABELS[event.type].icon }} {{ LABELS[event.type].name }}</span>
      <span class="timer">⏱ {{ countdown }}</span>
    </header>

    <h3>{{ event.title }}</h3>
    <p v-if="event.description" class="desc">{{ event.description }}</p>

    <div class="rewards">
      <p class="label">{{ event.type === 'sale' ? 'Each purchase includes' : 'Reward' }}</p>
      <ul>
        <li v-for="r in event.rewards" :key="r.type + r.id">
          <b>{{ r.quantity }}×</b>
          <span v-if="r.type === 'pen'" class="dot" :style="{ background: r.rarityColor }"></span>
          {{ r.name }}
          <small v-if="r.type === 'booster'">{{ r.isCustom ? 'exclusive booster' : 'booster' }}</small>
        </li>
      </ul>
    </div>

    <template v-if="event.type === 'sale'">
      <div class="stats">
        <div><small>Price</small><b>{{ fmt(event.price) }}</b></div>
        <div><small>Left</small><b>{{ event.remaining }} / {{ event.quantity }}</b></div>
      </div>
      <div v-if="auth.isLogged" class="action">
        <input v-model.number="qty" type="number" min="1" :max="event.remaining" :disabled="!event.remaining" />
        <button class="btn btn-primary" :disabled="loading || !event.remaining" @click="buy">
          {{ event.remaining ? `Buy for ${fmt(event.price * (qty || 1))}` : 'Sold out' }}
        </button>
      </div>
    </template>

    <template v-else-if="event.type === 'auction'">
      <div class="stats">
        <div><small>Top bid</small><b>{{ event.topBid != null ? fmt(event.topBid) : '—' }}</b></div>
        <div><small>Bidders</small><b>{{ event.participants }}</b></div>
        <div><small>Winners</small><b>{{ event.quantity }}</b></div>
      </div>
      <p v-if="event.myBid != null" class="status" :class="event.winning ? 'win' : 'lose'">
        Your bid: {{ fmt(event.myBid) }} — {{ event.winning ? 'currently winning 🏆' : 'outbid, raise it!' }}
      </p>
      <div v-if="auth.isLogged" class="action">
        <input v-model.number="bid" type="number" :min="event.minBid" step="0.5" />
        <button class="btn btn-primary" :disabled="loading" @click="placeBid">
          {{ event.myBid != null ? 'Raise bid' : 'Place bid' }}
        </button>
      </div>
      <p class="hint">Min. {{ fmt(event.minBid) }}. Your bid is held until the end and refunded if you don't win.</p>
    </template>

    <template v-else>
      <div class="stats">
        <div><small>Ticket</small><b>{{ fmt(event.price) }}</b></div>
        <div><small>Entries</small><b>{{ event.participants }}</b></div>
        <div><small>Winners</small><b>{{ event.quantity }}</b></div>
      </div>
      <p v-if="event.myBid != null" class="status win">You're in the draw ✓ — good luck!</p>
      <div v-else-if="auth.isLogged" class="action">
        <button class="btn btn-primary full" :disabled="loading" @click="enter">Enter for {{ fmt(event.price) }}</button>
      </div>
      <p class="hint">Winners are drawn at random when the event ends. If you're not drawn, your ticket is refunded.</p>
    </template>

    <RouterLink v-if="!auth.isLogged" to="/login" class="btn btn-ghost full">Sign in to participate</RouterLink>
    <p v-if="error" class="error">{{ error }}</p>
    <p v-if="success" class="ok">{{ success }}</p>
  </article>
</template>

<style scoped>
.event {
  --c: var(--accent);
  padding: 1.5rem; border-radius: var(--radius); display: flex; flex-direction: column; gap: .8rem;
  background: linear-gradient(150deg, color-mix(in srgb, var(--c) 18%, var(--surface)), var(--surface) 55%);
  border: 1px solid var(--c); box-shadow: 0 0 45px -18px var(--c);
}
.event.auction { --c: var(--primary); }
.event.raffle { --c: var(--orange); }
header { display: flex; justify-content: space-between; align-items: center; }
.type { font-size: .75rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--c); }
.timer { font-variant-numeric: tabular-nums; font-size: .85rem; color: var(--white); background: rgb(0 0 0 / .3); padding: .2rem .6rem; border-radius: 999px; }
h3 { font-family: var(--font-display); font-size: 1.9rem; letter-spacing: .02em; line-height: 1; }
.desc { color: var(--muted); }
.label { font-size: .7rem; color: var(--muted); text-transform: uppercase; letter-spacing: .1em; margin-bottom: .3rem; }
.rewards ul { list-style: none; display: flex; flex-direction: column; gap: .25rem; }
.rewards li { display: flex; align-items: center; gap: .4rem; }
.rewards small { color: var(--c); font-size: .75rem; }
.dot { width: 8px; height: 8px; border-radius: 50%; }
.stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(80px, 1fr)); gap: .5rem; }
.stats div { background: rgb(0 0 0 / .25); border-radius: 10px; padding: .5rem .7rem; display: flex; flex-direction: column; }
.stats small { font-size: .7rem; color: var(--muted); text-transform: uppercase; letter-spacing: .08em; }
.stats b { font-size: 1.05rem; }
.action { display: flex; gap: .5rem; }
.action input {
  width: 90px; background: var(--ink); border: 1px solid var(--line); border-radius: 999px;
  padding: .55rem .8rem; color: var(--white); font: inherit; color-scheme: dark;
}
.action .btn { flex: 1; }
.full { width: 100%; }
.status { font-size: .9rem; font-weight: 600; padding: .5rem .7rem; border-radius: 10px; }
.status.win { color: var(--balance); background: rgb(94 230 160 / .1); }
.status.lose { color: var(--primary); background: rgb(255 79 160 / .1); }
.hint { font-size: .78rem; color: var(--muted); }
.ok { color: var(--balance); font-size: .9rem; }
</style>
