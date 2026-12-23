<script setup>
// Fenêtre de mise en vente d'un stylo possédé : prix, quantité et aperçu de la commission.
import { ref, computed, onMounted } from 'vue';
import { api } from '../api';

const props = defineProps({
  pen: { type: Object, required: true },
  owned: { type: Number, required: true },
});
const emit = defineEmits(['close', 'listed']);

const price = ref(props.pen.isStandard && props.pen.price ? props.pen.price : 5);
const quantity = ref(1);
const fee = ref({ rate: 0.05, minPrice: 0.5 });
const loading = ref(false);
const error = ref('');

onMounted(async () => {
  try { fee.value = await api('/market/fee'); } catch { }
});

const total = computed(() => (Number(price.value) || 0) * (Number(quantity.value) || 0));
const commission = computed(() => total.value * fee.value.rate);
const fmt = n => n.toFixed(2) + ' €';

async function submit() {
  error.value = '';
  loading.value = true;
  try {
    await api('/market', { method: 'POST', body: { penId: props.pen.id, quantity: quantity.value, price: price.value } });
    emit('listed');
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="overlay" @click.self="emit('close')">
    <form class="modal" :style="{ '--r': pen.rarityColor }" @submit.prevent="submit">
      <p class="rarity">{{ pen.rarity }}</p>
      <h2>Sell {{ pen.name }}</h2>
      <p class="muted">You own {{ owned }}. Listed pens leave your collection until they sell or you cancel.</p>

      <div class="fields">
        <label>Price per pen (€)
          <input v-model.number="price" type="number" :min="fee.minPrice" step="0.01" required />
        </label>
        <label>Quantity
          <input v-model.number="quantity" type="number" min="1" :max="owned" required />
        </label>
      </div>

      <div class="summary">
        <div><span>Sale total</span><span>{{ fmt(total) }}</span></div>
        <div class="fee"><span>Fee ({{ (fee.rate * 100).toFixed(1) }} %)</span><span>−{{ fmt(commission) }}</span></div>
        <div class="get"><span>You receive</span><b>{{ fmt(total - commission) }}</b></div>
      </div>

      <p v-if="error" class="error">{{ error }}</p>
      <div class="actions">
        <button type="button" class="btn btn-ghost" @click="emit('close')">Cancel</button>
        <button class="btn btn-primary" :disabled="loading">{{ loading ? '…' : 'Put on sale' }}</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.overlay { position: fixed; inset: 0; z-index: 200; background: rgb(0 0 0 / .7); display: grid; place-items: center; padding: 1rem; }
.modal {
  width: min(440px, 100%); background: var(--surface); border: 1px solid var(--r); border-radius: var(--radius);
  padding: 1.8rem; display: flex; flex-direction: column; gap: 1rem; box-shadow: 0 0 60px -20px var(--r);
}
.rarity { color: var(--r); font-weight: 700; font-size: .75rem; letter-spacing: .12em; text-transform: uppercase; }
h2 { font-family: var(--font-display); font-size: 2rem; letter-spacing: .02em; line-height: 1; margin-top: -.5rem; }
.muted { color: var(--muted); font-size: .9rem; }
.fields { display: grid; grid-template-columns: 1fr 1fr; gap: .8rem; }
label { display: flex; flex-direction: column; gap: .35rem; font-size: .85rem; color: var(--muted); }
input { background: var(--ink); border: 1px solid var(--line); border-radius: 10px; padding: .7rem .9rem; color: var(--white); font: inherit; color-scheme: dark; }
input:focus { outline: none; border-color: var(--primary); }
.summary { background: var(--ink); border-radius: 12px; padding: .9rem 1rem; display: flex; flex-direction: column; gap: .4rem; }
.summary div { display: flex; justify-content: space-between; color: var(--muted); }
.summary .fee { color: var(--primary); }
.summary .get { color: var(--balance); font-size: 1.1rem; border-top: 1px solid var(--line); padding-top: .5rem; }
.actions { display: flex; justify-content: flex-end; gap: .7rem; }
</style>
