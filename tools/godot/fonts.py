"""Build the two OFL Chinese subsets using fonttools. Pass the folder containing the original SC OTFs."""
from pathlib import Path
import re
import sys
from fontTools import subset
from fontTools.ttLib import TTFont

dist = Path(__file__).resolve().parents[2] / "godot"
text = "".join(f.read_text() for f in dist.iterdir() if f.suffix in {".gd", ".txt"})
chars = sorted(set(re.findall(r"[\u3000-\u303f\u3400-\u9fff\uff01-\uff60]", text)) | set(map(chr, range(32, 127))) | set("·×›"))
for weight in ("SemiBold", "Heavy"):
    font = TTFont(Path(sys.argv[1]) / f"SourceHanSerifSC-{weight}.otf", recalcTimestamp=False)
    options = subset.Options()
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.layout_features = []
    selection = subset.Subsetter(options=options)
    selection.populate(text="".join(chars))
    selection.subset(font)
    assert all(ord(c) in font.getBestCmap() for c in chars)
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
