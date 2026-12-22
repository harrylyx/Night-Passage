"""Pass the folder with the original SC OTFs to rebuild, or --check to audit the bundled subsets."""
from pathlib import Path
import sys
from fontTools import subset
from fontTools.ttLib import TTFont

dist = Path(__file__).resolve().parents[2] / "godot"
text = "".join(f.read_text(encoding="utf-8") for f in dist.iterdir() if f.suffix in {".gd", ".txt"})
# Include symbols outside the CJK ranges, including suits from the rule bundles.
chars = sorted({c for c in text if not c.isspace()} | set(map(chr, range(32, 127))))

def check(font, name):
    cmap = font.getBestCmap()
    missing = [f"{c} U+{ord(c):04X}" for c in chars if ord(c) not in cmap]
    if missing:
        raise SystemExit(f"{name} missing glyphs: {', '.join(missing)}")

for weight in ("SemiBold", "Heavy"):
    if sys.argv[1] == "--check":
        check(TTFont(dist / "fonts" / f"NightPassageSong-{weight}.otf"), weight)
        print(weight, len(chars), "characters covered")
        continue
    font = TTFont(Path(sys.argv[1]) / f"SourceHanSerifSC-{weight}.otf", recalcTimestamp=False)
    options = subset.Options()
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.layout_features = []
    selection = subset.Subsetter(options=options)
    selection.populate(text="".join(chars))
    selection.subset(font)
    check(font, weight)
    # Give the modified fonts their own family and PostScript names.
    family = "Night Passage Song"
    full, ps = family + " " + weight, "NightPassageSong-" + weight
    names = font["name"]
    for key, val in [(1, family), (2, weight), (3, ps), (4, full), (6, ps)]:
        names.removeNames(nameID=key)
        names.setName(val, key, 3, 1, 1033)
    cff = font["CFF "].cff
    top = cff.topDictIndex[0]
    cff.fontNames[0] = ps
    top.FamilyName, top.FullName = family, full
    for i, fd in enumerate(top.FDArray):
        fd.FontName = ps + "-" + str(i)
    font.save(dist / "fonts" / f"{ps}.otf")
    print(weight, len(chars), "characters")
