<script setup>
// Panel admin : prix, stocks et création d'événements avec récompenses personnalisées.
import { ref, computed, watch } from 'vue';
import { useAuth } from '../stores/auth';
import { useShop } from '../stores/shop';
import { api } from '../api';

const auth = useAuth();
const shop = useShop();
const tab = ref('pens');
const pens = ref([]);
const boosters = ref([]);
const events = ref([]);
const rarities = ref([]);
const flash = ref('');
const error = ref('');

const DEFAULT_ODDS = [70, 20, 8, 2];
const emptyEvent = () => ({
  title: '', description: '', type: 'sale', startDate: '', endDate: '', price: 0, quantity: 1,
  rewards: [],
  withCustom: false,
  custom: { name: '', description: '', quantity: 1, rates: [] },
});
const form = ref(emptyEvent());
const showForm = ref(false);

const TYPE_INFO = {
  sale:    { price: 'Unit price (€)',      qty: 'Stock',             hint: 'Clients buy instantly at a fixed price until stock runs out.' },
  auction: { price: 'Starting bid (€)',    qty: 'Number of winners', hint: 'Highest bids win. Bids are held and losers are refunded at the end.' },
  raffle:  { price: 'Ticket price (€)',    qty: 'Number of winners', hint: 'One ticket per client. Winners drawn at random; others refunded.' },
};
const info = computed(() => TYPE_INFO[form.value.type]);
const oddsTotal = computed(() => form.value.custom.rates.reduce((s, r) => s + Number(r.percent || 0), 0));

function openForm() {
  form.value = emptyEvent();
  form.value.custom.rates = rarities.value.map((r, i) => ({ rarityId: r.id, label: r.label, color: r.color, percent: DEFAULT_ODDS[i] ?? 0 }));
  tab.value = 'events';
  showForm.value = true;
}
const addReward = type => form.value.rewards.push({ type, id: null, quantity: 1 });
const removeReward = i => form.value.rewards.splice(i, 1);

function notify(msg) { flash.value = msg; setTimeout(() => (flash.value = ''), 2000); }

async function loadAll() {
  error.value = '';
  try {
    [pens.value, boosters.value, events.value, rarities.value] = await Promise.all([
      api('/admin/pens'), api('/admin/boosters'), api('/admin/events'), api('/admin/rarities'),
    ]);
  } catch (e) { error.value = e.message; }
}
watch(() => auth.isAdmin, ok => ok && loadAll(), { immediate: true });

async function savePen(p) {
  try {
    await api(`/admin/pens/${p.id}`, { method: 'PATCH', body: { price: p.price, stock: p.stock } });
    notify(`${p.name} saved`);
    shop.loadCatalog();
  } catch (e) { error.value = e.message; }
}

async function saveBooster(b) {
  try {
    await api(`/admin/boosters/${b.id}`, { method: 'PATCH', body: { price: b.price, premiumPrice: b.premiumPrice } });
    notify(`${b.name} saved`);
    shop.loadCatalog();
  } catch (e) { error.value = e.message; }
}

async function createEvent() {
  error.value = '';
  const f = form.value;
  try {
    await api('/admin/events', {
      method: 'POST',
      body: {
        title: f.title, description: f.description, type: f.type,
        startDate: f.startDate, endDate: f.endDate, price: f.price, quantity: f.quantity,
        rewards: f.rewards,
        customBooster: f.withCustom
          ? { name: f.custom.name, description: f.custom.description, quantity: f.custom.quantity,
              rates: f.custom.rates.map(r => ({ rarityId: r.rarityId, percent: r.percent })) }
          : null,
      },
    });
    notify('Event published');
    showForm.value = false;
    events.value = await api('/admin/events');
  } catch (e) { error.value = e.message; }
}

async function deleteEvent(ev) {
  if (!window.confirm(`Delete "${ev.title}"? Held bids will be refunded.`)) return;
  await api(`/admin/events/${ev.id}`, { method: 'DELETE' });
  events.value = events.value.filter(e => e.id !== ev.id);
}

