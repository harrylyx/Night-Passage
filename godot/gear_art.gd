extends RefCounted

# The illustration layer uses a 64-unit square. Names refer to shared materials
# in trinkets.gd. The silhouette identifies the item independently of quality.
const FIRST_PORT = {
"hook":"""<g transform="rotate(24,32,32)">
<path d="M39 19V41C39 56 19 56 17 43l-5-8c-4 28 33 31 33 6V19Z" fill="url(#rim)" stroke="#719aa7"/>
<path d="M12 36Q9 56 28 56M40 22V42Q40 52 30 53" fill="none" stroke="#e2ebde" stroke-width="1.5"/>
<path d="M11 42l4-16 5 15-5-5Z" fill="url(#rim)" stroke="#e6fffa"/>
<circle cx="42" cy="12" r="6" stroke="#d59a54" stroke-width="5" fill="none"/>
<circle cx="42" cy="12" r="7.5" stroke="#ffe6a7" stroke-width="1.6" fill="none"/>
<path d="M38 22C32 18 27 21 21 14L15 10Q20 23 34 25L19 25Q29 33 39 26Z" fill="url(#red)" stroke="#f29a68"/>
<path d="M35 19h14v12H35Z" fill="url(#brass)" stroke="#9d5e32"/>
<path d="M36 20h12m-12 4h12m-12 4h12" stroke="#ffdf8e" stroke-width="2"/></g>""",
"pearl":"""<path d="M13 44Q-2 31 9 24Q6 15 16 15Q19 6 26 10Q32 3 39 10Q49 7 51 17Q61 18 57 26Q67 33 52 44Z" fill="url(#shell)" stroke="#8bcfea" stroke-width="2"/>
<path d="M10 23l17 18-11-26 15 24-5-29 7 28 6-28-3 29 14-23-10 26 16-16-8 17" fill="#335485" stroke="#95e2f4" stroke-width="1.2"/>
<path d="M6 38Q32 27 58 38Q38 65 6 38Z" fill="#28335a" stroke="#e9d1aa" stroke-width="2"/>
<circle cx="32" cy="33" r="13.5" fill="url(#pearl)" stroke="#ffe8cc"/>
<circle cx="28" cy="28" r="3.8" fill="#fff"/>
<path d="M5 37Q30 53 59 37L48 52Q31 65 16 52Z" fill="url(#shell)" stroke="#739ac9" stroke-width="1.6"/>
<path d="M7 38Q30 52 57 38" fill="none" stroke="#fff3cd" stroke-width="2"/>
<path d="M18 44l7 11 1-9 6 11 5-10 1 9 8-12" fill="#80bbdf"/>""",
"flare":"""<g transform="rotate(35,32,32)"><path d="M28 46v12" stroke="#f6b75f" stroke-width="4"/><path d="M36 45q6 2 4 7" stroke="#ffd360" stroke-width="2.4" fill="none"/>
<path d="M22 23h20v24H22Z" fill="url(#red)" stroke="#64202e"/>
<path d="M23 26h18m-18 18h18" stroke="#ffcf74" stroke-width="3"/>
<path d="M32 4l15 19H17Z" stroke="#f7b765" stroke-width="1.5" fill="#a8394b"/>
<path d="M32 5L19 22H32Z" fill="#ff935c"/>
<path d="M32 29l2 4 5 2-5 2-2 4-2-4-5-2 5-2Z" fill="#ffed9b"/></g>
<path d="M18 7v7m-9-3 5 6m-9 5h7m39 16 6-3m-12 9 6 5m-11 0 1 7m-27-3-5 5" stroke="#ffd084" stroke-width="2.8"/>
<path d="M14 26l2 5 6 2-6 2-2 5-2-5-5-2 5-2ZM51 23l2 4 5 1-5 2-2 5-1-5-4-2 4-1Z" fill="#ffe3ad"/>""",
"harpoon":"""<g transform="rotate(41,32,32)">
<path d="M29 20h6v44h-6Z" fill="url(#brass)"/>
<path d="M32-5L15 27l13-5v8l4-3 4 3v-8l13 5Z" fill="url(#rim)" stroke="#f8f2d9"/>
<path d="M32-3v29l4 3v-9l10 5Z" fill="#486780"/>
<path d="M31 5L22 21l9-3Z" fill="#fffce4"/>
<path d="M27 30h10v11H27Z" fill="#783631"/>
<path d="M27 31h10m-10 4h10m-10 4h10m-12 19h14" stroke="#ffcc7b" stroke-width="2.4"/>
<path d="M34 40q9 3 6 11l4-2 6 1q-9 9-13-4" fill="url(#red)"/></g>""",
"furnace":"""<path d="M16 22V8h12v12h10V6h10v16l7 9v22H9V31Z" fill="url(#rim)" stroke="#5c7691"/>
<path d="M14 9h16m6-3h14m-39 23h42M6 53h52" stroke="#f6c679" stroke-width="4"/>
<path d="M14 49V37Q32 10 50 37V49Z" fill="#2d1d30" stroke="#995438" stroke-width="3"/>
<path d="M18 48V38q13-21 28 0v10Z" fill="url(#lit)"/>
<path d="M23 44Q20 38 29 32L28 38Q36 32 33 24Q48 39 40 44Q30 51 23 44Z" fill="#ff9541"/>
<path d="M26 45Q36 38 33 34Q44 45 32 46Z" fill="#fff7a0"/><path d="M11 57h42" stroke="#99663d" stroke-width="4"/>""",
"encore":"""<g transform="rotate(-25 32 32)">
<path d="M7 27h17Q43 26 50 10v39Q39 32 23 33H7Z" fill="url(#brass)" stroke="#ffdb83"/>
<ellipse cx="51" cy="29" rx="7" ry="21" fill="#8f4936" stroke="#ffd98a" stroke-width="2.5"/>
<ellipse cx="51" cy="29" rx="3" ry="13" fill="#492639"/>
<path d="M26 30C2 30 11 51 24 49H34Q46 46 32 33" fill="none" stroke="#ebac58" stroke-width="6"/>
<path d="M26 28C0 28 13 48 24 47H34" fill="none" stroke="#fff3aa" stroke-width="1.6"/>
<path d="M21 23h12v14H21Z" fill="url(#red)"/>
<path d="M6 23v13m16-13v14m11-14v14" stroke="#ffdf93" stroke-width="3"/></g>"""}

