<script setup>
// Barre de navigation : liens, solde, cashback, connexion et panier.
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuth } from '../stores/auth';
import { useCart } from '../stores/cart';

const auth = useAuth();
const cart = useCart();
const router = useRouter();
const scrolled = ref(false);

const onScroll = () => { scrolled.value = window.scrollY > 40; };
onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }));
onUnmounted(() => window.removeEventListener('scroll', onScroll));

async function logout() {
  await auth.logout();
  router.push('/');
}
const fmt = n => n.toFixed(2) + ' €';
</script>

<template>
  <nav class="nav" :class="{ scrolled }">
    <RouterLink to="/" class="logo">BIC<span>UNIVERSE</span></RouterLink>

    <div class="links">
      <RouterLink to="/#pens">Pens</RouterLink>
      <RouterLink to="/#boosters">Boosters</RouterLink>
      <RouterLink to="/collection">Collection</RouterLink>
      <RouterLink to="/market">Market</RouterLink>
      <RouterLink to="/#premium" class="premium-link">Premium</RouterLink>
      <RouterLink v-if="auth.isAdmin" to="/admin" class="admin-link">Admin</RouterLink>
    </div>

    <div class="actions">
      <template v-if="auth.isLogged">
        <div class="wallet" title="Your balance and cashback">
          <span class="balance">{{ fmt(auth.user.balance) }}</span>
          <span class="sep"></span>
          <span class="cashback">+{{ fmt(auth.user.cashback) }} <small>cashback</small></span>
        </div>
        <span v-if="auth.isPremium" class="tag-premium">PREMIUM</span>
        <button class="btn btn-ghost" @click="logout">Log out</button>
      </template>
      <template v-else>
        <RouterLink to="/login" class="btn btn-ghost">Sign in</RouterLink>
        <RouterLink to="/register" class="btn btn-primary">Sign up</RouterLink>
      </template>

      <button class="cart-btn" @click="cart.open = true" aria-label="Open cart">
        🛒 <span v-if="cart.count" class="badge">{{ cart.count }}</span>
      </button>
    </div>
  </nav>
</template>

<style scoped>
.nav {
  position: fixed; inset: 0 0 auto 0; z-index: 50;
  display: flex; align-items: center; justify-content: space-between;
  padding: 1.1rem 5vw;
  transition: background .3s, padding .3s, box-shadow .3s;
}
.nav.scrolled {
  background: rgb(20 10 24 / .85); backdrop-filter: blur(12px);
  padding: .7rem 5vw; box-shadow: 0 1px 0 var(--line);
}
.logo { font-family: var(--font-display); font-size: 1.6rem; letter-spacing: .04em; color: var(--white); }
.logo span { color: var(--accent); margin-left: .25rem; }
.links { display: flex; gap: 2rem; }
.links a { color: var(--muted); font-weight: 500; }
.links a:hover { color: var(--white); }
.links .premium-link { color: var(--accent); }
.links .admin-link { color: var(--danger); }
.actions { display: flex; align-items: center; gap: .75rem; }
.wallet {
  display: flex; align-items: center; gap: .6rem; padding: .45rem .9rem;
  background: var(--surface); border: 1px solid var(--line); border-radius: 999px; font-weight: 600; font-size: .9rem;
}
.balance { color: var(--balance); }
.cashback { color: var(--cashback); }
.cashback small { font-weight: 500; opacity: .8; }
.sep { width: 1px; height: 14px; background: var(--line); }
.tag-premium { background: var(--accent); color: var(--ink); font-size: .65rem; font-weight: 700; padding: .15rem .45rem; border-radius: 4px; }
.cart-btn { position: relative; background: var(--surface); border: 1px solid var(--line); border-radius: 999px; width: 44px; height: 44px; font-size: 1.1rem; }
.badge { position: absolute; top: -4px; right: -4px; background: var(--accent); color: var(--ink); font-size: .7rem; font-weight: 700; border-radius: 999px; min-width: 20px; height: 20px; display: grid; place-items: center; }
@media (max-width: 860px) { .links, .wallet .cashback, .wallet .sep { display: none; } }
</style>
