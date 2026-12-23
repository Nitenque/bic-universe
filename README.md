# BIC Universe — maquette v0.1

```
bic-universe/
├── database/schema.sql      → tables MySQL + données de démo
├── backend/                 → serveur Node.js (Express) = l'API
│   ├── server.js            → point d'entrée, sessions/cookies
│   ├── db.js                → connexion MySQL
│   ├── middleware/auth.js   → requireAuth / requireRole
│   └── routes/ auth.js, shop.js
└── frontend/                → SPA Vue 3 (Vite)
    ├── public/pen.glb       → ⚠️ COPIE TON pen.glb ICI
    └── src/
        ├── main.js, App.vue, router.js, api.js, style.css (palette)
        ├── stores/ auth.js, cart.js       (Pinia)
        ├── components/ AppNav, HeroSection, ProductCard, CartDrawer, AppFooter
        └── views/ HomeView, AuthView
```

## Lancer

1. **Base** : `mysql -u root -p < database/schema.sql`
2. **API** :
   ```
   cd backend
   cp .env.example .env      # puis mets ton mot de passe MySQL
   npm install
   npm run dev               # → http://localhost:3000
   ```
3. **Front** (autre terminal) :
   ```
   cd frontend
   npm install
   npm run dev               # → http://localhost:5173
   ```

Oui : c'est **ton ordi qui fait tourner Node** (le serveur) pendant le dev. Deux terminaux = deux programmes : Vite (le front) et Node (l'API).

## Routes API actuelles
| Méthode | Route | Rôle |
|---|---|---|
| POST | /api/auth/register | inscription (hash bcrypt + session) |
| POST | /api/auth/login | connexion |
| POST | /api/auth/logout | déconnexion |
| GET | /api/auth/me | utilisateur connecté |
| GET | /api/pens | stylos standards |
| GET | /api/boosters | boosters + probabilités |

## Modifier l'animation du header
Tout est dans le bloc `ANIM` en haut de `src/components/HeroSection.vue`.
