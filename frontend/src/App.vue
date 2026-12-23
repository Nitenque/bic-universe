<script setup>
// Structure générale : navigation, page courante, footer et panier.
import { onMounted } from 'vue';
import AppNav from './components/AppNav.vue';
import AppFooter from './components/AppFooter.vue';
import CartDrawer from './components/CartDrawer.vue';
import { useAuth } from './stores/auth';

const auth = useAuth();
onMounted(() => auth.fetchMe());
</script>

<template>
  <AppNav />
  <main><RouterView /></main>
  <AppFooter />
  <CartDrawer />
</template>