function eventState(ev) {
  if (ev.settled) return 'settled';
  const now = Date.now(), s = new Date(ev.startDate), e = new Date(ev.endDate);
  return now < s ? 'upcoming' : now > e ? 'ended' : 'live';
}
const TYPE_ICON = { sale: '🏷️ Sale', auction: '🔨 Auction', raffle: '🎟️ Raffle' };
const rewardText = ev => ev.rewards.map(r => `${r.quantity}× ${r.name}${r.type === 'booster' ? ' (booster)' : ''}`).join(', ');
const fmtDate = d => new Date(d).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' });
</script>

<template>
  <section class="admin">
    <p v-if="!auth.ready" class="muted">Loading…</p>
    <div v-else-if="!auth.isAdmin" class="denied">
      <h1>Access denied</h1>
      <p class="muted">This page is reserved for administrators.</p>
    </div>

    <template v-else>
      <header class="top">
        <div>
          <p class="eyebrow">Admin panel</p>
          <h1 class="section-title">Management</h1>
        </div>
        <button class="btn btn-primary btn-lg" @click="openForm">+ Create an event</button>
      </header>

      <nav class="tabs">
        <button :class="{ on: tab === 'pens' }" @click="tab = 'pens'">Pens</button>
        <button :class="{ on: tab === 'boosters' }" @click="tab = 'boosters'">Boosters</button>
        <button :class="{ on: tab === 'events' }" @click="tab = 'events'">Events</button>
      </nav>

      <p v-if="flash" class="flash">✔ {{ flash }}</p>
      <p v-if="error" class="error">{{ error }}</p>

      <table v-if="tab === 'pens'" class="table">
        <thead><tr><th>Pen</th><th>Rarity</th><th>Type</th><th>Price (€)</th><th>Stock</th><th></th></tr></thead>
        <tbody>
          <tr v-for="p in pens" :key="p.id">
            <td>{{ p.name }}</td>
            <td><span class="rarity" :style="{ '--r': p.rarityColor }">{{ p.rarity }}</span></td>
            <td class="muted">{{ p.isStandard ? 'Shop' : 'Booster only' }}</td>
            <td><input v-model.number="p.price" type="number" step="0.01" min="0" /></td>
            <td><input v-model.number="p.stock" type="number" min="0" /></td>
            <td><button class="btn btn-ghost" @click="savePen(p)">Save</button></td>
          </tr>
        </tbody>
      </table>

      <table v-if="tab === 'boosters'" class="table">
        <thead><tr><th>Booster</th><th>Price (€)</th><th>Premium price (€)</th><th></th></tr></thead>
        <tbody>
          <tr v-for="b in boosters" :key="b.id">
            <td>{{ b.name }}</td>
            <td><input v-model.number="b.price" type="number" step="0.01" min="0" /></td>
            <td><input v-model.number="b.premiumPrice" type="number" step="0.01" min="0" /></td>
            <td><button class="btn btn-ghost" @click="saveBooster(b)">Save</button></td>
          </tr>
        </tbody>
      </table>

      <div v-if="tab === 'events'">
        <form v-if="showForm" class="event-form" @submit.prevent="createEvent">
          <h2>New event</h2>

          <div class="wide types">
            <button v-for="(label, t) in TYPE_ICON" :key="t" type="button"
                    :class="{ on: form.type === t }" @click="form.type = t">{{ label }}</button>
          </div>
          <p class="wide hint">{{ info.hint }}</p>

          <label class="wide">Title <input v-model="form.title" required maxlength="150" /></label>
          <label class="wide">Description <textarea v-model="form.description" rows="2"></textarea></label>
          <label>Start <input v-model="form.startDate" type="datetime-local" required /></label>
          <label>End <input v-model="form.endDate" type="datetime-local" required /></label>
          <label>{{ info.price }} <input v-model.number="form.price" type="number" step="0.01" min="0" required /></label>
          <label>{{ info.qty }} <input v-model.number="form.quantity" type="number" min="1" required /></label>

          <fieldset class="wide reward">
            <legend>Reward <small>{{ form.type === 'sale' ? '(given for each unit bought)' : '(given to each winner)' }}</small></legend>

            <div v-for="(r, i) in form.rewards" :key="i" class="reward-row">
              <span class="tag">{{ r.type === 'pen' ? '✒️ Pen' : '📦 Booster' }}</span>
              <select v-model="r.id" required>
                <option :value="null" disabled>Choose…</option>
                <template v-if="r.type === 'pen'">
                  <option v-for="p in pens" :key="p.id" :value="p.id">{{ p.name }} — {{ p.rarity }}</option>
                </template>
                <template v-else>
                  <option v-for="b in boosters" :key="b.id" :value="b.id">{{ b.name }}</option>
                </template>
              </select>
              <input v-model.number="r.quantity" type="number" min="1" title="Quantity" />
              <button type="button" class="icon" @click="removeReward(i)" aria-label="Remove">✕</button>
            </div>

            <div class="reward-add">
              <button type="button" class="btn btn-ghost" @click="addReward('pen')">+ Pen</button>
              <button type="button" class="btn btn-ghost" @click="addReward('booster')">+ Booster</button>
              <label class="check"><input v-model="form.withCustom" type="checkbox" /> Create a custom booster</label>
            </div>

            <div v-if="form.withCustom" class="custom">
              <div class="custom-grid">
                <label>Booster name <input v-model="form.custom.name" placeholder="e.g. Neon Night Pack" maxlength="120" /></label>
                <label>Quantity given <input v-model.number="form.custom.quantity" type="number" min="1" /></label>
                <label class="wide">Description <input v-model="form.custom.description" /></label>
              </div>
              <p class="label">Drop rates</p>
              <div class="odds">
                <label v-for="r in form.custom.rates" :key="r.rarityId" :style="{ '--r': r.color }">
                  <span>{{ r.label }}</span>
                  <input v-model.number="r.percent" type="number" min="0" max="100" step="0.1" /> %
                </label>
              </div>
              <p class="total" :class="{ bad: Math.abs(oddsTotal - 100) > 0.01 }">Total: {{ oddsTotal.toFixed(1) }} % (must be 100 %)</p>
            </div>
          </fieldset>

          <div class="wide form-actions">
            <button type="button" class="btn btn-ghost" @click="showForm = false">Cancel</button>
            <button class="btn btn-primary">Publish event</button>
          </div>
        </form>

        <button v-else class="btn btn-ghost" @click="openForm">+ New event</button>

        <table class="table" v-if="events.length">
          <thead><tr><th>Title</th><th>Type</th><th>Dates</th><th>Price</th><th>Reward</th><th>Activity</th><th>Status</th><th></th></tr></thead>
          <tbody>
            <tr v-for="ev in events" :key="ev.id">
              <td>{{ ev.title }}</td>
              <td>{{ TYPE_ICON[ev.type] }}</td>
              <td class="muted">{{ fmtDate(ev.startDate) }} → {{ fmtDate(ev.endDate) }}</td>
              <td>{{ ev.price.toFixed(2) }} €</td>
              <td class="reward-cell">{{ rewardText(ev) }}</td>
              <td class="muted">
                <template v-if="ev.type === 'sale'">{{ ev.quantity - ev.remaining }} / {{ ev.quantity }} sold</template>
                <template v-else-if="ev.type === 'auction'">{{ ev.participants }} bidders · top {{ ev.topBid != null ? ev.topBid.toFixed(2) + ' €' : '—' }}</template>
                <template v-else>{{ ev.participants }} entries · {{ ev.quantity }} winner(s)</template>
              </td>
              <td><span class="state" :class="eventState(ev)">{{ eventState(ev) }}</span></td>
              <td><button class="btn btn-ghost danger" @click="deleteEvent(ev)">Delete</button></td>
            </tr>
          </tbody>
        </table>
        <p v-else class="muted" style="margin-top:1rem">No events yet.</p>
      </div>
    </template>
  </section>
