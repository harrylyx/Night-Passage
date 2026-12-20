package main

import (
	"math/bits"
	"strconv"
)

const (
	novice = iota
	greedy
	skilled
	builder
	expert
)

var policyNames = []string{"新手", "即时最高分", "熟练", "构筑", "两手前瞻"}
var subsets [9][]uint8

func init() {
	for n := 1; n <= 8; n++ {
		for i := 1; i < 1<<n; i++ {
			if bits.OnesCount8(uint8(i)) <= 5 {
				subsets[n] = append(subsets[n], uint8(i))
			}
		}
	}
}
func (g *Game) best(policy int, boost bool) (Play, Play) {
	var top, second Play
	best, runner := -1, -1
	// Outside these cases a kicker can only lose held bonuses. Its scoring
	// subset comes earlier in mask order and wins all equal-score ties.
	kickers := g.has(rRudder) || g.hz == hzTempest || g.hz == hzReef || g.has(rHarpoon)
	for _, mask := range subsets[g.n] {
		p := g.pattern(mask)
		p.boost = boost
		if (!kickers && p.scoring != mask) || !g.allowed(p) {
			continue
		}
		p = g.evaluate(p, boost)
		value := p.points
		switch policy {
		case novice:
			value += p.h * (1 << 49)
		case skilled:
			value += p.gain * 15
		case builder, expert:
			value += p.gain * 10
		}
		if value > best {
			if top.scoring != p.scoring {
				runner, second = best, top
			}
			best, top = value, p
		} else if policy == expert && p.scoring != top.scoring && value > runner {
			runner, second = value, p
		}
	}
	return top, second
}

// Compare two moves on the same two independent samples from the unseen
// cards. The actual order of the draw pile never reaches the planner.
func (g *Game) plan(top, alt Play) Play {
	if top.boost {
		plain := g.evaluate(top, false)
		if g.allowed(plain) && g.score+plain.points >= g.goal {
			return plain
		}
	}
	if g.plays == 1 || alt.mask == 0 || g.score+top.points >= g.goal {
		return top
	}
	possible := *g
	var unseen [80]bool
	for _, id := range g.stack[:g.left] {
		unseen[id] = true
	}
	j := 0
	for id, ok := range unseen {
		if ok {
			possible.stack[j] = id
			j++
		}
	}
	state := hash(g.seed + "-plan-" + strconv.Itoa(g.leg) + "-" + strconv.Itoa(g.round))
	var values [2]int
	for rep := 0; rep < 2; rep++ {
		shuffle(possible.stack[:possible.left], &state)
		for i, p := range [2]Play{top, alt} {
			branch := possible
			branch.play(p)
			sum := p.points
			if branch.score < branch.goal {
				next, _ := branch.best(greedy, branch.tide >= 3 && branch.hz != hzSilence)
				sum += next.points
			}
			values[i] += min(g.goal-g.score, sum)
		}
	}
	if values[1] > values[0] {
		return alt
	}
	return top
}
func (g *Game) dropMask(style int, p Play) uint8 {
	var counts [15]int
	var first [15]uint8
	for i, id := range g.hand[:g.n] {
		r := g.deck[id].R
		counts[r]++
		if first[r] == 0 {
			first[r] = 1 << i
		}
	}
	keep := p.mask
	if style == 4 {
		keep = 0
		for i := 0; i < 10; i++ {
			var m uint8
			for j := 0; j < 5; j++ {
				m |= first[(i+j+12)%13+2]
			}
			if bits.OnesCount8(m) > bits.OnesCount8(keep) {
				keep = m
			}
		}
	}
	limit := 5
	if g.hz == hzFrost {
		limit = 2
	}
	var mask uint8
	for i, id := range g.hand[:g.n] {
		c := g.deck[id]
		drop := keep&(1<<i) == 0
		switch style {
		case 5:
			drop = c.S != 1
		case 2, 3, 6, 7:
			drop = counts[c.R] < 2
		}
		if drop {
			mask |= 1 << i
			limit--
			if limit == 0 {
				break
			}
		}
	}
	return mask
}
func (g *Game) act(policy, style int) bool {
	boost := g.tide >= 3 && g.hz != hzSilence
	p, alt := g.best(policy, boost)
	if p.mask == 0 {
		if g.left == 0 {
			return false
		}
		if g.throws == 0 && g.tide >= 2 {
			g.tide -= 2
			g.used += 2
			g.throws++
		}
		return g.discard(g.dropMask(-1, p))
	}
	behind := p.points*g.plays < g.goal-g.score
	want := behind && p.h < 2
	if policy >= builder {
		charging := style == 0 && (g.has(rDrum) || g.has(rNet) || g.has(rPhantom)) && p.points < g.goal-g.score
		want = charging || behind && p.h != style
	}
	if policy == novice {
		want = p.h == 0
	}
	if want && g.throws > 0 && g.discard(g.dropMask(style, p)) {
		return true
	}
	if policy == expert {
		p = g.plan(p, alt)
	}
	g.play(p)
	return true
}

type Scenario struct {
	name                      string
	policy, style, ship, mode int
	reroll                    bool
}

// A voyage always stops at the campaign boundary, including the final payout.
func simulate(seed string, s Scenario, stats *Stats, visit func(*Game)) Game {
	return voyage(seed, s, stats, visit, adjustments{})
}

func voyage(seed string, s Scenario, stats *Stats, visit func(*Game), trial adjustments) Game {
	g := start(seed, s.ship, s.mode)
	g.trial = trial
	style := s.style
	for {
		for g.score < g.goal && g.plays > 0 && g.n > 0 {
			if !g.act(s.policy, style) {
				break
			}
		}
		if visit != nil {
			visit(&g)
		}
		won := g.score >= g.goal
		if stats != nil {
			stats.leg(&g, won)
			if won && g.leg >= 12 && g.last == s.style {
				stats.focus++
			}
		}
		if !won || g.leg == 23 {
			if stats != nil {
				stats.finish(&g, won, s.style)
			}
			return g
		}
		g.port(s.policy, &style, s.reroll)
		g.leg++
		g.deal()
	}
}
