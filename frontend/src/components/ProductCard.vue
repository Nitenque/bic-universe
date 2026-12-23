<script setup>
// Carte produit (stylo ou booster) avec modèle 3D fixe et ajout au panier.
import { computed, ref } from 'vue';
import { useCart } from '../stores/cart';
import { useAuth } from '../stores/auth';
import { PEN, penProps } from '../pen3d';
import BoosterCover from './BoosterCover.vue';

const props = defineProps({
  product: { type: Object, required: true },
  type: { type: String, default: 'pen' },
});
const cart = useCart();
const auth = useAuth();
const added = ref(false);

const price = computed(() =>
  props.type === 'booster' && auth.isPremium ? props.product.premiumPrice : props.product.price);

function add() {
  cart.add({ ...props.product, price: price.value }, props.type);
  added.value = true;
  setTimeout(() => (added.value = false), 900);
}
const fmt = n => n.toFixed(2) + ' €';
</script>

<template>
  <article class="card" :class="type">
    <div class="media">
      <BoosterCover v-if="type === 'booster'" :theme="product.theme" />
      <model-viewer
        v-else
        :src="'/' + product.model"
        :alt="product.name"
        v-bind="penProps"
        :camera-orbit="`30deg 90deg ${PEN.distance}`"
        disable-zoom
        disable-pan
        disable-tap
        interaction-prompt="none"
        loading="lazy"
      ></model-viewer>
      <span v-if="type === 'pen'" class="rarity" :style="{ '--r': product.rarityColor }">{{ product.rarity }}</span>
      <span v-else class="rarity booster-tag">BOOSTER</span>
    </div>

    <div class="body">
      <h3>{{ product.name }}</h3>
      <p class="desc">{{ product.description }}</p>

      <ul v-if="type === 'booster'" class="rates">
        <li v-for="r in product.dropRates" :key="r.rarity">
          <span class="dot" :style="{ background: r.color }"></span>
          {{ r.rarity }} <b>{{ (r.chance * 100).toFixed(1) }}%</b>
        </li>
      </ul>

      <div class="foot">
        <div class="price">
          <span>{{ fmt(price) }}</span>
          <s v-if="type === 'booster' && auth.isPremium">{{ fmt(product.price) }}</s>
          <small v-else-if="type === 'booster'">Premium: {{ fmt(product.premiumPrice) }}</small>
        </div>
        <button class="btn btn-primary" @click="add">{{ added ? 'Added ✓' : 'Add to cart' }}</button>
      </div>
    </div>
  </article>
</template>

<style scoped>
.card {
  background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius);
  overflow: hidden; display: flex; flex-direction: column;
  transition: border-color .25s, box-shadow .25s;
}
.card:hover { border-color: var(--primary); box-shadow: 0 20px 40px -20px rgb(255 79 160 / .5); }
.card.booster { background: linear-gradient(160deg, var(--surface), #3a1430); }
.card.booster .media { height: 260px; background: none; }
.card.booster:hover { border-color: var(--accent); box-shadow: 0 20px 40px -20px rgb(255 201 74 / .45); }
.media { position: relative; height: 220px; background: radial-gradient(circle at 50% 60%, var(--surface-2), transparent 70%); }
.media model-viewer { width: 100%; height: 100%; pointer-events: none; }
.rarity {
  position: absolute; top: .8rem; left: .8rem; font-size: .7rem; font-weight: 700; letter-spacing: .08em;
  text-transform: uppercase; padding: .25rem .6rem; border-radius: 999px;
  color: var(--r); border: 1px solid var(--r); background: rgb(20 10 24 / .6);
}
.booster-tag { --r: var(--accent); }
.body { padding: 1.2rem; display: flex; flex-direction: column; gap: .6rem; flex: 1; }
h3 { font-size: 1.1rem; color: var(--white); }
.desc { color: var(--muted); font-size: .9rem; line-height: 1.5; }
.rates { list-style: none; display: grid; grid-template-columns: 1fr 1fr; gap: .3rem .8rem; font-size: .8rem; color: var(--muted); }
.rates b { color: var(--white); margin-left: auto; }
.rates li { display: flex; align-items: center; gap: .4rem; }
.dot { width: 8px; height: 8px; border-radius: 50%; }
.foot { margin-top: auto; display: flex; align-items: center; justify-content: space-between; gap: .5rem; padding-top: .5rem; }
.price { display: flex; flex-direction: column; }
.price span { font-weight: 700; font-size: 1.25rem; color: var(--white); }
.price s, .price small { color: var(--muted); font-size: .75rem; }
</style>