</template>

<style scoped>
.admin { padding: 7rem 5vw 2rem; min-height: 100vh; }
.denied { text-align: center; margin-top: 15vh; }
.denied h1 { font-family: var(--font-display); font-size: 3rem; color: var(--danger); }
.muted { color: var(--muted); }
.top { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; flex-wrap: wrap; margin-bottom: 2rem; }
.tabs { display: flex; gap: .5rem; border-bottom: 1px solid var(--line); margin-bottom: 1.5rem; }
.tabs button { background: none; border: none; color: var(--muted); padding: .8rem 1.2rem; font-weight: 600; border-bottom: 2px solid transparent; }
.tabs button.on { color: var(--white); border-color: var(--accent); }
.flash { color: var(--balance); margin-bottom: 1rem; }
.error { margin-bottom: 1rem; }
.table { width: 100%; border-collapse: collapse; margin-top: 1rem; }
.table th { text-align: left; font-size: .75rem; text-transform: uppercase; letter-spacing: .1em; color: var(--muted); padding: .7rem; border-bottom: 1px solid var(--line); }
.table td { padding: .7rem; border-bottom: 1px solid var(--line); vertical-align: top; }
.table input { width: 100px; }
.reward-cell { max-width: 260px; font-size: .88rem; }
input, select, textarea {
  background: var(--ink); border: 1px solid var(--line); border-radius: 8px;
  padding: .55rem .7rem; color: var(--white); font: inherit; color-scheme: dark;
}
input:focus, select:focus, textarea:focus { outline: none; border-color: var(--primary); }
.rarity { color: var(--r); border: 1px solid var(--r); border-radius: 999px; padding: .15rem .55rem; font-size: .75rem; font-weight: 700; }

