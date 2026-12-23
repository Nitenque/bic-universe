<script setup>
// Panier latéral : soldes, cashback, paiement simulé et reçu.
import { ref, computed } from 'vue';
import { useCart } from '../stores/cart';
import { useAuth } from '../stores/auth';
import { useShop } from '../stores/shop';
import { api } from '../api';

const cart = useCart();
const auth = useAuth();
const shop = useShop();
const useCashback = ref(false);
const loading = ref(false);
const error = ref('');
const receipt = ref(null);
const fmt = n => Number(n).toFixed(2) + ' €';

const cashbackUsed = computed(() => useCashback.value && auth.user ? Math.min(auth.user.cashback, cart.total) : 0);
const toPay = computed(() => cart.total - cashbackUsed.value);
const notEnough = computed(() => auth.user && toPay.value > auth.user.balance);

async function checkout() {
  error.value = '';
  loading.value = true;
  try {
    receipt.value = await api('/orders', {
      method: 'POST',
      body: { items: cart.items.map(i => ({ type: i.type, id: i.id, qty: i.qty })), useCashback: useCashback.value },
    });
    cart.clear();
    useCashback.value = false;
    await Promise.all([auth.fetchMe(), shop.loadCatalog(), shop.loadInventory()]);
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

function close() { cart.open = false; receipt.value = null; error.value = ''; }
</script>

<template>
  <div class="overlay" :class="{ open: cart.open }" @click="close"></div>
  <aside class="drawer" :class="{ open: cart.open }">
    <header>
      <h2>Your cart</h2>
      <button class="close" @click="close" aria-label="Close">✕</button>
    </header>

    <div v-if="auth.isLogged" class="wallet">
      <div><small>Balance</small><b class="balance">{{ fmt(auth.user.balance) }}</b></div>
      <div><small>Cashback</small><b class="cashback">{{ fmt(auth.user.cashback) }}</b></div>
    </div>

    <div v-if="receipt" class="receipt">
      <p class="ok">✔ Order #{{ receipt.orderId }} confirmed</p>
      <div class="row"><span>Subtotal</span><span>{{ fmt(receipt.total) }}</span></div>
      <div class="row cashback" v-if="receipt.cashbackUsed"><span>Cashback used</span><span>−{{ fmt(receipt.cashbackUsed) }}</span></div>
      <div class="row big"><span>Paid from balance</span><b>{{ fmt(receipt.paid) }}</b></div>
      <div class="row cashback"><span>Cashback earned</span><b>+{{ fmt(receipt.cashbackEarned) }}</b></div>
      <div class="row balance"><span>New balance</span><b>{{ fmt(receipt.newBalance) }}</b></div>
      <button class="btn btn-ghost full" @click="close">Continue shopping</button>
    </div>

    <template v-else>
      <p v-if="!cart.items.length" class="empty">Your cart is empty.</p>

      <ul v-else>
        <li v-for="i in cart.items" :key="i.key">
          <div>
            <b>{{ i.name }}</b>
            <small>{{ i.type === 'booster' ? 'Booster' : 'Pen' }} · {{ fmt(i.price) }}</small>
          </div>
          <div class="qty">
            <button @click="cart.remove(i.key)">−</button>
            <span>{{ i.qty }}</span>
            <button @click="cart.add(i, i.type)">+</button>
          </div>
        </li>
      </ul>

      <footer v-if="cart.items.length">
        <label v-if="auth.isLogged && auth.user.cashback > 0" class="cb">
          <input type="checkbox" v-model="useCashback" />
          Use my cashback
        </label>
        <div class="row"><span>Subtotal</span><span>{{ fmt(cart.total) }}</span></div>
        <div v-if="cashbackUsed" class="row cashback"><span>Cashback</span><span>−{{ fmt(cashbackUsed) }}</span></div>
        <div class="row big"><span>To pay</span><b>{{ fmt(toPay) }}</b></div>

        <p v-if="notEnough" class="error">Not enough balance for this order.</p>
        <p v-if="error" class="error">{{ error }}</p>

        <button v-if="auth.isLogged" class="btn btn-primary btn-lg full" :disabled="loading || notEnough" @click="checkout">
          {{ loading ? 'Processing…' : 'Pay with my balance' }}
        </button>
        <RouterLink v-else to="/login" class="btn btn-primary btn-lg full" @click="close">Sign in to checkout</RouterLink>
      </footer>
    </template>
  </aside>
</template>

<style scoped>
.overlay { position: fixed; inset: 0; background: rgb(0 0 0 / .5); opacity: 0; pointer-events: none; transition: opacity .3s; z-index: 90; }
.overlay.open { opacity: 1; pointer-events: auto; }
.drawer {
  position: fixed; top: 0; right: 0; height: 100vh; width: min(400px, 100vw); z-index: 100;
  background: var(--ink-2); border-left: 1px solid var(--line); padding: 1.5rem;
  display: flex; flex-direction: column; gap: 1rem;
  transform: translateX(100%); transition: transform .35s cubic-bezier(.2,.8,.2,1);
}
.drawer.open { transform: none; }
header { display: flex; justify-content: space-between; align-items: center; }
h2 { font-family: var(--font-display); font-size: 1.8rem; letter-spacing: .03em; }
.close { background: none; border: none; color: var(--muted); font-size: 1.2rem; }
.wallet { display: grid; grid-template-columns: 1fr 1fr; gap: .6rem; }
.wallet div { background: var(--surface); border-radius: 10px; padding: .7rem .9rem; display: flex; flex-direction: column; }
.wallet small { color: var(--muted); font-size: .75rem; }
.wallet b { font-size: 1.2rem; }
.balance { color: var(--balance); }
.cashback { color: var(--cashback); }
.empty { color: var(--muted); }
ul { list-style: none; display: flex; flex-direction: column; gap: .8rem; overflow-y: auto; flex: 1; }
li { display: flex; justify-content: space-between; align-items: center; padding: .8rem; background: var(--surface); border-radius: 10px; }
li small { display: block; color: var(--muted); font-size: .8rem; margin-top: .2rem; }
.qty { display: flex; align-items: center; gap: .6rem; }
.qty button { width: 28px; height: 28px; border-radius: 50%; border: 1px solid var(--line); background: var(--surface-2); color: var(--white); }
.cb { display: flex; gap: .5rem; align-items: center; color: var(--cashback); font-size: .9rem; margin-bottom: .8rem; }
footer { display: flex; flex-direction: column; gap: .5rem; }
.row { display: flex; justify-content: space-between; color: var(--muted); }
.row.cashback { color: var(--cashback); }
.row.balance { color: var(--balance); }
.row.big { color: var(--white); font-size: 1.15rem; border-top: 1px solid var(--line); padding-top: .6rem; margin-bottom: .5rem; }
.full { width: 100%; }
.receipt { display: flex; flex-direction: column; gap: .7rem; }
.ok { color: var(--balance); font-weight: 600; margin-bottom: .5rem; }
.receipt .btn { margin-top: 1rem; }
</style>
