<script setup>
// Couverture d'un booster : 3 stylos en éventail + effets de fond selon le thème du pack.
import { computed } from 'vue';

const props = defineProps({
  theme: { type: String, default: 'event' },   // starter | collector | legend | event
  small: { type: Boolean, default: false },     // version miniature (inventaire)
});

// Réglages de chaque thème : couleurs, rayons, étincelles, reflet. Modifie ici pour changer un pack.
const THEMES = {
  starter:   { c1: '#6C8CFF', c2: '#B9A3B5', rays: 0,  sparkles: 0,  shine: false },
  collector: { c1: '#FF7A3D', c2: '#FF4FA0', rays: 18, sparkles: 5,  shine: false },
  legend:    { c1: '#FFC94A', c2: '#FF7A3D', rays: 8,  sparkles: 12, shine: true  },
  event:     { c1: '#FF4FA0', c2: '#8B5CFF', rays: 12, sparkles: 7,  shine: false },
};
const t = computed(() => THEMES[props.theme] || THEMES.event);
const img = computed(() => `/boosters/${THEMES[props.theme] ? props.theme : 'event'}.webp`);

// Positions des étincelles : fixes (pas de hasard) pour que le rendu soit identique à chaque affichage.
const sparks = computed(() => Array.from({ length: t.value.sparkles }, (_, i) => ({
  left: `${(i * 37 + 11) % 90 + 5}%`,
  top: `${(i * 53 + 7) % 80 + 5}%`,
  delay: `${(i * 0.37) % 2.4}s`,
  size: `${6 + (i * 5) % 9}px`,
})));
</script>

<template>
  <div class="cover" :class="[theme, { small }]" :style="{ '--c1': t.c1, '--c2': t.c2, '--rays': t.rays + 's' }">
    <div class="glow"></div>
    <div v-if="t.rays" class="rays"></div>
    <span v-for="(s, i) in sparks" :key="i" class="spark"
          :style="{ left: s.left, top: s.top, animationDelay: s.delay, width: s.size, height: s.size }"></span>
    <img :src="img" alt="" class="pens" draggable="false" />
    <div v-if="t.shine" class="shine"></div>
  </div>
</template>

<style scoped>
.cover { position: relative; width: 100%; height: 100%; overflow: hidden; isolation: isolate; }

/* halo coloré derrière les stylos */
.glow {
  position: absolute; inset: -10%;
  background:
    radial-gradient(circle at 50% 55%, color-mix(in srgb, var(--c1) 70%, transparent), transparent 45%),
    radial-gradient(circle at 30% 80%, color-mix(in srgb, var(--c2) 45%, transparent), transparent 50%),
    radial-gradient(circle at 75% 25%, color-mix(in srgb, var(--c2) 35%, transparent), transparent 45%);
  animation: pulse 3.5s ease-in-out infinite;
}

/* rayons qui tournent */
.rays {
  position: absolute; left: 50%; top: 55%; width: 220%; aspect-ratio: 1; translate: -50% -50%;
  background: repeating-conic-gradient(from 0deg,
    color-mix(in srgb, var(--c1) 35%, transparent) 0deg 6deg, transparent 6deg 20deg);
  mask: radial-gradient(circle, #000 0%, transparent 55%);
  animation: spin var(--rays) linear infinite;
  mix-blend-mode: screen;
}

/* étincelles en losange */
.spark {
  position: absolute; z-index: 2; background: #fff; rotate: 45deg; border-radius: 2px;
  box-shadow: 0 0 10px 2px var(--c1);
  animation: twinkle 2.4s ease-in-out infinite;
}

.pens {
  position: absolute; z-index: 1; left: 50%; bottom: 4%; height: 92%; translate: -50% 0;
  filter: drop-shadow(0 10px 18px rgb(0 0 0 / .55)) drop-shadow(0 0 22px color-mix(in srgb, var(--c1) 55%, transparent));
  transition: scale .35s cubic-bezier(.2, 1.4, .4, 1);
  transform-origin: 50% 100%;
  user-select: none;
}

/* reflet brillant qui traverse (Legend) */
.shine {
  position: absolute; inset: 0; z-index: 3; pointer-events: none;
  background: linear-gradient(105deg, transparent 35%, rgb(255 255 255 / .35) 50%, transparent 65%);
  translate: -120% 0; animation: sweep 3.2s ease-in-out infinite;
}

/* le Legend en rajoute : halo doré plus fort et stylos qui flottent */
.legend .glow { animation-duration: 2s; }
.legend .pens { animation: float 3s ease-in-out infinite; }

/* au survol de la carte, les stylos se lèvent un peu */
:global(.card:hover) .pens { scale: 1.06; }

.small .spark, .small .shine { display: none; }
.small .rays { animation-duration: calc(var(--rays) * 2); }

@keyframes spin { to { rotate: 360deg; } }
@keyframes pulse { 50% { opacity: .65; scale: 1.06; } }
@keyframes twinkle { 0%, 100% { opacity: 0; scale: .3; } 50% { opacity: 1; scale: 1; } }
@keyframes sweep { 60%, 100% { translate: 120% 0; } }
@keyframes float { 50% { translate: -50% -4%; } }

@media (prefers-reduced-motion: reduce) {
  .glow, .rays, .spark, .shine, .pens { animation: none !important; }
}
</style>
