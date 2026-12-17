"""Build the selected Fraunces face from the Google Fonts variable TTF."""
from pathlib import Path
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

font = instantiateVariableFont(
    TTFont(sys.argv[1], recalcTimestamp=False),
    {"opsz": 72, "wght": 900, "SOFT": 40, "WONK": 1},
)
chars = "0123456789+-.,/×AJKQ"
options = subset.Options()
options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14, 16, 17]
options.layout_features = []
selection = subset.Subsetter(options=options)
selection.populate(text=chars)
selection.subset(font)
assert all(ord(c) in font.getBestCmap() for c in chars)
font.flavor = "woff2"
font.save(Path(__file__).resolve().parents[1] / "dist/fonts/Fraunces-Black.woff2")
