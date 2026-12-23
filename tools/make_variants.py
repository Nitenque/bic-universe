"""Génère les variantes de stylo à partir de pen.glb en changeant les matériaux.

Usage : python3 make_variants.py chemin/vers/pen.glb dossier_sortie/
"""
import copy, os, sys
from pygltflib import GLTF2

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

# Noms des matériaux du modèle (Blender) -> rôle
BARREL = "End Piece_Baked"      # corps (bleu à l'origine)
TOP    = "Top Part_Baked"       # partie haute + clip (blanc)
RING   = "Central Part_Baked"   # bague noire entre les deux


def lin(hex_color, alpha=1.0):
    """#RRGGBB (sRGB) -> couleur linéaire glTF."""
    out = []
    for i in (1, 3, 5):
        c = int(hex_color[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return out + [alpha]


GOLD = dict(color="#F2C46D", metallic=1.0, roughness=0.22)

# Finitions : couleur, métal, rugosité, + options transmission / iridescence
VARIANTS = {
    "pen-cristal-blue.glb":  {BARREL: dict(color="#1D3FBF", roughness=0.35)},
    "pen-cristal-black.glb": {BARREL: dict(color="#16161A", roughness=0.35)},
    "pen-cristal-red.glb":   {BARREL: dict(color="#C8101C", roughness=0.35)},
    "pen-frost.glb": {
        BARREL: dict(color="#CFEFFF", roughness=0.28, transmission=0.85),
        TOP:    dict(color="#EAF7FF", roughness=0.4),
    },
    "pen-midnight-gold.glb": {
        BARREL: dict(color="#141418", roughness=0.85),
        TOP:    GOLD,
        RING:   GOLD,
    },
    "pen-aurora-holo.glb": {
        BARREL: dict(color="#E8E4F2", metallic=0.6, roughness=0.15, iridescence=True),
        TOP:    dict(color="#F4F2FA", metallic=0.4, roughness=0.2, iridescence=True),
    },
    "pen-golden-relic.glb": {BARREL: GOLD, TOP: GOLD, RING: GOLD},
}


def apply(mat, spec, g):
    pbr = mat.pbrMetallicRoughness
    pbr.baseColorTexture = None            # on remplace l'aplat baké par une couleur
    pbr.baseColorFactor = lin(spec["color"])
    pbr.metallicRoughnessTexture = None
    pbr.metallicFactor = spec.get("metallic", 0.0)
    pbr.roughnessFactor = spec.get("roughness", 0.5)
    ext = dict(mat.extensions or {})
    ext.pop("KHR_materials_specular", None)  # le spéculaire baké fausserait le métal
    if spec.get("transmission"):
        ext["KHR_materials_transmission"] = {"transmissionFactor": spec["transmission"]}
        ext["KHR_materials_volume"] = {"thicknessFactor": 0.002,
                                       "attenuationColor": lin(spec["color"])[:3],
                                       "attenuationDistance": 0.02}
    if spec.get("iridescence"):
        ext["KHR_materials_iridescence"] = {"iridescenceFactor": 1.0, "iridescenceIor": 1.3,
                                            "iridescenceThicknessMinimum": 200,
                                            "iridescenceThicknessMaximum": 600}
    mat.extensions = ext
    for name in ext:
        if name not in g.extensionsUsed:
            g.extensionsUsed.append(name)


base = GLTF2().load(SRC)
for filename, parts in VARIANTS.items():
    g = copy.deepcopy(base)
    for mat in g.materials:
        if mat.name in parts:
            apply(mat, parts[mat.name], g)
    g.save_binary(os.path.join(OUT, filename))
    print("ok", filename)
