package main

//go:generate node generate.cjs
//go:generate gofmt -w data.go

import (
	"math"
	"math/bits"
	"strconv"
)

// Each copy owns its entire deck, so speculative moves and workers are isolated.
type Card struct{ R, S, Foil, Spark uint8 }
type Game struct {
	trial                                                                    adjustments
	firstScore                                                               int
	wave, rig                                                                int
	peak                                                                     int
	seed                                                                     string
	rng                                                                      uint32
	ship, mode, leg, hz, goal, breeze, pinned                                int
	weather                                                                  [14]int
	coins, tide, used, broke, trips, edits, removed                          int
	level                                                                    [len(handNames)]int
	deck                                                                     [80]Card
	size                                                                     int
	salt                                                                     bool
	hand                                                                     [8]int
	stack                                                                    [80]int
	n, left                                                                  int
	score, record, plays, throws, round, last, prev, discards, dumped, ghost int
	history                                                                  uint16
	items                                                                    [5]int
	count                                                                    int
	ever                                                                     uint64
	chosen                                                                   uint8
	owned                                                                    uint64
	mirror                                                                   int
	dice                                                                     float64
	shop                                                                     Shop
	income, interest, spent, rerolls                                         int
}

func flagInt(ok bool) int {
	if ok {
		return 1
	}
	return 0
}
func hash(s string) uint32 {
	h := uint32(2166136261)
	for i := 0; i < len(s); i++ {
		h = (h ^ uint32(s[i])) * 16777619
	}
	return h
}
func nextRand(state *uint32) uint32 {
	*state += 0x6d2b79f5
	t := (*state ^ (*state >> 15)) * (1 | *state)
	t ^= t + (t^(t>>7))*(61|t)
	return t ^ (t >> 14)
}
func sample(state *uint32, n int) int { return int(uint64(nextRand(state)) * uint64(n) >> 32) }
func (g *Game) draw(label string, n int) int {
	state := hash(g.seed + "-" + strconv.Itoa(g.leg) + "-" + label)
	return sample(&state, n)
}
func shuffle(a []int, rng *uint32) {
	for i := len(a) - 1; i > 0; i-- {
		j := sample(rng, i+1)
		a[i], a[j] = a[j], a[i]
	}
}
func start(seed string, ship, mode int) Game {
	g := Game{seed: seed, rng: hash(seed), ship: ship, mode: mode, coins: 4, pinned: -1, prev: -1}
	if ship == 1 {
		g.coins = 11
	}
	for i := range g.level {
		g.level[i] = 1
	}
	for i := 0; i < 52; i++ {
		r := uint8(i%13 + 2)
		if ship == 3 && r <= 4 {
			continue
		}
		g.deck[g.size] = Card{R: r, S: uint8(i / 13)}
		g.size++
	}
	for i := range g.weather {
		g.weather[i] = i + 1
	}
	shuffle(g.weather[:], &g.rng)
	if mode == 1 || mode == 2 {
		for i := 1; i < 8; i += 2 {
			g.weather[i] = hzSilence + (i/2+int(hash(seed)))%4
		}
	}
	g.deal()
	return g
}
func (g *Game) has(k int) bool { return g.owned&(1<<k) != 0 }
func (g *Game) capacity() int {
	if g.has(rHeart) {
		return 12
	}
	return 6
}
func (g *Game) charge(n int) { g.tide = min(g.capacity(), g.tide+n) }
func (g *Game) spend(n int) {
	g.coins -= n
	g.spent += n
	if n > 0 && g.coins == 0 {
		g.broke++
	}
}
func (g *Game) deal() {
	p, phase := g.leg/3, g.leg%3
	g.hz = calm
	if phase == 2 {
		g.hz = g.weather[p]
	}
	scale := 100.0
	if g.ship == 3 {
		scale = 112
	}
	if g.ship == 4 {
		scale = 125
	}
	difficulty := modeScale[g.mode]
	if g.mode == 2 {
		difficulty = 1.4 + .15*float64(min(3, p))
	}
	if g.mode == 1 {
		difficulty = 1.21 + .08*float64(min(3, p))
	}
	g.goal = int(math.Ceil(float64(targets[p])*float64(phase+2)/2*scale*difficulty*goalScale/100 - 1e-8))
	g.breeze = sample(&g.rng, 4)
	if g.pinned >= 0 {
		g.breeze = g.pinned
	}
	g.throws = max(0, 3-2*flagInt(g.hz == hzChains)-flagInt(g.ship == 1 || g.ship == 3)-flagInt(g.mode == 2))
	g.plays = 4 - flagInt(g.hz == hzCurrent) - flagInt(g.shop.penalty)
	g.shop = Shop{}
	g.last, g.ghost = -1, -1
	if g.leg >= 12 && (g.trial.doubleLate || g.trial.doubleStorms && phase == 2) {
		g.goal *= 2
	}
	g.firstScore = 0
	g.peak = 0
	g.round, g.score, g.discards, g.dumped = 0, 0, 0, 0
	g.n, g.left = 0, g.size
	for i := 0; i < g.size; i++ {
		g.stack[i] = i
	}
	shuffle(g.stack[:g.size], &g.rng)
	g.take(0)
	g.prepare()
}
func (g *Game) prepare() {
	g.mirror = -1
	if g.has(rMirage) {
		var eligible [5]int
		n := 0
		for _, k := range g.items[:g.count] {
			switch k {
			case rEcho, rPhantom, rSeal, rTwins, rCoin, rWind, rFoam, rBottle, rQuill, rMirage, rHarpoon:
				continue
			}
			eligible[n] = k
			n++
		}
		if n > 0 {
			g.mirror = eligible[g.draw("mirror"+strconv.Itoa(g.round), n)]
		}
	}
	if g.has(rDice) || g.mirror == rDice {
		g.dice = .5
		if g.draw("dice"+strconv.Itoa(g.round), 2) != 0 {
			g.dice = 4
		}
	}
}
func (g *Game) take(mask uint8) {
	n := 0
	for i := 0; i < g.n; i++ {
		if mask&(1<<i) == 0 {
			g.hand[n] = g.hand[i]
			n++
		}
	}
	for n < 8 && g.left > 0 {
		g.left--
		g.hand[n] = g.stack[g.left]
		n++
	}
	g.n = n
}
func (g *Game) discard(mask uint8) bool {
	if mask == 0 || g.throws == 0 || g.hz == hzToll && g.coins == 0 {
		return false
	}
	if g.hz == hzFrost && bits.OnesCount8(mask) > 2 {
		return false
	}
	if g.hz == hzToll {
		g.spend(1)
	}
	if g.ghost < 0 {
		g.ghost = g.hand[bits.TrailingZeros8(mask)]
	}
	var counts [4]int
	for m := mask; m != 0; m &= m - 1 {
		c := g.deck[g.hand[bits.TrailingZeros8(m)]]
		if c.Foil == 5 && g.hz != hzRain && g.hz != hzRust {
			g.charge(1)
		}
		counts[c.S]++
		if counts[c.S] == 3 && g.has(rBottle) && g.hz != hzRain {
			g.charge(2)
		}
	}
	g.discards++
	g.dumped += bits.OnesCount8(mask)
	g.throws--
	g.take(mask)
	return true
}
func (g *Game) play(p Play) {
	if g.round == 0 {
		g.firstScore = p.points
	}
	g.peak = max(g.peak, p.points)
	if g.wave >= 3 {
		g.wave = 0
	} else if p.wave {
		g.wave++
	}
	g.chosen = p.mask
	g.score += p.points
	g.record = max(g.record, p.points)
	if g.has(rQuill) && g.round == 0 && g.level[p.h] == 1 {
		g.level[p.h]++
	}
	if p.n >= 3 {
		g.trips++
	}
	if g.hz != hzRust {
		for m := p.scoring; m != 0; m &= m - 1 {
			c := &g.deck[g.hand[bits.TrailingZeros8(m)]]
			if c.Foil == 6 {
				c.Spark++
			}
		}
		if g.has(rPhantom) && g.ghost >= 0 && g.deck[g.ghost].Foil == 6 {
			g.deck[g.ghost].Spark++
		}
	}
	g.plays--
	g.round++
	g.last = p.h
	if p.boost {
		g.tide -= 3
		g.used += 3
	}
	g.charge(p.gain)
	g.take(p.mask)
	if g.score >= g.goal {
		interest := min(5, g.coins/5)
		if g.ship == 5 {
			interest = 0
		}
		gain := 3 + g.leg%3 + g.plays + interest + 3*flagInt(g.has(rCoin))
		g.coins += gain
		g.income += gain
		g.interest += interest
		g.prev = p.h
		g.history |= 1 << p.h
	} else {
		g.prepare()
	}
}
