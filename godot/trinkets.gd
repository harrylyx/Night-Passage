extends RefCounted

# First-stop illustrations. Other inventory uses the original engraved set.
const MATERIALS="""<defs>
<linearGradient id="brass" x1=".1" x2=".84" y2="1"><stop stop-color="#f6a849"/><stop offset=".26" stop-color="#fff6bb"/><stop offset=".58" stop-color="#e59842"/><stop offset=".79" stop-color="#a75735"/><stop offset="1" stop-color="#ffce73"/></linearGradient>
<linearGradient id="rim" x1="0" x2=".84" y2="1"><stop stop-color="#f9fffc"/><stop offset=".45" stop-color="#a4c7d4"/><stop offset=".52" stop-color="#f2f6df"/><stop offset="1" stop-color="#547896"/></linearGradient>
<linearGradient id="shell" x1=".2" x2=".7" y2="1"><stop stop-color="#b8eff7"/><stop offset=".5" stop-color="#548ac5"/><stop offset="1" stop-color="#39347c"/></linearGradient>
<linearGradient id="red" x2=".9" y2=".2"><stop stop-color="#852538"/><stop offset=".4" stop-color="#fc7661"/><stop offset="1" stop-color="#911f39"/></linearGradient>
<radialGradient id="pearl" cx=".35" cy=".25" r=".76"><stop stop-color="#fff"/><stop offset=".42" stop-color="#fbf6e6"/><stop offset=".77" stop-color="#cfb2d2"/><stop offset="1" stop-color="#6288b7"/></radialGradient>
<radialGradient id="lit"><stop stop-color="#ffeb8a"/><stop offset=".58" stop-color="#fb7230"/><stop offset="1" stop-color="#8a2429"/></radialGradient>
</defs>"""
const ART={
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

static func install(engravings):
	for key in ART:
		engravings.gears[key]='<svg xmlns="http://www.w3.org/2000/svg" width="208" height="208" viewBox="-3 -3 70 70">'+MATERIALS+'<g stroke-linejoin="round" stroke-linecap="round">'+ART[key]+'</g><path fill="#ffe4a3" d="M52 4l1.5 5.5L59 11l-5.5 1.5L52 18l-1.5-5.5L45 11l5.5-1.5ZM9 45l1.4 4 4 1.4-4 1.4-1.4 4-1.4-4-4-1.4 4-1.4Z"/></svg>'
