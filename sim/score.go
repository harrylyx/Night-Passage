package main

import "math/bits"

// A set bit chooses a position in the current hand. Cards resolve in draw order.
type Play struct {
	mask, scoring             uint8
	h, n, pairs, points, gain int
	wave                      bool
	boost                     bool
}

func (g *Game) pattern(mask uint8) Play {
	p := Play{mask: mask, scoring: mask}
	var ranks [15]uint8
	var matched uint8
	var suits uint8
	hi, lo := uint8(0), uint8(15)
	for m := mask; m != 0; m &= m - 1 {
		i := bits.TrailingZeros8(m)
		c := g.deck[g.hand[i]]
		hi = max(hi, c.R)
		lo = min(lo, c.R)
		suits |= 1 << c.S
		ranks[c.R] |= 1 << i
		n := bits.OnesCount8(ranks[c.R])
		if n == 2 {
			p.pairs++
		}
		if n >= 2 {
			matched |= ranks[c.R]
		}
		p.n = max(p.n, n)
	}
	size := bits.OnesCount8(mask)
	straight := size == 5 && p.n == 1 && (hi-lo == 4 || hi == 14 && ranks[2] != 0 && ranks[3] != 0 && ranks[4] != 0 && ranks[5] != 0)
	flush := size == 5 && bits.OnesCount8(suits) == 1
	switch {
	case flush && p.n == 5:
		p.h = 11
	case flush && p.n == 3 && p.pairs == 2:
		p.h = 10
	case p.n == 5:
		p.h = 9
	case straight && flush:
		p.h = 8
	case p.n == 4:
		p.h = 7
		p.scoring = matched
	case p.n == 3 && p.pairs == 2:
		p.h = 6
	case flush:
		p.h = 5
	case straight:
		p.h = 4
	case p.n == 3:
		p.h = 3
		p.scoring = matched
	case p.pairs == 2:
		p.h = 2
		p.scoring = matched
	case p.n == 2:
		p.h = 1
		p.scoring = matched
	case size == 4 && !g.trial.fiveOnly && g.has(rHarpoon) && (hi-lo == 3 || hi == 14 && ranks[2] != 0 && ranks[3] != 0 && ranks[4] != 0):
		p.h = 4
	default:
		p.scoring = ranks[hi]
	}
	return p
}
func (g *Game) allowed(p Play) bool {
	switch g.hz {
	case hzReef:
		return bits.OnesCount8(p.mask) >= 3
	case hzTempest:
		return bits.OnesCount8(p.mask) >= 4
	case hzHeadwind:
		return bits.OnesCount8(p.mask) <= 4 || g.leg >= 24 && p.boost && g.tide >= 3
	case hzFog:
		return p.h != g.last
	case hzLock:
		return g.round >= 2 || p.h != g.prev
	}
	return true
}
func (g *Game) evaluate(p Play, boost bool) Play {
	p.boost = boost
	h, hz := p.h, g.hz
	level := g.level[h]
	v := base[h]
	a, b := v[0]+(level-1)*v[2], float64(v[1]+(level-1)*v[3])
	if h == 1 || h == 2 {
		a -= max(0, level-8) * v[2] / 2
	}
	if h >= 1 && h <= 3 {
		support := min(4, max(g.level[4], g.level[5], g.level[6], g.level[7])-1)
		a += 12 * support
		b += float64(support)
	}
	heldHearts, heldFaces, heldFoils, salt := 0, 0, 0, 0
	if g.owned&((1<<rSiren)|(1<<rIce)|(1<<rLantern)) != 0 || g.salt {
		for m := uint8((1<<g.n)-1) &^ p.mask; m != 0; m &= m - 1 {
			c := g.deck[g.hand[bits.TrailingZeros8(m)]]
			heldHearts += flagInt(c.S == 1)
			heldFaces += flagInt(c.R == 12 || c.R == 13)
			heldFoils += flagInt(c.Foil > 0)
			salt += flagInt(c.Foil == 4)
		}
	}
	var source uint64
	var suits [4]int
	wind, small, red, aces, faces, mid, coated, colors, most := 0, 0, 0, 0, 0, 0, 0, 0, 0
	scoring := bits.OnesCount8(p.scoring)
	ghost := g.has(rPhantom) && g.ghost >= 0
	count := scoring + flagInt(ghost)
	m := p.scoring
	for i := 0; i < count; i++ {
		id := g.ghost
		var src uint64
		if m != 0 {
			id = g.hand[bits.TrailingZeros8(m)]
			m &= m - 1
		} else {
			src = 1 << rPhantom
		}
		c := g.deck[id]
		r := int(c.R)
		wind += flagInt(int(c.S) == g.breeze)
		small += flagInt(r <= 6)
		red += int(c.S & 1)
		aces += flagInt(r == 14)
		faces += flagInt(r >= 11 && r <= 13)
		mid += flagInt(r >= 7 && r <= 9)
		coated += flagInt(c.Foil > 0)
		colors += flagInt(suits[c.S] == 0)
		suits[c.S]++
		most = max(most, suits[c.S])
		dead := hz == hzEclipse && r > 10 || hz == hzShallow && r <= 6 || hz == hzMirage && i == 0
		repeat := 1
		if g.has(rSeal) && i == scoring-1 {
			repeat++
			src |= 1 << rSeal
		}
		if g.has(rTwins) && r <= 6 {
			repeat++
			src |= 1 << rTwins
		}
		if !dead {
			a += repeat * (min(10, r) + flagInt(r == 14))
			source |= src
		}
		if hz == hzRust || c.Foil == 0 || c.Foil == 4 || c.Foil == 5 {
			continue
		}
		source |= src
		if g.has(rEcho) {
			repeat *= 2
			source |= 1 << rEcho
		}
		switch c.Foil {
		case 1:
			a += 50 * repeat
		case 2:
			b += float64(10 * repeat)
		case 3:
			for j := 0; j < repeat; j++ {
				b *= 1.5
			}
		case 6:
			b += float64(4 * (1 + int(c.Spark)) * repeat)
		}
	}
	if hz != hzRust {
		for i := 0; i < salt; i++ {
			b *= 1.25
		}
	}
	gain := 0
	if hz != hzRain {
		gain = (wind*(1+flagInt(g.has(rFoam))) + flagInt(wind > 0 && g.has(rWind))) * (1 + flagInt(g.ship == 4))
	}
	stored := g.tide - 3*flagInt(boost)
	for _, slot := range g.items[:g.count] {
		k := slot
		if k == rMirage {
			k = g.mirror
		}
		oldA, oldB := a, b
		switch k {
		case rLight:
			b += 5
		case rHook:
			b += float64(5 * small)
		case rRope:
			b += float64(8 * p.pairs)
		case rHelm:
			if g.last == h {
				b *= 2
			}
		case rAnchor:
			a += 30 * g.throws
		case rShells:
			b += float64(4 * red)
		case rOwl:
			a += 30 * (count - red)
		case rSextant:
			if h == 4 || h == 8 {
				b *= 3
			}
		case rMoon:
			b *= pow0[min(aces, 2)]
		case rJar:
			a += 5 * (g.used + 3*flagInt(boost))
		case rFlare:
			if boost {
				b *= 2
			}
		case rSail:
			b += float64(7 * wind)
		case rChart:
			a += 12*min(9, level) + 50*flagInt(scoring == 5)
		case rCoral:
			if h == 5 || h == 8 || h >= 10 {
				b *= 2.5
			}
		case rCompass:
			b *= 1 + float64(min(4, g.leg/3))*.3 + .8*float64(flagInt(scoring == 5))
		case rPearl:
			if scoring < 3 {
				b *= 2
			}
		case rBell:
			if g.round == 0 {
				b += 15
			}
		case rCrown:
			b += float64(6 * faces)
		case rShark:
			if p.n >= 3 {
				b *= 3
			}
		case rAlbatross:
			b += float64(12 * g.round)
		case rInk:
			b += float64(3 * min(10, g.coins/5))
		case rFurnace:
			b += float64(6 * g.removed)
		case rSiren:
			b *= pow1[heldHearts]
		case rDice:
			b = max(1, b*g.dice)
		case rWreck:
			b *= 1 + .6*float64(g.broke)
		case rHeart:
			b += float64(4 * stored)
		case rDrum:
			b += float64(9 * g.discards)
		case rNet:
			a += 12 * g.dumped
		case rLantern:
			a += 55 * heldFaces
		case rIce:
			if hz != hzRust {
				b *= pow0[heldFoils]
			}
		case rSurge:
			if gain >= 2 {
				b *= 2.5
			}
		case rGeyser:
			if stored+gain >= g.capacity() {
				b *= 3
			}
		case rSpindle:
			b += float64(6 * colors)
		case rPrism:
			if colors == 4 {
				b *= 5
			}
		case rSchool:
			if most >= 3 {
				b += 24
			}
		case rReefstone:
			b *= pow1[mid]
		case rMaps:
			a += 40 * bits.OnesCount16(g.history)
		case rKnot:
			if g.last >= 0 && g.last != h {
				b *= 2.8
			}
		case rSharkfin:
			b += float64(6 * min(10, g.trips))
		case rShoal:
			if small == count {
				b *= 3
			}
		case rChest:
			b *= 1 + .45*float64(min(8, g.coins/10))
		case rCoinflip:
			if g.coins <= 4 {
				b *= 3
			}
		case rBarrel:
			if g.plays == 1 {
				b *= 4
			}
		case rFlag:
			a += 12 * max(0, 52-g.size)
		case rGlass:
			if hz != hzRust {
				b *= pow0[coated]
			}
		case rRudder:
			if bits.OnesCount8(p.mask) == 5 {
				b += float64(10 * (5 - scoring))
			}
		case rDock:
			b += float64(3 * g.edits)
		case rHarpoon:
			if h == 4 || h == 8 {
				a += (32 - g.trial.harpoonCut) * scoring
			}
		case rAstrolabe:
			if h >= 6 {
				b *= 4
			}
		case rChain:
			b *= 1 + .55*float64(bits.OnesCount64(source))
		}
		if a != oldA || b != oldB || k == rDice {
			source |= 1 << slot
		}
	}
	p.wave = bits.OnesCount64(source) >= 3 || h >= 4 || gain >= 2 || g.rig >= 2
	if bits.OnesCount64(source) == 5 && !g.trial.noChorus {
		b *= 2
	}
	if g.wave >= 3 {
		b *= float64(2 + flagInt(g.rig >= 1))
	}
	if g.rig >= 3 && hz != calm && g.round == 0 {
		b *= 2
	}
	if boost {
		b *= 2
	}
	switch hz {
	case hzHeadwind:
		if g.leg >= 24 && boost && bits.OnesCount8(p.mask) == 5 {
			b = max(1, b*.05)
		}
	case hzWhale:
		if g.round == 0 {
			b = max(1, b*.5)
		}
	case hzDeep:
		if g.throws > 0 {
			b = max(1, b*.7)
		}
	case hzTax:
		b = max(1, b*(1-min(.5, float64(g.coins)/100)))
	}
	p.points = int(float64(a)*b + 1e-8)
	p.gain = gain
	return p
}