# The dark bevel separates the subject from the metalwork behind it.
const DARK = "#102337"
const WARM = "#ffe59c"
const WHITE = "#fffcec"
const AQUA = "#a8faff"

static func paint(s):
	return s if s.begins_with("#") or s=="none" else "url(#"+s+")"

static func shape(d,fill,edge=DARK,weight=1.8):
	return '<path d="%s" fill="%s" stroke="%s" stroke-width="%s"/>'%[d,paint(fill),paint(edge),weight]

static func line(d,ink=WHITE,weight=2):
	return shape(d,"none",ink,weight)

static func oval(x,y,r,fill,ry=0,edge=DARK,weight=1.6):
	return '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="%s" stroke="%s" stroke-width="%s"/>'%[x,y,r,ry if ry else r,paint(fill),paint(edge),weight]

static func pose(transform,art):
	return '<g transform="'+transform+'">'+art+'</g>'

static func star(x,y,r=8,fill="brass"):
	return pose("translate(%s %s) scale(%s)"%[x,y,r/10.0],
		shape("M0 -11L3 -3 10 0 3 3 0 11 -3 3 -10 0 -3 -3Z",fill,WARM,1)+shape("M0 -10V0H-9L-3 -3Z",WHITE,"none"))

static func ribbon(d,ink="brass",weight=7):
	return line(d,DARK,weight+3)+line(d,ink,weight)

static func mirror(art):
	return art+pose("translate(64 0) scale(-1 1)",art)

static func fan(art,count):
	var result=""
	for i in count:result+=pose("rotate(%s 32 32)"%(360.0*i/count),art)
	return result

static func fish(tint):
	return (
		shape("M5 32Q19 8 44 29L57 19 54 32 57 45 44 35Q18 55 5 32Z",tint) +
		shape("M21 21L32 14 37 24ZM26 36L39 47 35 36Z","brass") +
		line("M20 24Q28 32 20 40",WHITE,1.7) +
		oval(14,30,3,DARK,0,WHITE,1.2) +
		line("M26 26Q33 25 40 29",WHITE)
	)

static func book(cover):
	return (
		shape("M11 11Q13 6 20 6H52V52H13Q7 52 11 45Z",cover) +
		shape("M16 45H54Q49 51 54 57H16C7 57 7 45 16 45Z","vellum") +
		line("M19 8V43M11 17H18M11 34H18",WARM,2.7) +
		line("M17 51H49","#aa6543",1.6) +
		shape("M36 50H44V61L40 58 36 61Z","red")
	)

static func parchment():
	return (
		shape("M7 8Q16 12 25 7L42 11 57 7 54 29 58 54 40 57 25 52 6 57 10 36Z","vellum") +
		line("M25 9L21 37 25 51M41 13L45 39 40 55","#bb7444",1.5) +
		line("M11 13L10 23M52 43V51L43 53",WHITE,2.4)
	)

static func page_pair(ink):
	return (
		shape("M5 12Q19 7 32 15Q44 7 59 12V52Q44 47 32 55Q19 47 5 52Z",ink) +
		line("M32 15V54",DARK,3) +
		line("M9 17Q20 14 28 19M36 19Q46 14 55 17",WARM,2)
	)

static func spar():
	return line("M31 6V48",DARK,6)+line("M31 6V48","brass",3.6)+shape("M31 5L48 10 31 14Z","red")

static func hull():
	return (
		shape("M4 42L57 40 50 53 39 58 16 56Z","oak") +
		line("M7 44L56 42",WARM,3) +
		line("M17 50H22M28 50H33M39 49H44",DARK,3) +
		line("M9 58Q19 62 33 58T58 56",AQUA,2.4)
	)

static func post():
	return (
		shape("M24 20H40L46 55H17ZM21 13H43V22H21Z","rim") +
		shape("M26 25H39L42 34H22ZM21 41H43L44 49H19Z","red") +
		shape("M17 13L32 3 47 13ZM26 55V48Q32 41 38 48V55Z","iron") +
		line("M26 18H38","#ffde72",5) +
		line("M9 56H54","brass",5)
	)

static func barrel(tone):
	return (
		shape("M15 11Q4 32 15 54Q32 62 49 54Q60 32 49 11Z",tone) +
		line("M23 14Q18 32 23 55M40 14Q45 32 40 55","#562c2a",2) +
		oval(32,11,17,"oak",6) +
		line("M12 21Q32 28 52 21M12 43Q32 50 52 43",DARK,7) +
		line("M12 21Q32 28 52 21M12 43Q32 50 52 43","rim",4)
	)

static func bell():
	return (
		oval(32,11,5,"none",0,"brass",4) +
		oval(32,48,7,"brass") +
		shape("M9 47C23 35 10 15 32 14C54 15 41 35 55 47L52 50H12Z","brass") +
		line("M27 20Q21 23 21 34M15 44H49",WHITE,2.6) +
		line("M19 38H45","#a84b36",3)
	)

static func link():
	return '<rect x="22" y="13" width="20" height="38" rx="10" fill="none" stroke="#122435" stroke-width="10"/><rect x="22" y="13" width="20" height="38" rx="10" fill="none" stroke="url(#rim)" stroke-width="6"/>'+line("M24 23V35M29 16H35",WHITE,1.8)

static func mask(tone):
	return (
		shape("M5 13L20 17 32 24 44 17 59 13 55 33Q49 48 39 43L32 50 25 43Q15 48 9 33Z",tone) +
		mirror(shape("M12 25Q23 22 28 34Q16 37 12 25Z",DARK,WARM,1.4)) +
		line("M32 25V43",WARM,2)
	)

static func needle():
	return pose("rotate(29 32 32)",shape("M32 9L40 31 32 55 24 33Z","rim")+shape("M32 9L40 31 24 33Z","red")+line("M32 12V28",WHITE,1.6)+oval(32,32,4,"brass"))

