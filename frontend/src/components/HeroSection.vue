<script setup>
// Header : titre, description et grand stylo 3D qui tourne selon le scroll (immobile sinon).
import { ref, onMounted, onUnmounted } from 'vue';
import { PEN, penProps } from '../pen3d';

const viewer = ref(null);

function onScroll() {
  if (!viewer.value) return;
  const angle = window.scrollY * PEN.spinPerPx;
  viewer.value.cameraOrbit = `${angle}deg 90deg ${PEN.distance}`;
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
});
onUnmounted(() => window.removeEventListener('scroll', onScroll));
</script>

<template>
  <header class="hero">
    <div class="hero-text">
      <p class="eyebrow">The collectible pen universe</p>
      <h1 class="title">BIC<br /><span>UNIVERSE</span></h1>
      <p class="desc">
        Discover the legendary ballpoint like never before. Collect rare editions,
        open boosters to hunt for legendary pens, and build the collection of your dreams.
      </p>
      <div class="cta">
        <RouterLink to="/#pens" class="btn btn-primary btn-lg">Shop pens</RouterLink>
        <RouterLink to="/collection" class="btn btn-ghost btn-lg">See the collection</RouterLink>
      </div>
    </div>

    <div class="hero-stage">
      <div class="pen-layer">
        <div class="glow"></div>
        <model-viewer
        ref="viewer"
        src="/pen.glb"
        alt="3D pen"
        v-bind="penProps"
        :camera-orbit="`0deg 90deg ${PEN.distance}`"
        interpolation-decay="120"
        disable-zoom
        disable-pan
        disable-tap
        interaction-prompt="none"
        ></model-viewer>
      </div>
    </div>
  </header>
</template>

<style scoped>
.hero {
  position: relative; min-height: 100vh; overflow-x: clip;
  display: grid; grid-template-columns: 1.1fr 1fr; align-items: center;
  padding: 7rem 5vw 4rem; gap: 2rem;
}
.hero-text { position: relative; z-index: 2; }
.eyebrow { color: var(--accent); text-transform: uppercase; letter-spacing: .25em; font-weight: 600; font-size: .8rem; margin-bottom: 1rem; }
.title {
  font-family: var(--font-display); line-height: .9; letter-spacing: .01em;
  font-size: clamp(4rem, 11vw, 9.5rem); color: var(--white);
}
.title span { background: var(--sunset); -webkit-background-clip: text; background-clip: text; color: transparent; }
.desc { color: var(--muted); max-width: 32rem; font-size: 1.1rem; line-height: 1.6; margin: 1.5rem 0 2rem; }
.cta { display: flex; gap: 1rem; flex-wrap: wrap; }

.hero-stage { height: 85vh; }
.pen-layer {
  --spill: 35vh;
  position: absolute; top: 0; right: 0; width: 45vw; height: calc(100% + var(--spill));
  z-index: 40; pointer-events: none;
}
.glow {
  position: absolute; inset: 10% 5%; border-radius: 50%;
  background: radial-gradient(closest-side, rgb(255 79 160 / .35), rgb(255 122 61 / .15) 60%, transparent);
  filter: blur(30px); pointer-events: none;
}
.pen-layer model-viewer {
  position: relative; width: 100%; height: 100%;
  --poster-color: transparent; pointer-events: none;
}

@media (max-width: 860px) {
  .hero { grid-template-columns: 1fr; text-align: center; }
  .desc { margin-inline: auto; } .cta { justify-content: center; }
  .hero-stage { height: 55vh; order: -1; position: relative; }
  .pen-layer { position: absolute; inset: 0; width: auto; height: auto; }
}
</style>