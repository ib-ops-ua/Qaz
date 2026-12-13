# 0003 • Independent verification
Reversing a tiling cannot detect a disagreement about rotations. Search separately using cell enumeration instead of production row masks. This trades extra CPU for an independent witness. New nonrectangular shapes will require enumerating anchors beyond the first hole.
