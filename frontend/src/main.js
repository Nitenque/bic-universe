// Démarrage de l'application Vue (Pinia, routeur, model-viewer, styles).
import { createApp } from 'vue';
import { createPinia } from 'pinia';
import '@google/model-viewer';
import App from './App.vue';
import router from './router';
import './style.css';

createApp(App).use(createPinia()).use(router).mount('#app');
