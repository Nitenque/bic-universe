// Routes de la SPA.
import { createRouter, createWebHistory } from 'vue-router';
import HomeView from './views/HomeView.vue';
import AuthView from './views/AuthView.vue';
import AdminView from './views/AdminView.vue';
import CollectionView from './views/CollectionView.vue';
import MarketView from './views/MarketView.vue';

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: HomeView },
    { path: '/login', component: AuthView, props: { mode: 'login' } },
    { path: '/register', component: AuthView, props: { mode: 'register' } },
    { path: '/collection', component: CollectionView },
    { path: '/market', component: MarketView },
    { path: '/admin', component: AdminView },
  ],
  scrollBehavior(to) {
    if (to.hash) return { el: to.hash, behavior: 'smooth' };
    return { top: 0 };
  },
});
