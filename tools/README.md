# Outils de génération des stylos

Prérequis : `pip install bpy pygltflib` et `npm i -g @gltf-transform/cli`

1. `python3 make_variants.py pen_original.glb sortie/` : couleurs et finitions de base
2. `python3 ornaments.py relic sortie/pen-golden-relic.glb orn/pen-golden-relic.glb` : ornements et animation
   (styles : frost = Rare, midnight / aurora = Epic, relic = Legendary)
3. `python3 merge_anims.py orn/x.glb orn/x.glb` : regroupe les animations en une seule boucle
4. `gltf-transform optimize orn/x.glb ../frontend/public/x.glb --compress draco --texture-compress webp --texture-size 512 --simplify false`

Attention : lance les étapes 1 et 2 sur le pen.glb d'origine NON compressé (le Blender en Python ne lit pas le Draco).
