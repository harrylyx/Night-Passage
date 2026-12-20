package main

import "strconv"

type Shop struct {
	stock                      [5]int
	lessons                    [2]int
	foil, refresh, repairs     int
	crate, pack, penalty, dyed bool
}

func (g *Game) price(x int) int { return max(1, x-flagInt(g.ship == 5)) }
func (g *Game) pick(label string, rare bool, exclude uint64) int {
	var a [relicCount]int
	n := 0
	for k := rPhantom; k < relicCount; k++ {
		if (g.owned|exclude)&(1<<k) == 0 && (!rare || prices[k] >= 7) {
			a[n] = k
			n++
		}
	}
	return a[g.draw(label, n)]
}
func (g *Game) gifts() [3]int {
	a := g.pick("cache", true, 0)
	b := g.pick("cache1", false, 1<<a)
	return [3]int{a, b, g.pick("cache2", false, 1<<a|1<<b)}
}
func (g *Game) restock() {
	s := &g.shop
	if s.refresh == 0 {
		s.refresh = 5
	}
	var pool [24]int
	n := 0
	for k := 0; k < rPhantom; k++ {
		if !g.has(k) {
			pool[n] = k
			n++
		}
	}
	shuffle(pool[:n], &g.rng)
	copy(s.stock[:3], pool[:3])
	n = 0
	for h := 0; h < 9; h++ {
		if h != g.last {
			pool[n] = h
			n++
		}
	}
	shuffle(pool[:n], &g.rng)
	s.lessons = [2]int{g.last, pool[0]}
	s.foil = 1 + sample(&g.rng, 3)
	prefix := "gear" + strconv.Itoa(s.refresh)
	s.stock[3] = g.pick(prefix+"-0", false, 0)
	s.stock[4] = g.pick(prefix+"-1", false, 1<<s.stock[3])
	// Later ports prioritize new instruments while the full classic pool remains in rotation.
	if g.leg >= 2 {
		taken := uint64(1<<s.stock[3] | 1<<s.stock[4])
		s.stock[2] = g.pick(prefix+"-2", false, taken)
		if g.leg >= 5 {
			s.stock[1] = g.pick(prefix+"-3", false, taken|1<<s.stock[2])
		}
	}
}
func (g *Game) add(k int) {
	g.items[g.count] = k
	g.count++
	g.owned |= 1 << k
	g.ever |= 1 << k
	for i, x := range g.shop.stock {
		if k == x {
			g.shop.stock[i] = -1
		}
	}
}
func (g *Game) sell(i int) {
	k := g.items[i]
	g.coins += prices[k] / 2
	g.income += prices[k] / 2
	g.owned &^= 1 << k
	copy(g.items[i:], g.items[i+1:g.count])
	g.count--
	g.charge(0)
}
func (g *Game) lesson(h int, custom bool, reserve int) bool {
	for i, v := range g.shop.lessons {
		if v == h && g.coins >= lessonPrice+reserve {
			g.spend(lessonPrice)
			g.shop.lessons[i] = -1
			g.level[h]++
			return true
		}
	}
	if custom && !g.shop.pack && g.coins >= 4+reserve {
		g.shop.pack = true
		g.spend(4)
		g.level[h]++
		return true
	}
	return false
}
func (g *Game) yard(op string, id, value int) bool {
	price := costs[op]
	if op == "dye" && g.shop.dyed {
		if !g.trial.repeatDye {
			return false
		}
		price += g.trial.dyeExtra
	}
	if g.coins < price || g.shop.repairs >= 2 || id < 0 || id >= g.size {
		return false
	}
	c := &g.deck[id]
	switch op {
	case "remove":
		if g.size <= 24 {
			return false
		}
		copy(g.deck[id:], g.deck[id+1:g.size])
		g.size--
		g.removed++
	case "rank":
		if value < 2 || value > 14 || int(c.R) == value {
			return false
		}
		c.R = uint8(value)
	case "dye":
		if value < 0 || value > 3 || int(c.S) == value {
			return false
		}
		c.S = uint8(value)
		g.shop.dyed = true
	case "enchant":
		if value < 1 || value > 6 || int(c.Foil) == value {
			return false
		}
		c.Foil = uint8(value)
		c.Spark = 0
		if value == 4 {
			g.salt = true
		}
	default:
		panic("unsupported refit policy")
	}
	g.shop.repairs++
	g.edits++
	g.spend(price)
	return true
}
func (g *Game) refit(h int) {
	switch h {
	case 1, 5:
		if g.trial.noDye {
			return
		}
		for i := 0; i < g.size; i++ {
			if g.deck[i].S != 1 && (!g.yard("dye", i, 1) || !g.trial.repeatDye) {
				break
			}
		}
	case 3, 4:
		for j := 0; j < 2-flagInt(g.trial.oneRemove); j++ {
			i := 0
			for k := 1; k < g.size; k++ {
				if g.deck[k].R < g.deck[i].R {
					i = k
				}
			}
			if !g.yard("remove", i, 0) {
				break
			}
		}
	case 2, 6, 7:
		for i := 0; i < g.size && g.shop.repairs < 2; i++ {
			if g.deck[i].R < 11 {
				r := 14
				if h != 7 {
					r -= i % 3
				}
				g.yard("rank", i, r)
			}
		}
	case 0:
		for i := 0; i < g.size; i++ {
			if g.deck[i].Foil == 0 {
				g.yard("enchant", i, 2)
				break
			}
		}
	}
}

