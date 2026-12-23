<script setup>
// Accueil : header, événements, boutique et boosters à ouvrir.
import { onMounted, watch } from 'vue';
import HeroSection from '../components/HeroSection.vue';
import ProductCard from '../components/ProductCard.vue';
import BoosterInventory from '../components/BoosterInventory.vue';
import EventsBanner from '../components/EventsBanner.vue';
import PremiumSection from '../components/PremiumSection.vue';
import { useShop } from '../stores/shop';
import { useAuth } from '../stores/auth';

const shop = useShop();
const auth = useAuth();

onMounted(() => shop.loadCatalog());
watch(() => auth.user?.id, id => { id ? shop.loadInventory() : (shop.inventory = []); }, { immediate: true });
</script>

<template>
  <HeroSection />

  <EventsBanner />

  <section id="pens" class="section">
    <div class="section-head">
      <p class="eyebrow">The shop</p>
      <h2 class="section-title">Standard pens</h2>
      <p class="section-sub">The classics and a few special editions, ready to ship.</p>
    </div>
    <p v-if="shop.error" class="error">{{ shop.error }}</p>
    <div class="grid">
      <ProductCard v-for="p in shop.pens" :key="p.id" :product="p" type="pen" />
    </div>
  </section>

  <section id="boosters" class="section">
    <div class="section-head">
      <p class="eyebrow">Try your luck</p>
      <h2 class="section-title">Boosters</h2>
      <p class="section-sub">Each booster hides one random pen. Some editions can only be found here.</p>
    </div>
    <div class="grid">
      <ProductCard v-for="b in shop.boosters" :key="b.id" :product="b" type="booster" />
    </div>
  </section>

  <BoosterInventory />

  <PremiumSection />
</template>
