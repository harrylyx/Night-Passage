extends RefCounted

const MATERIALS="""<defs>
<linearGradient id="brass" x1=".1" x2=".84" y2="1"><stop stop-color="#f6a849"/><stop offset=".26" stop-color="#fff6bb"/><stop offset=".58" stop-color="#e59842"/><stop offset=".79" stop-color="#a75735"/><stop offset="1" stop-color="#ffce73"/></linearGradient>
<linearGradient id="rim" x1="0" x2=".84" y2="1"><stop stop-color="#f9fffc"/><stop offset=".45" stop-color="#a4c7d4"/><stop offset=".52" stop-color="#f2f6df"/><stop offset="1" stop-color="#547896"/></linearGradient>
<linearGradient id="shell" x1=".2" x2=".7" y2="1"><stop stop-color="#b8eff7"/><stop offset=".5" stop-color="#548ac5"/><stop offset="1" stop-color="#39347c"/></linearGradient>
<linearGradient id="red" x2=".9" y2=".2"><stop stop-color="#852538"/><stop offset=".4" stop-color="#fc7661"/><stop offset="1" stop-color="#911f39"/></linearGradient>
<radialGradient id="pearl" cx=".35" cy=".25" r=".76"><stop stop-color="#fff"/><stop offset=".42" stop-color="#fbf6e6"/><stop offset=".77" stop-color="#cfb2d2"/><stop offset="1" stop-color="#6288b7"/></radialGradient>
<radialGradient id="lit"><stop stop-color="#ffeb8a"/><stop offset=".58" stop-color="#fb7230"/><stop offset="1" stop-color="#8a2429"/></radialGradient>
<linearGradient id="oak" x1=".1" x2=".83" y2="1"><stop stop-color="#ffe0a1"/><stop offset=".38" stop-color="#da8951"/><stop offset=".7" stop-color="#87422e"/><stop offset="1" stop-color="#502132"/></linearGradient>
<linearGradient id="vellum" x1=".2" x2=".67" y2="1"><stop stop-color="#fffef0"/><stop offset=".5" stop-color="#ffdf9c"/><stop offset="1" stop-color="#b97443"/></linearGradient>
<linearGradient id="sea" x2=".52" y2="1"><stop stop-color="#c2fff9"/><stop offset=".34" stop-color="#33dfcf"/><stop offset=".68" stop-color="#1a90a8"/><stop offset="1" stop-color="#124274"/></linearGradient>
<linearGradient id="violet" x1=".15" x2=".8" y2="1"><stop stop-color="#f9ecff"/><stop offset=".35" stop-color="#e399ff"/><stop offset=".62" stop-color="#8851c0"/><stop offset="1" stop-color="#422560"/></linearGradient>
<linearGradient id="iron" x2=".5" y2="1"><stop stop-color="#819bb9"/><stop offset=".44" stop-color="#354464"/><stop offset="1" stop-color="#101c30"/></linearGradient>
<radialGradient id="grade" cx=".48" cy=".39"><stop stop-color="@shade"/><stop offset="1" stop-color="@deep"/></radialGradient>
<linearGradient id="trim" x1=".19" x2=".75" y2="1"><stop stop-color="@light"/><stop offset=".24" stop-color="@tone"/><stop offset=".52" stop-color="@shade"/><stop offset=".76" stop-color="@tone"/><stop offset="1" stop-color="@light"/></linearGradient>
</defs>"""

# One palette, silhouette and count per grade. Always use the rule's quality,
# including in the atlas, when an item is owned or when the shop is sold out.
const TONES = [Color("b0bfc7"),Color("4dd5ff"),Color("df91ff"),Color("ffcb56")]
const LIGHTS = ["#d8e1e3","#c6fbff","#fff0ff","#fff9bf"]
const SHADES = ["#3c5261","#076ac0","#8a37ce","#dc7615"]
const DEEPS = ["#152634","#09264c","#321657","#693012"]
const CRESTS = [
	# Brushed steel, smooth circular rim.
	"""<circle cx="48" cy="42" r="34" fill="url(#grade)" stroke="#708897" stroke-width="2"/>
	<path d="M23 19Q43 0 67 14" fill="none" stroke="@tone" stroke-width="2"/>""",
	# A cut sea-glass diamond, two bright shoulders.
	"""<path fill="url(#grade)" stroke="url(#trim)" stroke-width="4" d="M48 5L89 42 48 74 7 42Z"/>
	<path fill="@tone" d="M4 42L18 27 13 42 18 56ZM92 42L78 27 83 42 78 56Z"/>
	<path fill="@light" d="M4 42L18 27 13 42ZM92 42L78 27 83 42Z"/>""",
	# Faceted amethyst with two pairs of crystal blades.
	"""<path fill="url(#grade)" stroke="url(#trim)" stroke-width="4" d="M48 5L80 21V61L48 74 16 61V21Z"/>
	<path fill="url(#trim)" stroke="@tone" stroke-width="1.6" d="M17 56L4 17 20 31 24 47ZM79 56L92 17 76 31 72 47ZM22 67L6 48 19 52ZM74 67L90 48 77 52Z"/>
	<path fill="@light" d="M4 17L20 31 15 35ZM92 17L76 31 81 35ZM48 3L54 11 48 18 42 11Z"/>""",
	# A gilt solar crown and layered wings. The glints belong to this tier only.
	"""<path fill="url(#grade)" stroke="#ffb638" stroke-width="4" d="M16 31Q48 2 80 31L75 60 48 74 21 60Z"/>
	<path fill="url(#trim)" stroke="#ffdc82" stroke-width="1.6" d="M26 21L19 6 38 15 48 3 58 15 77 6 70 21 48 17Z"/>
	<path fill="url(#trim)" stroke="#ffbf45" stroke-width="1.3" d="M21 34L3 22 9 42 17 47 6 44 15 59 23 61 14 62 33 71 24 55ZM75 34L93 22 87 42 79 47 90 44 81 59 73 61 82 62 63 71 72 55Z"/>
	<path fill="@light" d="M3 22L21 34 22 40ZM93 22L75 34 74 40ZM48 3L53 13 48 17 43 13Z"/>
	<path fill="#fff8cd" d="M12 6L14 12 20 14 14 16 12 22 10 16 4 14 10 12ZM84 6L86 12 92 14 86 16 84 22 82 16 76 14 82 12Z"/>"""
]

static func compose(art: String, tier: int) -> String:
	var layer = ""
	var transform = "translate(8 8) scale(1.25)"
	if tier >= 0:
		layer = CRESTS[tier]
		transform = "translate(14 8) scale(1.0625)"
	# A sealed crate is a neutral action, not an epic treasure guaranteed inside.
	var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 96 96">'
	svg += MATERIALS + '<g stroke-linecap="round" stroke-linejoin="round">' + layer
	svg += '<g transform="' + transform + '">' + art + '</g>'
	if tier >= 0:
		for i in tier+1:
			var x = 48 + (2*i-tier)*9
			svg += '<path transform="translate(%d 84)" d="M0 -7L6 0 0 7 -6 0Z" stroke="#051524" stroke-width="2.5" fill="@tone"/>'%x
	var q = maxi(0,tier)
	return (svg + '</g></svg>').replace("@tone","#"+TONES[q].to_html(false)).replace("@light",LIGHTS[q]).replace("@shade",SHADES[q]).replace("@deep",DEEPS[q])