static func illustration(key: String) -> String:
	if FIRST_PORT.has(key):return FIRST_PORT[key]
	match key:
		"light":
			return shape("M1 9L32 17 1 26ZM63 9L32 17 63 26Z","brass","none")+post()
		"rope":
			return pose("rotate(-14 32 32)",ribbon("M12 53C-1 15 23 0 43 11S63 51 36 54C9 58 6 17 30 18S49 43 32 43 23 26 32 29M42 47L54 58","vellum",6)+line("M11 25L16 27M27 8L28 13M48 14L45 19M48 34L53 35M22 48L19 53M47 49L43 53","#995139",2.5))
		"anchor":
			return pose("rotate(13 32 32)",oval(32,10,6,"none",0,"rim",5)+shape("M29 16H35V49Q48 48 52 38L45 39 57 26 61 45 56 42Q48 56 32 60Q16 56 8 42L3 45 7 26 19 39 12 38Q16 48 29 49Z","rim")+ribbon("M16 22H48","brass",5)+line("M30 26V46",WHITE))
		"shells":
			return (
				shape("M24 54L5 26Q1 16 13 15Q13 6 23 10Q32 1 41 10Q51 6 51 15Q63 16 59 26L40 54Z","vellum") +
				line("M13 16L26 46 23 11 32 46 41 11 38 46 51 16","#b66343",3) +
				line("M31 9L32 38M8 21L19 36",WHITE,2.5) +
				shape("M22 50H42L45 58H19Z","brass")
			)
		"owl":
			return (
				shape("M9 7L23 14Q32 10 41 14L55 7 52 32Q53 56 32 58Q11 56 12 32Z","oak") +
				mirror(oval(21,27,11,"vellum")+oval(22,27,6,"iron")+oval(20,25,2,WHITE,0,"none")+line("M18 41L24 47 26 44",WARM)) +
				shape("M26 33H38L32 42Z","brass")
			)
		"sail":
			return (
				spar() +
				shape("M27 9L5 40 27 37Z","vellum") +
				shape("M35 15L57 36 35 39Z","red") +
				line("M24 20L16 33",WHITE) +
				hull()
			)
		"bell":return pose("rotate(-13 32 32)",bell())+line("M6 30L4 38M53 14L59 20",WARM,3)
		"crown":
			return (
				shape("M7 16L21 28 32 7 43 28 57 16 52 47 12 47Z","brass") +
				shape("M13 41H51V53Q32 48 13 53Z","red",WARM) +
				line("M10 17L21 29 32 10 43 29 54 17",WHITE) +
				oval(32,32,6,"sea",8,WARM) +
				oval(7,15,4,"pearl") +
				oval(57,15,4,"pearl")
			)
		"albatross":
			return (
				shape("M4 17Q20 18 30 33L40 26Q53 8 61 7L48 30 38 39 48 48 35 46 26 55 26 42 13 36Z","rim") +
				shape("M5 17L21 25 14 30ZM60 8L54 23 48 18Z","iron") +
				line("M17 27L29 37 44 27",WHITE,3) +
				oval(36,30,6,"pearl") +
				shape("M39 29L51 33 39 35Z","brass")
			)
		"coin":
			return (
				oval(32,35,24,"oak") +
				oval(32,30,24,"brass",0,WARM) +
				oval(32,30,18,"none",0,"#ac4923",2.5) +
				star(32,30,13) +
				line("M14 20Q19 9 33 9",WHITE,3)
			)
		"net":
			return pose("rotate(17 32 32)",shape("M7 16H57L47 46Q32 64 17 46Z","sea")+line("M10 18L42 49M24 18L50 39M38 18L53 29M54 18L22 49M40 18L14 39M26 18L11 29","#fff3c4",2.4)+oval(32,15,25,"iron",7,"brass",4)+oval(33,41,6,"red"))
		"bottle":
			return pose("rotate(32 32 32)",shape("M26 5H38V23Q46 25 47 32V55Q32 61 17 55V32Q18 25 26 23Z","sea")+shape("M23 4H41V14H23Z","oak")+shape("M27 25L40 30 34 53 22 49Z","vellum")+line("M25 39L38 42","#ae3245",4)+line("M21 31V46M26 16H38",WHITE))
		"lantern":
			return (
				oval(32,12,9,"none",0,"brass",3) +
				shape("M13 22L32 11 51 22 46 50 53 57H11L18 50Z","iron",WARM) +
				shape("M20 26H44L42 49H22Z","lit") +
				shape("M32 26Q47 45 31 48Q19 44 32 26Z",WARM) +
				line("M14 22H50M17 51H47","brass",4)
			)
		"foam":
			return (
				shape("M4 44Q22 44 27 26Q38 2 58 20Q34 17 47 38L61 46Q37 62 4 44Z","sea") +
				line("M6 44Q20 45 29 26Q39 8 55 19",WHITE,5) +
				oval(13,24,6,"pearl") +
				oval(24,12,4,"pearl") +
				oval(53,33,5,"pearl") +
				line("M17 50Q32 44 37 33",AQUA,3)
			)
		"spindle":
			return pose("rotate(31 32 32)",shape("M32 2L38 45 32 62 26 45Z","brass")+shape("M30 10Q18 31 18 42H46Q46 30 34 10Z","red")+line("M24 23L40 27M22 30L43 34M20 36L44 40",WARM,2.6)+oval(32,44,22,"oak",5,WARM)+line("M44 35Q56 44 49 55",WARM))
		"school":
			return (
				pose("translate(2 -2) scale(.57)",fish("sea")) +
				pose("translate(19 7) scale(.76)",fish("brass")) +
				pose("translate(0 27) scale(.64)",fish("rim"))
			)
		"maps":
			return pose("rotate(-9 32 32)",parchment()+line("M12 41Q19 29 29 39T45 27","#0f6c75",3)+line("M34 14L52 29M36 29L50 14","#bc3038",5)+oval(14,42,4,"red"))
		"shoal":return pose("rotate(-20 32 32)",fish("sea"))+oval(13,20,3,"pearl")+oval(23,11,5,"pearl")
		"coinflip":
			return (
				shape("M11 24H53Q57 54 32 56Q7 54 11 24Z","iron","rim",3) +
				ribbon("M6 22H58","rim",5) +
				line("M35 25L27 35 36 38 32 53",WARM,3) +
				oval(22,12,8,"brass") +
				star(44,10,6)
			)
		"barrel":
			return (
				pose("rotate(12 32 32)",barrel("red")) +
				line("M32 10Q41 1 49 10",WARM,3) +
				star(51,10,8) +
				shape("M27 29H38L31 36H39L27 44 30 38H23Z",WARM)
			)
		"flag":
			return pose("rotate(10 32 32)",ribbon("M14 5V60","oak",5)+shape("M16 10Q32 0 45 11L60 8 55 26 59 38Q46 43 36 35Q26 30 16 36Z","iron","#9fc2d5")+oval(36,19,7,"pearl")+line("M27 24L44 32M27 31L44 25",WHITE,2.5)+oval(33,19,2,DARK)+oval(39,19,2,DARK))
		"rudder":
			return pose("rotate(23 32 32)",ribbon("M9 10H34V53","brass",6)+shape("M29 21H46L53 52 30 58Z","oak")+line("M32 29H46M31 47H51","rim",4)+line("M38 35V42",DARK))
		"dock":
			return (
				shape("M7 11H19V43H45V11H57V56H7Z","oak") +
				line("M6 14H21M43 14H58M8 46H56","rim",4) +
				shape("M22 14H42L38 32 32 40 26 32Z","red") +
				line("M13 24V37M51 24V37M25 20H39",WARM,3)
			)
		"reef":
			return (
				shape("M4 48L13 25 32 17 50 21 60 49Z","rim") +
				line("M9 35H55M27 36V48M36 20V34",DARK,3) +
				line("M15 27L30 20M38 21L48 24",WHITE) +
				line("M4 52Q13 45 23 52T42 52T60 52",AQUA,4)
			)
		"ballast":
			return (
				shape("M9 20L37 7 56 17 60 42 35 57 5 43Z","iron","#89a9c7") +
				shape("M10 20L36 7 56 17 29 30Z","rim") +
				line("M29 30L35 55",DARK,3) +
				line("M17 15L43 24 47 50M19 48L17 24 42 11","brass",4)
			)
		"spade":
			return pose("rotate(-32 32 32)",ribbon("M32 27V59","oak",5)+shape("M32 3Q61 29 45 34Q37 37 34 30L39 40H25L30 30Q24 38 16 32Q5 23 32 3Z","iron","rim",2.5)+line("M31 10L21 22",WHITE)+line("M26 41H38","brass",4))
		"club":
			return (
				spar() +
				shape("M10 38L28 10Q45 15 56 38Z","sea") +
				oval(32,21,6,"rim") +
				oval(26,28,6,"rim") +
				oval(38,28,6,"rim") +
				line("M32 29V36",WHITE,4) +
				hull()
			)
		"diamond":
			return (
				shape("M18 9H46L54 18 42 33H22L10 18Z","sea",AQUA) +
				line("M11 18H53M25 10L21 18 32 32 43 18 39 10",WHITE) +
				shape("M20 33H44L32 60Z","iron") +
				line("M19 35L46 32M23 43L41 40M28 51L37 49","brass",5)
			)
		"stride":
			return pose("rotate(-14 32 32)",shape("M15 8H41L37 33 55 42Q61 45 57 54H11L10 43 16 35Z","oak")+line("M11 53H57M12 11H43",DARK,6)+line("M12 8H42M13 49H56",WARM,3)+line("M29 21H39M28 28H38M29 35H40","vellum",3)+oval(20,39,5,"brass"))
		"sequence":
			return (
				line("M31 32C29 40 15 31 24 21S51 18 49 35 28 60 13 45 8 8 29 5","sea",5) +
				star(32,32,10) +
				star(46,12,7) +
				star(49,49,7)
			)
		"odd":return pose("rotate(38 32 32)",paddle())
		"even":return mirror(pose("rotate(38 32 32)",paddle()))+oval(32,32,5,"red",0,WARM)
		"ace":
			return (
				fan(line("M32 4V10M44 13L48 9",AQUA,2.5),4) +
				oval(32,32,20,"shell",0,"rim",3) +
				star(32,32,21) +
				oval(32,32,4,"pearl")
			)
		"habit":
			return pose("rotate(9 32 32)",book("red")+line("M25 15H47V37H25Z",WARM)+shape("M28 30L35 19 44 30Z","vellum")+line("M29 33H43",AQUA))
		"humble":
			return (
				shape("M9 28L31 11 55 28V54H9Z","oak") +
				ribbon("M4 28L32 8 60 28","red",6) +
				shape("M17 54V34H30V54M36 33H49V44H36Z","iron") +
				line("M38 38H47M42 34V43",WARM) +
				line("M6 55H58","rim",4)
			)
		"steady":return oval(32,32,23,"none",0,"brass",3)+line("M12 32H52M32 5V59",AQUA)+needle()+star(48,12,6)
		"bounty":
			return (
				parchment() +
				line("M19 14H45M18 45H46M24 49H39","#6f372b",3) +
				oval(32,29,11,"oak") +
				shape("M18 29L23 19 32 24 41 19 46 29Z","iron") +
				line("M26 32H28M36 32H38",WHITE) +
				oval(46,44,7,"red")
			)
		"mail":
			return pose("rotate(-12 32 32)",shape("M6 15H58V51H6Z","vellum")+line("M7 49L28 31M57 49L36 31","#b16e43")+shape("M6 15L32 36 58 15Z","vellum","#a96139")+oval(32,34,8,"red")+star(32,34,4))
		"auction":
			return (
				pose("rotate(36 32 32)",ribbon("M32 21V58","oak",7)+shape("M12 10H53V30H12Z","oak")+line("M16 8V32M49 8V32","brass",7)+line("M22 14H43",WARM)) +
				line("M33 55H58","brass",6)
			)
		"cask":return barrel("oak")+oval(32,35,10,"red",9,WARM)+line("M27 31H37L32 36V40",WARM)
		"reroute":
			return (
				parchment() +
				line("M12 23H35C48 23 43 11 37 16M11 31H46Q57 30 51 21M14 38H34Q47 41 37 47","#176d8f",3.6) +
				star(18,15,5)
			)
		"ration":
			return (
				shape("M12 18Q27 10 52 15L56 53 9 55Z","red") +
				shape("M11 20L6 8 20 14 28 5 38 14 53 5 52 20Z","vellum") +
				line("M11 20H52","brass",5) +
				oval(32,36,16,"vellum",10) +
				line("M27 30L24 36M37 29L33 36","#b36b39",3)
			)
		"helm":
			return (
				fan(ribbon("M32 5V31","oak",4)+oval(32,6,3,"brass"),8) +
				oval(32,32,19,"none",0,DARK,9) +
				oval(32,32,19,"none",0,"brass",6) +
				oval(32,32,9,"sea",0,WARM,3)
			)
		"sextant":
			return (
				shape("M26 8L6 48Q30 66 55 41Z","brass") +
				shape("M26 19L17 42Q30 51 43 39Z","iron") +
				ribbon("M12 26L52 8","rim",5) +
				ribbon("M27 12L36 54","brass",4) +
				oval(27,18,5,"red") +
				line("M14 48L17 45M23 53V49M46 48L43 44",WHITE)
			)
		"moon":return crescent("rim")+star(45,18,10)+star(36,34,5)+oval(53,34,2,AQUA)
		"jar":
			return (
				shape("M22 9H42V21Q62 31 51 51Q34 63 13 51Q2 31 22 21Z","shell",AQUA) +
				shape("M12 32Q20 28 33 34T53 31Q57 56 31 56T12 32Z","sea",AQUA) +
				line("M21 11H43M20 18H44","brass",5) +
				line("M21 27Q13 32 16 40",WHITE,3) +
				star(37,44,8)
			)
		"chart":
			return (
				parchment() +
				shape("M13 16L50 12 53 46 15 49Z","iron") +
				line("M16 35L25 22 35 33 45 18M35 33L42 42",AQUA) +
				star(25,22,5) +
				star(35,33,7) +
				star(45,18,5)
			)
		"coral":
			return (
				ribbon("M30 54V17L40 7M31 43L13 30 10 17M14 31L21 23V12M31 35L48 23V10M31 46L51 39 56 30","red",7) +
				line("M28 46V20M15 27L19 23M34 32L46 23","#ffbea0",2.4) +
				shape("M6 57L21 48 35 53 49 48 59 57Z","rim")
			)
		"ink":
			return pose("rotate(-21 32 32)",line("M19 34Q19 52 6 48M28 35Q29 56 17 57M36 35Q33 57 45 58M43 33Q48 51 58 46","violet",6)+shape("M32 3Q46 13 52 30L43 28Q46 43 32 43Q18 43 21 28L11 30Z","violet")+mirror(oval(26,32,4,"pearl")+oval(27,33,2,DARK))+line("M31 12L25 22",WHITE,2.4))
		"wind":
			return (
				oval(32,9,5,"none",0,WARM,3) +
				line("M16 22V45M32 20V58M48 21V41","brass",3) +
				shape("M7 24L15 14 32 9 49 14 57 24Z","sea",WARM) +
				line("M17 27V41M32 27V47M47 27V38","rim",7) +
				shape("M32 45L38 51 32 61 26 51Z","red") +
				star(51,48,7)
			)
		"wreck":
			return (
				pose("translate(4 11) rotate(-19 32 32) scale(.85)",hull()+ribbon("M24 40V5L34 11","oak",5)+shape("M28 12L45 17 39 21 51 28 26 30Z","vellum")) +
				line("M6 50Q20 42 34 50T59 50",AQUA,4) +
				oval(43,38,10,"brass",0,WARM) +
				star(43,38,6)
			)
		"drum":
			return (
				shape("M9 23H55V47Q34 62 9 47Z","red") +
				oval(32,22,23,"vellum",9,"brass",3) +
				line("M10 25L18 50 28 32 39 53 47 30 54 46",WARM,2.7) +
				line("M11 6L36 23M53 5L27 26","oak",4) +
				oval(35,22,4,"brass") +
				oval(28,25,4,"brass")
			)
		"seal":
			return (
				shape("M9 24Q9 6 27 8Q43 10 39 29Q42 45 53 33L60 27 57 40 61 45 48 47Q23 64 12 42Z","rim") +
				oval(21,30,11,"pearl",8) +
				oval(18,21,3,DARK) +
				oval(30,21,3,DARK) +
				oval(21,28,3,"iron") +
				line("M16 31L5 34M28 31L39 34M23 41L16 53",WHITE,2.5)
			)
		"surge":return wave("sea")+pose("translate(15 17) scale(.76)",wave("shell"))+star(51,12,7)
		"reefstone":
			return (
				shape("M5 47L11 25 19 20 28 35 38 8 49 18 58 48Z","iron","rim",2) +
				shape("M19 21L18 44H8ZM38 9L41 41H25Z","rim") +
				line("M5 49Q13 43 21 49T37 49T56 48M13 56H46",AQUA,3)
			)
		"knot":
			return pose("rotate(40 32 32)",pose("translate(0 -11)",link())+pose("translate(0 11)",link())+line("M22 31V18M42 33V46","brass",6)+line("M21 31V18M41 33V46",WARM,1.8))
		"quill":return oval(21,50,15,"iron",10,"brass",2)+line("M12 41H29","brass",4)+feather()
		"sharkfin":
			return (
				shape("M11 47Q28 31 21 6Q48 13 52 46Z","shell","rim",2.5) +
				shape("M23 11Q41 27 40 46L52 47Q44 19 23 11Z","iron") +
				line("M6 50Q19 43 32 50T58 50M15 57H40",AQUA,3)
			)
		"glass":
			return (
				shape("M10 57V27Q10 13 32 4Q54 13 54 27V57Z","violet","brass",4) +
				shape("M12 55L32 10 52 55Z","sea") +
				oval(32,30,12,"red",0,WARM,2) +
				line("M13 33L51 33M32 9V56M12 49L51 20M13 20L52 49",DARK,2) +
				star(32,31,8)
			)
		"empress":
			return (
				pose("translate(3 7) scale(.89)",crescent("brass")) +
				shape("M26 14L36 20 42 6 48 20 58 12 54 30H31Z","violet",WARM,2) +
				oval(42,25,5,"pearl") +
				star(48,42,8)
			)
		"blackout":
			return (
				shape("M14 21L32 9 50 21 45 49 51 55H13L19 49Z","iron","rim",2) +
				line("M15 22H49M19 48H45","rim",3) +
				line("M11 52L53 10",DARK,10) +
				line("M11 52L53 10","red",6) +
				line("M12 50L51 11","#ffbb90",1.5)
			)
		"masks":
			return (
				pose("translate(4 -2) rotate(-15 32 32) scale(.76)",mask("brass")) +
				pose("translate(18 19) rotate(16 24 23) scale(.78)",mask("sea"))
			)
		"hull":
			return (
				shape("M4 22L12 22 17 43H47L52 22H60L56 52H8Z","rim") +
				shape("M15 14L50 14 43 31 32 38 21 31Z","oak") +
				line("M15 16H50M32 17V35",WARM,3) +
				line("M8 56Q18 51 28 56T55 55",AQUA,4)
			)
		"fisher":
			return (
				shape("M9 32H55L49 56H15Z","oak") +
				line("M14 30C15 3 49 3 50 30","brass",5) +
				shape("M24 32Q6 23 16 17Q20 12 25 17Q34 8 40 20L35 34Z","violet") +
				oval(43,25,8,"pearl") +
				line("M18 20L26 32 29 18 31 32",WHITE) +
				line("M7 34H57M13 44H51M23 35L27 54M40 35L37 54","vellum",3)
			)
		"cat":
			return (
				shape("M4 35Q6 12 29 22Q41 24 45 35Q50 20 60 22L55 34 60 39Q53 44 46 42C32 59 3 55 4 35Z","sea") +
				shape("M6 42Q17 52 42 42Q25 60 6 42Z","pearl") +
				oval(16,33,3,DARK) +
				line("M22 21Q18 9 10 13M23 18Q29 4 35 12",AQUA,3) +
				oval(45,15,9,"brass",0,WARM) +
				star(45,15,5)
			)
		"ruby":
			return (
				wave("red") +
				shape("M31 37L38 27 51 26 59 36 46 55Z","red",WARM) +
				line("M32 37H58M38 28L41 37 46 54 51 37 50 28","#ffdac7",2)
			)
		"splash":
			return (
				spar() +
				shape("M11 13H49Q63 25 52 41H11Q23 29 11 13Z","vellum") +
				line("M11 14H49M19 26H55M14 39H53","#ae542e",3) +
				line("M26 16Q33 29 26 37M42 16Q49 29 42 37",WHITE) +
				hull()
			)
		"twinpair":
			return (
				pose("translate(0 6) scale(.59 .81)",post()) +
				pose("translate(27 6) scale(.59 .81)",post()) +
				line("M24 29Q32 39 40 29",WARM,3) +
				line("M4 56Q13 51 23 56T41 56T60 56",AQUA,3)
			)
		"duet":
			return (
				pose("rotate(-33 32 32)",oval(32,32,30,"none",11,"rim",2)) +
				star(20,37,16,"sea") +
				star(43,22,15) +
				oval(46,47,3,"pearl")
			)
		"cadence":
			return (
				oval(32,33,26,"brass") +
				oval(32,33,21,"iron",0,WARM) +
				fan(line("M32 14V18",WHITE,2.6),8) +
				line("M31 21L32 33 44 26",WARM,3.8) +
				oval(32,33,4,"brass") +
				line("M13 43Q20 37 31 43T52 42",AQUA,4)
			)
		"broker":
			return (
				shape("M8 28L6 15 18 20Q32 -4 46 20L58 15 56 28Z","iron","brass",3) +
				shape("M16 26Q20 52 32 50Q44 52 48 26Z","oak") +
				shape("M5 58Q7 44 21 42L32 53 43 42Q57 44 59 58Z","shell","brass") +
				line("M17 28H48",WARM,4) +
				line("M22 34H26M38 34H42",DARK,3) +
				star(32,18,7) +
				line("M30 38L24 41M34 38L40 41",WHITE,3)
			)
		"trade":
			return pose("rotate(-9 32 32)",ribbon("M12 5V58","brass",5)+shape("M13 10Q27 3 42 12L58 10 50 25 58 41Q44 43 31 38L13 40Z","red",WARM)+oval(32,24,11,"brass")+line("M26 24H39M29 20L25 24 29 28M36 20L40 24 36 28",DARK,2.4))
		"shortcut":
			return pose("rotate(-9 32 32)",hull()+shape("M12 42L40 6 36 38ZM38 39L45 13 54 34Z","sea",WHITE)+line("M4 29H17M10 21H25M12 54H43",AQUA,3))
		"ledger":
			return (
				book("sea") +
				shape("M23 13H47V38H23Z","vellum") +
				line("M31 15V36M25 21H45M25 29H45","#8c5e43") +
				oval(45,41,8,"brass",0,WARM)
			)
		"scribe":
			return (
				pose("translate(-1 17) scale(.86 .74)",page_pair("vellum")) +
				line("M9 34H20M11 40H19M31 49H42","#844539") +
				feather()
			)
		"compass":
			return (
				oval(32,9,6,"none",0,"brass",4) +
				oval(32,35,25,"brass") +
				oval(32,35,19,"iron",0,WARM,2) +
				pose("translate(0 3)",fan(line("M32 15V22",AQUA,2),8)+needle())
			)
		"shark":
			return (
				ribbon("M9 10Q31 26 55 10","brass",3) +
				shape("M8 23Q9 9 25 15L32 20 41 15Q57 9 57 24L48 33 44 29Q32 35 29 58L17 30 13 34Z","pearl") +
				shape("M11 23L20 28Q32 21 45 28L54 22 51 16 32 21 16 16Z","oak") +
				line("M24 31L29 45M17 16L13 21",WHITE,3)
			)
		"echo":
			return (
				shape("M4 28L12 21 14 14 22 16 32 7 36 13Q53 10 56 23L62 27 55 31Q55 48 42 54L14 59 21 44Z","violet",WARM) +
				line("M19 52Q47 52 48 33C50 14 24 16 23 29S39 46 40 31Q37 25 32 30",WHITE,3) +
				line("M10 36L21 40M16 19L21 24",WARM,3)
			)
		"siren":
			return (
				crescent("sea") +
				shape("M23 21L50 9 50 41 44 42 44 22 29 28V48H23Z","brass",WARM) +
				oval(20,48,9,"brass",6) +
				oval(41,41,9,"brass",6) +
				star(53,55,6)
			)
		"dice":
			return (
				oval(32,32,25,"iron",0,"brass",4) +
				fan(shape("M28 14L32 2 36 14Z","brass"),4) +
				pose("rotate(24 32 32)",shape("M16 16H48V48H16Z","pearl")+mirror(oval(23,23,3,"iron")+oval(23,41,3,"iron"))+oval(32,32,4,"red"))
			)
		"ice":
			return (
				shape("M7 18L31 5 57 17V46L34 59 7 49Z","sea",AQUA,2) +
				shape("M8 18L31 5 56 17 33 31Z","pearl",WHITE) +
				shape("M33 31L56 18 55 46 34 57Z","shell",AQUA) +
				line("M11 27V45L26 51M40 32L50 26",WHITE,3) +
				line("M17 23V43M9 33H25",WHITE,2) +
				star(48,40,8,"rim")
			)
		"geyser":
			return (
				shape("M5 53L20 35 32 42 43 35 59 53Z","iron","rim",2) +
				line("M31 43Q24 6 10 20M34 42Q34 2 55 14M31 41Q5 20 7 35M36 40Q54 21 56 35","sea",6) +
				line("M32 43V12",AQUA,4) +
				oval(32,6,4,"pearl") +
				oval(19,10,3,"sea") +
				star(46,21,6)
			)
		"prism":
			return (
				line("M3 35H19",WHITE,5) +
				line("M42 32L61 20","#ff6965",4) +
				line("M42 34L61 33",WARM,4) +
				line("M42 36L61 46",AQUA,4) +
				shape("M12 51L32 8 52 51Z","violet",WHITE,2.5) +
				shape("M32 9L35 40 12 51Z","sea",AQUA) +
				shape("M34 40L51 51H14Z","shell",WHITE) +
				star(28,26,6)
			)
		"chest":
			return (
				shape("M7 22Q7 7 19 7H45Q57 7 57 22V54H7Z","oak","brass",3) +
				line("M7 28H57",DARK,5) +
				line("M16 9V54M48 9V54M6 53H58","brass",5) +
				shape("M24 24H40V41H24Z","brass") +
				oval(32,30,3,DARK) +
				line("M32 31V36",DARK,3) +
				line("M20 13H44",WARM,2)
			)
		"astrolabe":
			return (
				oval(32,31,22,"shell",0,"rim",2) +
				pose("rotate(27 32 32)",oval(32,31,11,"none",22,WARM,2)+oval(32,31,30,"none",9,"brass",4)) +
				line("M45 7L18 56M15 57H44","brass",3.5) +
				star(23,17,6)
			)
		"portrait":
			return (
				oval(32,32,23,"red",28,"brass",4) +
				shape("M17 48L24 40V25L40 22 46 32 41 34 42 40 33 41 39 51Z","vellum") +
				shape("M15 28L12 15 23 19Q29 7 38 15L51 13 43 25Z","iron",WARM) +
				line("M25 40L31 48 36 44","shell",4) +
				star(30,18,5)
			)
		"ball":
			return (
				pose("rotate(28 32 32)",ribbon("M40 32V59","brass",4)+shape("M31 19Q35 1 50 4L43 23Z","sea",AQUA)+mask("violet")) +
				star(14,12,7) +
				star(8,41,6)
			)
		"press":
			return (
				shape("M10 16H54V54H44V23H20V54H10Z","oak") +
				ribbon("M32 8V36","rim",6) +
				line("M18 7H46","brass",5) +
				shape("M20 34H44V42H20Z","iron",WARM) +
				line("M5 54H59","brass",6) +
				line("M19 47H45",WHITE,4)
			)
		"fracture":
			return (
				shape("M21 18L32 4 43 18 29 31 35 36 19 49 10 32Z","violet",WHITE) +
				shape("M53 18L58 36 41 57 29 51 44 34 39 30Z","sea",AQUA) +
				line("M31 10L23 34 14 30M52 28L47 43",WHITE,2.5) +
				star(43,11,7) +
				star(14,52,6)
			)
		"siphon":
			return (
				ribbon("M12 43V22C12 3 49 3 49 22V47","rim",11) +
				line("M10 42V22Q11 10 25 10",WHITE,2) +
				line("M4 39H20M41 41H57","brass",6) +
				shape("M12 44Q0 58 12 60Q24 58 12 44Z","sea",AQUA) +
				star(32,34,9)
			)
		"shrine":
			return (
				shape("M19 22H45L48 51H16Z","iron") +
				line("M19 20V48M45 20V48","red",7) +
				shape("M4 22L18 15 32 4 46 15 60 22Z","brass") +
				line("M6 54H58M12 48H52","rim",4) +
				star(32,33,10,"sea") +
				line("M31 9L18 18",WHITE)
			)
		"fortune":
			return (
				wave("sea") +
				oval(31,27,17,"brass",0,WARM,2) +
				shape("M24 20H38V34H24Z","iron",WARM) +
				star(46,12,7) +
				star(14,24,5)
			)
		"dyehouse":
			return (
				shape("M8 29H56L51 55H13Z","oak") +
				line("M9 34H55M12 49H52","rim",4) +
				shape("M16 12Q28 4 40 13L45 33 31 46 21 37Z","red") +
				line("M20 15Q29 11 36 16L41 30",WARM,2.5) +
				ribbon("M44 32L54 6","brass",5) +
				oval(15,22,4,"sea")
			)
		"gap":
			return (
				parchment() +
				oval(17,22,8,"sea",5) +
				oval(43,42,10,"sea",6) +
				line("M17 22Q47 12 43 42","#813549",3) +
				star(17,20,6) +
				star(43,39,7)
			)
		"quad":
			return (
				shape("M13 8H51V45L32 58 13 45Z","shell","brass",4) +
				line("M16 13H48V41L32 52 16 41Z",AQUA) +
				pose("translate(0 -3)",fan(star(32,20,7),4)) +
				oval(32,29,4,"pearl")
			)
		"tower":
			return (
				shape("M23 25L14 56H20L42 28 49 56H43L22 30Z","oak") +
				line("M14 55H50M19 42H46","brass",4) +
				shape("M10 12H54L48 28H16Z","oak",WARM) +
				line("M16 19H49M32 12V3",WARM,3) +
				line("M19 13V26M32 13V26M45 13V26",DARK,3)
			)
		"ashes":
			return (
				pose("translate(1 12) scale(.95 .85)",page_pair("iron")) +
				shape("M31 48Q9 38 24 16L26 28Q37 21 32 3Q59 31 40 44Z","red",WARM) +
				shape("M32 48Q22 41 36 28Q45 46 32 48Z","lit",WARM) +
				star(15,16,5)
			)
		"raider":
			return (
				pose("rotate(10 32 32)",spar()+shape("M12 18L29 15V40H7ZM35 16L42 23 55 28 51 39H35Z","red")+hull()) +
				line("M5 35L48 54","rim",3) +
				star(24,27,6)
			)
		"empty":
			return (
				shape("M8 22L32 10 56 22V48L32 59 8 48Z","oak") +
				shape("M8 22L32 10 56 22 32 35Z",DARK,"brass") +
				shape("M9 22L4 14 26 4 32 10 39 4 60 14 55 22 32 10Z","vellum") +
				line("M8 23L32 35 56 23M32 35V58",WARM,3) +
				line("M38 40L49 34",DARK,3)
			)
		"guild":
			return (
				shape("M9 10H55V37Q51 49 32 60Q13 49 9 37Z","shell","brass",4) +
				pose("translate(8 7) scale(.75)",fan(line("M32 5V32","rim",3),8)+oval(32,32,17,"none",0,WARM,4)+oval(32,32,6,"brass")) +
				star(32,9,6)
			)
		"maproom":
			return (
				shape("M10 34A22 22 0 0 1 54 34V53H10Z","shell","rim",2) +
				line("M8 34H56M6 54H58","brass",4) +
				ribbon("M31 29L54 9","brass",9) +
				line("M48 6L58 18","rim",6) +
				star(12,11,7) +
				shape("M26 51V45Q32 37 38 45V51Z","lit")
			)
		"phantom":
			return (
				spar() +
				shape("M6 19L27 10 26 39 20 30 14 40 15 29 5 34ZM35 14L56 21 52 40 46 33 39 40Z","sea",AQUA) +
				oval(19,20,5,"pearl") +
				oval(18,20,2,DARK) +
				shape("M5 41Q29 49 59 35L47 52 28 57 21 51 14 54Z","iron",AQUA,2.5) +
				line("M21 48H24M30 48H33M39 46H42",AQUA,3)
			)
		"mirage":
			return (
				shape("M11 35V18L18 9 25 18V25H30V12L39 4 47 12V21L54 16V35Z","vellum","brass",2) +
				line("M18 19V27M38 16V28",DARK,4) +
				line("M4 35H60M12 42H53M18 49H44M28 56H39","sea",4) +
				star(51,10,7,"rim")
			)
		"heart":
			return (
				shape("M32 58L7 31C-4 9 20 0 32 16C44 0 68 9 57 31Z","red",WARM,2.5) +
				shape("M32 17L14 26 32 57 48 25Z","sea",AQUA) +
				shape("M32 17L14 26 32 32Z","pearl","none") +
				shape("M32 32L48 25 32 54Z","shell","none") +
				line("M9 22Q11 11 21 12",WHITE,3) +
				star(48,15,8)
			)
		"twins":
			return (
				pose("translate(3 -6) rotate(-14 27 24) scale(.91 .84)",fish("sea")) +
				pose("rotate(180 32 32) translate(3 -6) rotate(-14 27 24) scale(.91 .84)",fish("red")) +
				oval(32,32,5,"pearl",0,WARM)
			)
		"chain":
			return pose("rotate(40 32 32)",pose("translate(0 -17)",link())+pose("translate(0 17)",link())+ribbon("M32 21V43","brass",7)+oval(32,32,7,"red",0,WARM,2)+star(32,32,4))
		"sovereign":
			return (
				shape("M13 35L9 10 23 18 32 4 41 18 55 10 51 36 47 52H17Z","iron","brass",3) +
				shape("M21 20L32 12 43 20V44H21Z","red",WARM) +
				star(32,28,9) +
				mirror(shape("M7 31H18L21 56H10Z","brass")+oval(12,31,5,"sea",0,WARM)) +
				line("M16 46H48M9 56H55","brass",5)
			)
		"chorus":
			return (
				mirror(pose("translate(0 13) scale(.45 .64)",bell())) +
				pose("translate(9 1) scale(.72 .92)",bell()) +
				line("M23 42L41 29",DARK,6) +
				line("M23 42L41 29",AQUA,3) +
				oval(32,56,4,"pearl")
			)
		"salute":
			return (
				pose("rotate(-25 32 32)",shape("M10 19H49V38H10Q-2 30 10 19Z","iron","rim",2)+line("M44 17V40M18 20V36","brass",5)+line("M12 23H39",WHITE,2.2)) +
				oval(24,44,13,"oak",0,"brass",3) +
				oval(24,44,5,"rim") +
				star(54,14,9) +
				line("M41 11L39 4M53 27L59 28",WARM,2.7)
			)
		"court":
			return (
				mirror(pose("rotate(-17 32 50)",ribbon("M31 7V57","brass",4)+shape("M29 10H6L11 23 6 36 29 33Z","red",WARM)+shape("M12 18L17 21 20 16 23 21 27 18 25 28H15Z","brass"))) +
				oval(32,48,7,"sea",0,WARM)
			)
		"relay":
			return (
				line("M5 52C7 36 24 42 16 51S27 63 38 41","oak",6) +
				line("M6 51C8 38 22 42 15 51S27 60 37 41",WARM,2) +
				ribbon("M26 42L47 14","rim",5) +
				shape("M36 6L57 9 59 31 49 22 48 35 39 23 27 19 42 15Z","rim",WARM) +
				oval(26,42,6,"none",0,"brass",4)
			)
		"beacon":
			return (
				pose("rotate(-35 32 32)",shape("M6 28L52 20V44L6 36Z","brass")+line("M9 27V37M21 26V38M36 24V40","iron",4)+line("M12 30L46 25",WARM)+oval(53,32,7,"sea",14,"brass",3)) +
				star(15,15,9,"rim") +
				star(48,45,7)
			)
		"harbor":
			return (
				shape("M6 16L32 5 58 16V32Q52 50 32 59Q12 50 6 32Z","sea","brass",3) +
				pose("translate(10 7) scale(.7)",spar()+shape("M27 13L10 37H27ZM35 19L53 37H35Z","pearl")+hull()) +
				line("M14 42Q24 36 32 42T50 42",WHITE,3)
			)
		"scale":
			return (
				ribbon("M32 7V53M20 55H44","brass",5) +
				mirror(line("M14 18L4 40H24ZM14 18L31 13",WARM,2)+shape("M3 39H25Q14 60 3 39Z","brass")+line("M14 18L29 14","brass",4)) +
				oval(32,14,7,"sea",0,WARM,2) +
				star(32,14,4)
			)
	push_error("Missing gear illustration: "+key)
	return ""

static func paddle():
	return (
		ribbon("M26 6H38M32 7V45","oak",5) +
		shape("M26 33H38L40 54 32 60 24 54Z","brass") +
		line("M32 37V54",WARM,2.5) +
		line("M26 31H38","red",4)
	)

static func wave(ink):
	return (
		shape("M3 44C29 39 18 3 48 12L59 23Q36 16 41 36Q45 46 60 47Q36 67 3 44Z",ink) +
		line("M6 44C28 39 21 2 48 13L57 20",WHITE,4) +
		line("M13 48Q32 46 31 33M24 54Q38 53 39 47",AQUA,2.6)
	)

static func crescent(tone):
	return (
		shape("M37 6C-10 8 1 70 42 56Q55 52 59 39C28 57 11 20 37 6Z",tone,WHITE) +
		line("M14 43Q5 25 23 12",WHITE,2.8)
	)

static func feather():
	return (
		shape("M19 50L25 22 31 26 31 16Q41 6 58 6L54 22 45 22 50 27Q41 41 19 50Z","sea",WARM) +
		line("M16 54L51 12",WHITE,3) +
		line("M27 41L42 33M34 31L46 24",AQUA,2)
	)
