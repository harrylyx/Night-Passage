package main

import (
	"math"
	"math/bits"
	"strconv"
)

// Sample one actual decision per reached stage. This retains the card
// modifiers, tide, money and discard history of the eight build pilots.
type position struct {
	g    Game
	mask uint8
}

func positions(prefix string, n int) []position {
	pool := make([]position, 0, n*8*20)
	for h := 0; h < 8; h++ {
		for i := 0; i < n; i++ {
			g := start(prefix+strconv.Itoa(i), 0, 0)
			rng := hash(g.seed + "-decision")
			for {
				var chosen position
				for g.score < g.goal && g.plays > 0 && g.n > 0 {
					before := g
					if !g.act(builder, h) {
						break
					}
					if g.round > before.round && sample(&rng, g.round) == 0 {
						chosen = position{before, g.chosen}
					}
				}
				if chosen.mask != 0 {
					pool = append(pool, chosen)
				}
				if g.score < g.goal || g.leg == 23 {
					break
				}
				style := h
				g.port(builder, &style, false)
				g.leg++
				g.deal()
			}
		}
	}
	return pool
}

type Effect struct {
	N, Positive int
	LogRatio    float64
}

func (e *Effect) add(ratio float64) {
	e.N++
	e.LogRatio += math.Log(ratio)
	if ratio > 1 {
		e.Positive++
	}
}
func (e Effect) ratio() float64 { return math.Exp(e.LogRatio / float64(max(e.N, 1))) }

type Bench struct {
	Gear    [relicCount]Effect
	Pairs   [relicCount][relicCount]Effect
	Pool, N int
}

func (g *Game) benchScore(mask uint8) int {
	g.prepare()
	g.tide = min(g.tide, g.capacity())
	p := g.pattern(mask)
	p.boost = g.tide >= 3 && g.hz != hzSilence
	if !g.allowed(p) {
		return 0
	}
	return g.evaluate(p, p.boost).points
}

// For every draw of five instruments compute five leave-one-out scores.
// Pair interaction = score(AB)*score(neither)/(score(A)*score(B)), with
// three common instruments held fixed. No score-only estimate for purchases.
func combinations(prefix string, count int) *Bench {
	b := new(Bench)
	if count == 0 {
		return b
	}
	pool := positions(prefix, min(128, 1+count/500))
	b.Pool = len(pool)
	rng := hash(prefix + "-combos")
	for b.N < count {
		pos := &pool[sample(&rng, len(pool))]
		g := pos.g
		g.count = 0
		g.owned = 0
		for g.count < 5 {
			k := sample(&rng, relicCount)
			if !g.has(k) {
				g.items[g.count] = k
				g.count++
				g.owned |= 1 << k
			}
		}
		full := g.benchScore(pos.mask)
		if full == 0 {
			continue
		}
		b.N++
		var single [5]int
		for i, k := range g.items {
			less := g
			less.owned &^= 1 << k
			less.count--
			copy(less.items[i:], g.items[i+1:])
			single[i] = less.benchScore(pos.mask)
			if single[i] > 0 {
				b.Gear[k].add(float64(full) / float64(single[i]))
			}
		}
		for i, k := range g.items {
			for j := i + 1; j < 5; j++ {
				if single[i] == 0 || single[j] == 0 {
					continue
				}
				l := g.items[j]
				less := g
				less.count = 0
				less.owned &^= 1<<k | 1<<l
				for _, x := range g.items {
					if x != k && x != l {
						less.items[less.count] = x
						less.count++
					}
				}
				without := less.benchScore(pos.mask)
				if without > 0 {
					b.Pairs[min(k, l)][max(k, l)].add(float64(full) * float64(without) / (float64(single[i]) * float64(single[j])))
				}
			}
		}
	}
	return b
}
func keysOf(mask uint64) []string {
	var parts []string
	for mask != 0 {
		parts = append(parts, relicNames[bits.TrailingZeros64(mask)])
		mask &= mask - 1
	}
	return parts
}
