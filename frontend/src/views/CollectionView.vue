<script setup>
// Page Collection : tous les stylos, filtrables par rareté, avec ceux possédés mis en avant.
import { ref, computed, watch, onMounted } from 'vue';
import { useAuth } from '../stores/auth';
import { api } from '../api';
import { PEN, penProps } from '../pen3d';
import SellModal from '../components/SellModal.vue';

const auth = useAuth();
const pens = ref([]);
const owned = ref({});
const filter = ref('All');
const error = ref('');
const selling = ref(null);

onMounted(async () => {
  try { pens.value = await api('/collection/all'); } catch (e) { error.value = e.message; }
});

async function loadOwned() {
  if (!auth.user) { owned.value = {}; return; }
  try {
    const rows = await api('/collection/mine');
    owned.value = Object.fromEntries(rows.map(r => [r.id, r.quantity]));
  } catch { owned.value = {}; }
}
watch(() => auth.user?.id, loadOwned, { immediate: true });

function onListed() {
  selling.value = null;
  loadOwned();
}

const rarities = computed(() => ['All', ...new Set(pens.value.map(p => p.rarity))]);
const shown = computed(() => filter.value === 'All' ? pens.value : pens.value.filter(p => p.rarity === filter.value));
const ownedCount = computed(() => pens.value.filter(p => owned.value[p.id]).length);
const progress = computed(() => pens.value.length ? Math.round(ownedCount.value / pens.value.length * 100) : 0);
</script>

<template>
  <section class="collection">
    <header class="head">
      <div>
        <p class="eyebrow">The library</p>
        <h1 class="section-title">The collection</h1>
        <p class="section-sub">Every pen of the universe, from everyday classics to legendary relics.</p>
      </div>

      <div v-if="auth.isLogged" class="progress">
        <p><b>{{ ownedCount }}</b> / {{ pens.length }} collected</p>
        <div class="bar"><span :style="{ width: progress + '%' }"></span></div>
      </div>
    </header>

    <nav class="filters">
      <button v-for="r in rarities" :key="r" :class="{ on: filter === r }" @click="filter = r">{{ r }}</button>
    </nav>

    <p v-if="error" class="error">{{ error }}</p>

    <div class="grid">
      <article
        v-for="p in shown" :key="p.id"
        class="pen" :class="{ locked: auth.isLogged && !owned[p.id] }"
        :style="{ '--r': p.rarityColor }"
      >
        <div class="media">
          <model-viewer
            :src="'/' + p.model" :alt="p.name"
            v-bind="penProps"
            :camera-orbit="`30deg 90deg ${PEN.distance}`"
            disable-zoom disable-pan disable-tap interaction-prompt="none"
            loading="lazy"
          ></model-viewer>
          <span class="rarity">{{ p.rarity }}</span>
          <span v-if="owned[p.id]" class="owned">×{{ owned[p.id] }}</span>
        </div>
        <div class="body">
          <h3>{{ p.name }}</h3>
          <p class="desc">{{ p.description }}</p>
          <p class="source">{{ p.isStandard ? 'Available in the shop' : 'Booster & event exclusive' }}</p>
          <button v-if="owned[p.id]" class="btn btn-ghost sell" @click="selling = p">Sell</button>
        </div>
      </article>
    </div>

    <SellModal v-if="selling" :pen="selling" :owned="owned[selling.id]" @close="selling = null" @listed="onListed" />
  </section>
</template>

<style scoped>
.collection { padding: 7rem 5vw 2rem; min-height: 100vh; }
.head { display: flex; justify-content: space-between; align-items: flex-end; gap: 2rem; flex-wrap: wrap; margin-bottom: 2rem; }
.progress { min-width: 240px; }
.progress p { color: var(--muted); margin-bottom: .5rem; }
.progress b { color: var(--accent); font-size: 1.4rem; }
.bar { height: 8px; background: var(--surface-2); border-radius: 999px; overflow: hidden; }
.bar span { display: block; height: 100%; background: var(--sunset); }
.filters { display: flex; gap: .5rem; flex-wrap: wrap; margin-bottom: 2rem; }
.filters button {
  background: var(--surface); border: 1px solid var(--line); color: var(--muted);
  padding: .5rem 1.1rem; border-radius: 999px; font-weight: 600;
}
.filters button.on { color: var(--ink); background: var(--accent); border-color: var(--accent); }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 1.5rem; }
.pen { background: var(--surface); border: 1px solid var(--line); border-top: 3px solid var(--r); border-radius: var(--radius); overflow: hidden; }
.pen.locked .media, .pen.locked .body { filter: grayscale(1); opacity: .45; }
.media { position: relative; height: 240px; background: radial-gradient(circle at 50% 55%, var(--surface-2), transparent 70%); }
.media model-viewer { width: 100%; height: 100%; pointer-events: none; }
.rarity {
  position: absolute; top: .8rem; left: .8rem; font-size: .7rem; font-weight: 700; letter-spacing: .08em;
  text-transform: uppercase; padding: .25rem .6rem; border-radius: 999px;
  color: var(--r); border: 1px solid var(--r); background: rgb(20 10 24 / .6);
}
.owned { position: absolute; top: .8rem; right: .8rem; background: var(--accent); color: var(--ink); font-weight: 700; font-size: .8rem; padding: .2rem .55rem; border-radius: 999px; }
.body { padding: 1.1rem; display: flex; flex-direction: column; gap: .4rem; }
h3 { font-size: 1.05rem; }
.desc { color: var(--muted); font-size: .88rem; line-height: 1.5; }
.sell { margin-top: .5rem; align-self: flex-start; }
.source { font-size: .75rem; color: var(--r); font-weight: 600; margin-top: .3rem; }
</style>