var factors = uint64(1<<rSiren | 1<<rIce | 1<<rPearl | 1<<rChain | 1<<rCompass | 1<<rHelm | 1<<rPrism | 1<<rShark | 1<<rSextant | 1<<rCoral | 1<<rSurge | 1<<rFlare | 1<<rGeyser | 1<<rAstrolabe | 1<<rMoon)
var general = []int{rCompass, rPearl, rChart, rAnchor, rHelm, rFlare, rRope, rCoin, rBell, rJar, rWind, rInk, rLight}

func index(order []int, k int) int {
	for i, x := range order {
		if k == x {
			return i
		}
	}
	return len(order)
}
func (g *Game) purchase(priority []int, cache bool, reserve int) {
	var offers [3]int
	if cache {
		offers = g.gifts()
	}
	for rank, k := range priority {
		if g.has(k) {
			continue
		}
		slot := index(g.shop.stock[:], k)
		pack := slot == 5
		cost := g.price(prices[k])
		if pack {
			if !cache || g.shop.crate || index(offers[:], k) == 3 {
				continue
			}
			cost = 6
		}
		if g.coins < cost+reserve {
			continue
		}
		if g.count == 5 {
			worst, ix := -1, 0
			for i, v := range g.items {
				if j := index(priority, v); j > worst {
					worst = j
					ix = i
				}
			}
			if worst <= rank {
				continue
			}
			g.sell(ix)
		}
		if pack {
			now := g.gifts()
			if index(now[:], k) == 3 {
				continue
			}
			g.shop.crate = true
		}
		g.add(k)
		g.spend(cost)
	}
	// Stable partition: flat bonuses before multiplying bonuses.
	for i := 1; i < g.count; i++ {
		for j := i; j > 0 && factors&(1<<g.items[j]) == 0 && factors&(1<<g.items[j-1]) != 0; j-- {
			g.items[j], g.items[j-1] = g.items[j-1], g.items[j]
		}
	}
}
func (g *Game) upgradeRig() {
	if !buyRig || g.leg < 2 || g.rig >= 3 {
		return
	}
	cost := 16 + 8*g.rig
	if g.coins >= cost+8 {
		g.spend(cost)
		g.rig++
	}
}
func (g *Game) port(policy int, style *int, reroll bool) {
	g.restock()
	defer g.upgradeRig()
	if g.ship == 2 && g.leg%3 == 2 && g.count < 5 {
		g.add(g.pick("pirate", true, 0))
	}
	if policy == novice || policy == greedy {
		// Neither starter policy sells items, uses the yard, or hunts a combo.
		if policy == novice {
			g.lesson(g.last, false, 0)
		}
		for _, k := range g.shop.stock {
			if k >= 0 && g.count < 5 && g.coins >= g.price(prices[k]) {
				g.add(k)
				g.spend(g.price(prices[k]))
				if policy == novice {
					break
				}
			}
		}
		if policy == greedy {
			g.lesson(g.last, false, 0)
		}
		return
	}
	if policy == skilled {
		g.purchase(general, false, 0)
		for _, h := range []int{1, 0, 2, 5, 4} {
			g.lesson(h, false, 0)
		}
		if reroll && g.coins >= 25+g.price(g.shop.refresh) && !g.has(rCompass) {
			g.spend(g.price(g.shop.refresh))
			g.shop.refresh++
			g.rerolls++
			g.restock()
			g.purchase(general, false, 0)
			g.lesson(1, false, 0)
		}
		return
	}
	if *style < 0 {
		// Commit using only the visible opening shop and the hand that just won.
		best := -1
		for h, order := range orders {
			score := 4 * flagInt(h == g.last)
			for _, k := range g.shop.stock {
				score += max(0, 6-index(order, k))
			}
			if score > best {
				*style = h
				best = score
			}
		}
	}
	h := *style
	switch g.draw("event", 5) {
	case 1:
		if g.leg > 2 {
			g.coins += 8
			g.income += 8
			g.shop.penalty = true
		}
	case 2:
		if h == 1 || h == 5 {
			g.pinned = 1
		}
	}
	order := orders[h]
	if g.trial.order != nil {
		order = g.trial.order
	}
	g.purchase(order, true, 0)
	g.lesson(h, true, 0)
	g.refit(h)
}
