<script setup>
// Formulaire de connexion / inscription.
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useAuth } from '../stores/auth';

const props = defineProps({ mode: { type: String, default: 'login' } });
const auth = useAuth();
const router = useRouter();

const firstName = ref('');
const email = ref('');
const password = ref('');
const error = ref('');
const loading = ref(false);
const isLogin = computed(() => props.mode === 'login');

async function submit() {
  error.value = '';
  loading.value = true;
  try {
    if (isLogin.value) await auth.login(email.value, password.value);
    else await auth.register(firstName.value, email.value, password.value);
    router.push('/');
  } catch (e) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <section class="auth">
    <form class="panel" @submit.prevent="submit">
      <h1>{{ isLogin ? 'Welcome back' : 'Join the universe' }}</h1>
      <p class="sub">{{ isLogin ? 'Sign in to access your collection and orders.' : 'Create an account to buy, collect and earn cashback.' }}</p>

      <label v-if="!isLogin">First name
        <input v-model="firstName" type="text" autocomplete="given-name" />
      </label>
      <label>Email
        <input v-model="email" type="email" required autocomplete="email" />
      </label>
      <label>Password
        <input v-model="password" type="password" required minlength="8"
               :autocomplete="isLogin ? 'current-password' : 'new-password'" />
      </label>

      <p v-if="error" class="error">{{ error }}</p>

      <button class="btn btn-primary btn-lg" :disabled="loading">
        {{ loading ? '…' : isLogin ? 'Sign in' : 'Create account' }}
      </button>

      <p class="switch">
        <template v-if="isLogin">No account yet? <RouterLink to="/register">Sign up</RouterLink></template>
        <template v-else>Already a member? <RouterLink to="/login">Sign in</RouterLink></template>
      </p>
    </form>
  </section>
</template>

<style scoped>
.auth { min-height: 100vh; display: grid; place-items: center; padding: 7rem 1rem 2rem; }
.panel {
  width: min(420px, 100%); background: var(--surface); border: 1px solid var(--line);
  border-radius: var(--radius); padding: 2.2rem; display: flex; flex-direction: column; gap: 1rem;
}
h1 { font-family: var(--font-display); font-size: 2.4rem; letter-spacing: .02em; }
.sub { color: var(--muted); margin-top: -.5rem; }
label { display: flex; flex-direction: column; gap: .4rem; font-size: .85rem; color: var(--muted); }
input {
  background: var(--ink); border: 1px solid var(--line); border-radius: 10px;
  padding: .8rem 1rem; color: var(--white); font: inherit;
}
input:focus { outline: none; border-color: var(--primary); box-shadow: 0 0 0 3px rgb(255 79 160 / .25); }
.switch { text-align: center; color: var(--muted); font-size: .9rem; }
.switch a { color: var(--accent); }
</style>
