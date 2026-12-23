<script setup>
// Offre Premium : avantages, prix et achat (ou prolongation) payé avec le solde.
import { ref, computed, onMounted } from 'vue';
import { api } from '../api';
import { useAuth } from '../stores/auth';
import { useShop } from '../stores/shop';

const auth = useAuth();
const shop = useShop();
const offer = ref(null);
const confirming = ref(false);
const busy = ref(false);
const error = ref('');
const success = ref('');

onMounted(async () => {
  try { offer.value = await api('/premium'); } catch { offer.value = null; }
});

// Plus grosse réduction sur les boosters, calculée à partir des vrais prix
const boosterDiscount = computed(() => {
  const cuts = shop.boosters.map(b => 1 - b.premiumPrice / b.price);
  return cuts.length ? Math.round(Math.max(...cuts) * 100) : 0;
});
const pct = r => `${+(r * 100).toFixed(1)}%`;
const fmt = n => n.toFixed(2) + ' €';
const until = computed(() => auth.user?.premiumUntil
  ? new Date(auth.user.premiumUntil + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  : null);

async function buy() {
  if (!confirming.value) { confirming.value = true; return; }   // 1er clic : demander confirmation
  error.value = ''; success.value = ''; busy.value = true;
  try {
    const r = await api('/premium/subscribe', { method: 'POST' });
    await auth.fetchMe();
    success.value = r.extended ? `Extended by ${offer.value.days} days!` : 'Welcome to Premium! 👑';
  } catch (e) {
    error.value = e.message;
  } finally {
    busy.value = false; confirming.value = false;
  }
}
</script>

<template>
  <section v-if="offer" id="premium" class="section">
    <div class="premium">
      <div class="left">
        <p class="eyebrow">Membership</p>
        <h2 class="section-title">Go <span class="gold">Premium</span></h2>
        <p class="section-sub">More cashback, cheaper boosters, lower fees. Paid with your balance, no strings attached.</p>

        <ul class="perks">
          <li>
            <span class="ico">📦</span>
            <div><b>Up to -{{ boosterDiscount }}% on boosters</b><small>Premium prices on every pack</small></div>
          </li>
          <li>
            <span class="ico">💸</span>
            <div><b>{{ pct(offer.cashback.premium) }} cashback</b><small>instead of {{ pct(offer.cashback.standard) }} on shop orders</small></div>
          </li>
          <li>
            <span class="ico">🏷️</span>
            <div><b>{{ pct(offer.fee.premium) }} market fees</b><small>instead of {{ pct(offer.fee.standard) }} when you sell</small></div>
          </li>
          <li>
            <span class="ico">👑</span>
            <div><b>PREMIUM badge</b><small>Show off next to your wallet</small></div>
          </li>
        </ul>
      </div>

      <div class="offer">
        <p class="price">{{ fmt(offer.price) }}<small> / {{ offer.days }} days</small></p>

        <template v-if="!auth.isLogged">
          <RouterLink to="/register" class="btn btn-primary btn-lg">Sign up to go Premium</RouterLink>
        </template>
        <template v-else>
          <p v-if="auth.isPremium" class="active">✓ Premium until <b>{{ until }}</b></p>
          <button class="btn btn-primary btn-lg" :disabled="busy" @click="buy">
            <template v-if="busy">Processing…</template>
            <template v-else-if="confirming">Confirm: pay {{ fmt(offer.price) }}</template>
            <template v-else-if="auth.isPremium">Extend +{{ offer.days }} days</template>
            <template v-else>Go Premium</template>
          </button>
          <button v-if="confirming" class="btn btn-ghost" @click="confirming = false">Cancel</button>
          <p class="hint">Your balance: {{ fmt(auth.user.balance) }}</p>
        </template>

        <p v-if="success" class="ok">{{ success }}</p>
        <p v-if="error" class="error">{{ error }}</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.premium {
  display: grid; grid-template-columns: 1.4fr 1fr; gap: 2.5rem; align-items: center;
  padding: 2.5rem; border-radius: var(--radius); border: 1px solid var(--accent);
  background:
    radial-gradient(circle at 90% 10%, rgb(255 201 74 / .25), transparent 40%),
    radial-gradient(circle at 0% 100%, rgb(255 79 160 / .2), transparent 45%),
    var(--surface);
  box-shadow: 0 30px 60px -30px rgb(255 201 74 / .45);
}
.gold { background: var(--sunset); -webkit-background-clip: text; background-clip: text; color: transparent; }
.perks { list-style: none; display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-top: 1.8rem; }
.perks li { display: flex; gap: .8rem; align-items: flex-start; }
.ico { font-size: 1.4rem; }
.perks b { display: block; color: var(--white); }
.perks small { color: var(--muted); font-size: .8rem; }
.offer {
  display: flex; flex-direction: column; gap: .8rem; align-items: stretch; text-align: center;
  background: rgb(20 10 24 / .6); border: 1px solid var(--line); border-radius: var(--radius); padding: 2rem;
}
.price { font-family: var(--font-display); font-size: 3.2rem; color: var(--accent); line-height: 1; }
.price small { font-family: var(--font-body); font-size: 1rem; color: var(--muted); }
.active { color: var(--balance); }
.hint { color: var(--muted); font-size: .8rem; }
.ok { color: var(--balance); font-weight: 600; }
@media (max-width: 860px) {
  .premium { grid-template-columns: 1fr; padding: 1.5rem; }
  .perks { grid-template-columns: 1fr; }
}
</style>