.event-form {
  display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; background: var(--surface);
  border: 1px solid var(--line); border-radius: var(--radius); padding: 1.5rem; max-width: 820px; margin-bottom: 1rem;
}
.event-form h2 { grid-column: 1 / -1; font-family: var(--font-display); font-size: 1.8rem; letter-spacing: .02em; }
.event-form > label { display: flex; flex-direction: column; gap: .35rem; font-size: .85rem; color: var(--muted); }
.event-form .wide { grid-column: 1 / -1; }
.types { display: flex; gap: .5rem; }
.types button { flex: 1; padding: .7rem; border-radius: 10px; border: 1px solid var(--line); background: var(--ink); color: var(--muted); font-weight: 600; }
.types button.on { border-color: var(--accent); color: var(--white); background: var(--surface-2); }
.hint { color: var(--muted); font-size: .85rem; margin-top: -.4rem; }

.reward { border: 1px dashed var(--line); border-radius: 12px; padding: 1rem; display: flex; flex-direction: column; gap: .7rem; }
.reward legend { padding: 0 .4rem; font-weight: 600; }
.reward legend small { color: var(--muted); font-weight: 400; }
.reward-row { display: grid; grid-template-columns: 100px 1fr 80px 32px; gap: .5rem; align-items: center; }
.tag { font-size: .85rem; color: var(--accent); }
.icon { background: none; border: none; color: var(--muted); font-size: 1rem; }
.icon:hover { color: var(--danger); }
.reward-add { display: flex; gap: .5rem; align-items: center; flex-wrap: wrap; }
.check { display: flex; align-items: center; gap: .4rem; color: var(--orange); font-size: .9rem; margin-left: auto; }
.custom { background: var(--ink); border: 1px solid var(--orange); border-radius: 12px; padding: 1rem; display: flex; flex-direction: column; gap: .7rem; }
.custom-grid { display: grid; grid-template-columns: 2fr 1fr; gap: .7rem; }
.custom-grid label { display: flex; flex-direction: column; gap: .3rem; font-size: .8rem; color: var(--muted); }
.custom-grid .wide { grid-column: 1 / -1; }
.label { font-size: .75rem; color: var(--muted); text-transform: uppercase; letter-spacing: .1em; }
.odds { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: .5rem; }
.odds label { display: flex; align-items: center; gap: .4rem; color: var(--r); font-weight: 600; font-size: .9rem; }
.odds label span { flex: 1; }
.odds input { width: 70px; }
.total { font-size: .85rem; color: var(--balance); }
.total.bad { color: var(--danger); }
.form-actions { display: flex; justify-content: flex-end; gap: .75rem; }

.state { font-size: .75rem; font-weight: 700; text-transform: uppercase; padding: .2rem .55rem; border-radius: 999px; }
.state.live { background: rgb(94 230 160 / .15); color: var(--balance); }
.state.upcoming { background: rgb(255 122 61 / .15); color: var(--orange); }
.state.ended { background: rgb(255 79 160 / .15); color: var(--primary); }
.state.settled { background: var(--surface-2); color: var(--muted); }
.danger:hover { border-color: var(--danger); color: var(--danger); }
@media (max-width: 700px) {
  .event-form, .custom-grid { grid-template-columns: 1fr; }
  .reward-row { grid-template-columns: 1fr 70px 32px; } .tag { grid-column: 1 / -1; }
  .table { display: block; overflow-x: auto; }
}
</style>
