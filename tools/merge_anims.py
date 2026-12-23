"""Fusionne toutes les animations d'un .glb en une seule (model-viewer n'en joue qu'une).
Usage : python3 merge_anims.py in.glb out.glb"""
import sys
from pygltflib import GLTF2, Animation

g = GLTF2().load(sys.argv[1])
if len(g.animations) > 1:
    merged = Animation(name="Loop", channels=[], samplers=[])
    for a in g.animations:
        off = len(merged.samplers)
        merged.samplers += a.samplers
        for c in a.channels:
            c.sampler += off
            merged.channels.append(c)
    g.animations = [merged]
g.save_binary(sys.argv[2])
print(sys.argv[2], "->", len(g.animations[0].channels) if g.animations else 0, "canaux")
