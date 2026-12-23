<script setup>
// Boosters possédés et révélation du stylo obtenu à l'ouverture.
import { ref } from 'vue';
import { useShop } from '../stores/shop';
import { useAuth } from '../stores/auth';
import { PEN, penProps } from '../pen3d';
import BoosterCover from './BoosterCover.vue';

const shop = useShop();
const auth = useAuth();
const revealed = ref(null);
const opening = ref(false);
const error = ref('');

async function open(id) {
  error.value = '';
  opening.value = true;
  try {
    const pen = await shop.openBooster(id);
    await new Promise(r => setTimeout(r, 600));
    revealed.value = pen;
  } catch (e) {
    error.value = e.message;
  } finally {
    opening.value = false;
  }
}
</script>

<template>
  <section v-if="auth.isLogged && shop.inventory.length" class="section" id="my-boosters">
    <div class="section-head">
      <p class="eyebrow">Your boosters</p>
      <h2 class="section-title">Ready to open</h2>
    </div>
    <p v-if="error" class="error">{{ error }}</p>
    <div class="inv">
      <div v-for="b in shop.inventory" :key="b.id" class="item">
        <div class="thumb"><BoosterCover :theme="b.theme" small /></div>
        <b>{{ b.name }}</b>
        <span class="count">×{{ b.quantity }}</span>
        <button class="btn btn-primary" :disabled="opening" @click="open(b.id)">
          {{ opening ? 'Opening…' : 'Open' }}
        </button>
      </div>
    </div>
  </section>

  <div v-if="revealed" class="reveal" @click.self="revealed = null">
    <div class="card" :style="{ '--r': revealed.rarityColor }">
      <p class="rarity">{{ revealed.rarity }}</p>
      <model-viewer :src="'/' + revealed.model" :alt="revealed.name"
                    v-bind="penProps" :camera-orbit="`30deg 90deg ${PEN.distance}`"
                    disable-zoom disable-pan disable-tap interaction-prompt="none"
></model-viewer>
      <h3>{{ revealed.name }}</h3>
      <p class="desc">{{ revealed.description }}</p>
      <button class="btn btn-ghost" @click="revealed = null">Add to my collection ✓</button>
    </div>
  </div>
</template>

<style scoped>
.inv { display: flex; flex-wrap: wrap; gap: 1rem; }
.item { display: flex; align-items: center; gap: 1rem; background: var(--surface); border: 1px solid var(--accent); border-radius: var(--radius); padding: 1rem 1.2rem; }
.thumb { width: 64px; height: 64px; border-radius: 10px; overflow: hidden; flex-shrink: 0; }
.count { color: var(--accent); font-weight: 700; }
.reveal { position: fixed; inset: 0; z-index: 200; background: rgb(0 0 0 / .75); display: grid; place-items: center; animation: fade .3s; }
.card {
  width: min(380px, 90vw); text-align: center; background: var(--surface); border-radius: var(--radius);
  border: 2px solid var(--r); box-shadow: 0 0 60px -10px var(--r); padding: 1.5rem;
  animation: pop .45s cubic-bezier(.2,1.4,.4,1);
}
.rarity { color: var(--r); font-family: var(--font-display); font-size: 2rem; letter-spacing: .08em; text-transform: uppercase; }
.card model-viewer { width: 100%; height: 240px; pointer-events: none; }
h3 { font-size: 1.3rem; margin: .5rem 0; }
.desc { color: var(--muted); margin-bottom: 1.2rem; }
@keyframes fade { from { opacity: 0; } }
@keyframes pop { from { transform: scale(.6); opacity: 0; } }
</style>