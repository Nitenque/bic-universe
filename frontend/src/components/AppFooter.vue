<template>
  <footer class="footer">
    <div class="cols">
      <div>
        <p class="logo">BIC<span>UNIVERSE</span></p>
        <p class="muted">Collect, open and own the most iconic pens ever made.</p>
      </div>
      <div>
        <h4>Shop</h4>
        <RouterLink to="/#pens">Standard pens</RouterLink>
        <RouterLink to="/#boosters">Boosters</RouterLink>
      </div>
      <div>
        <h4>Account</h4>
        <RouterLink to="/login">Sign in</RouterLink>
        <RouterLink to="/register">Create account</RouterLink>
      </div>
      <div>
        <h4>Project</h4>
        <span class="muted">Vue.js · Node.js · MySQL</span>
        <span class="muted">Student project — not affiliated with BIC®</span>
      </div>
    </div>
    <p class="copy">© 2026 BIC Universe</p>
  </footer>
</template>

<style scoped>
.footer { border-top: 1px solid var(--line); background: var(--ink-2); padding: 4rem 5vw 2rem; margin-top: 6rem; }
.cols { display: grid; grid-template-columns: 2fr 1fr 1fr 1.5fr; gap: 2rem; }
.cols > div { display: flex; flex-direction: column; gap: .5rem; }
.logo { font-family: var(--font-display); font-size: 2rem; letter-spacing: .04em; }
.logo span { color: var(--accent); margin-left: .25rem; }
h4 { color: var(--white); font-size: .85rem; text-transform: uppercase; letter-spacing: .15em; margin-bottom: .4rem; }
a { color: var(--muted); } a:hover { color: var(--accent); }
.muted { color: var(--muted); font-size: .9rem; }
.copy { color: var(--muted); font-size: .8rem; margin-top: 3rem; text-align: center; }
@media (max-width: 760px) { .cols { grid-template-columns: 1fr 1fr; } }
</style>
