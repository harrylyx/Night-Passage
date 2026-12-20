package main

import (
	"math"
	"math/bits"
	"sort"
	"strconv"
	"sync"
)

type Count struct{ N, W int }

func (c *Count) add(w bool)   { c.N++; c.W += flagInt(w) }
func (c Count) rate() float64 { return 100 * float64(c.W) / float64(max(1, c.N)) }
func (c Count) interval() (float64, float64) {
	n := float64(max(1, c.N))
	p := c.rate() / 100
	z := 1.96
	mid := (p + z*z/(2*n)) / (1 + z*z/n)
	span := z * math.Sqrt(p*(1-p)/n+z*z/(4*n*n)) / (1 + z*z/n)
	return 100 * max(0, mid-span), 100 * min(1, mid+span)
}

type Leg struct {
	Count
	Scores             []int
	Goal, Coins, Plays int
	Double, Tenfold    int
}
type Stats struct {
	Count
	Stages                                                              [24]Leg
	Storms                                                              [stormCount]Count
	Obtained                                                            [relicCount]Count
	Hands                                                               [len(handNames)]int
	Builds                                                              map[uint64]int
	Scores                                                              []int
	Cleared, Cash, Interest, Income, Spent, Refresh, Refreshed, Focused int
	focus                                                               int
}

func (s *Stats) leg(g *Game, won bool) {
	l := &s.Stages[g.leg]
	l.add(won)
	l.Double += flagInt(g.peak >= 2*g.goal)
	l.Tenfold += flagInt(g.peak >= 10*g.goal)
	l.Coins += g.coins
	l.Goal = g.goal
	l.Plays += g.round
	l.Scores = append(l.Scores, g.score)
	if g.hz > 0 {
		s.Storms[g.hz].add(won)
	}
	if won {
		s.Cleared++
		if g.leg >= 12 {
			s.Hands[g.last]++
		}
	}
}
func (s *Stats) finish(g *Game, won bool, h int) {
	s.add(won)
	s.Cash += g.coins
	s.Interest += g.interest
	s.Income += g.income
	s.Spent += g.spent
	s.Refresh += g.rerolls
	if g.rerolls > 0 {
		s.Refreshed++
	}
	s.Scores = append(s.Scores, g.record)
	for m := g.ever; m != 0; m &= m - 1 {
		s.Obtained[bits.TrailingZeros64(m)].add(won)
	}
	if won {
		if h >= 0 && s.focus >= 6 {
			s.Focused++
		}
		if s.Builds == nil {
			s.Builds = make(map[uint64]int)
		}
		s.Builds[g.owned]++
	}
	s.focus = 0
}
func (s *Stats) merge(o *Stats) {
	s.N += o.N
	s.W += o.W
	s.Cleared += o.Cleared
	s.Cash += o.Cash
	s.Interest += o.Interest
	s.Income += o.Income
	s.Spent += o.Spent
	s.Refresh += o.Refresh
	s.Refreshed += o.Refreshed
	s.Focused += o.Focused
	for i, v := range o.Stages {
		a := &s.Stages[i]
		a.N += v.N
		a.W += v.W
		a.Coins += v.Coins
		a.Plays += v.Plays
		a.Double += v.Double
		a.Tenfold += v.Tenfold
		a.Goal = max(a.Goal, v.Goal)
		a.Scores = append(a.Scores, v.Scores...)
	}
	for i, v := range o.Storms {
		s.Storms[i].N += v.N
		s.Storms[i].W += v.W
	}
	for i, v := range o.Obtained {
		s.Obtained[i].N += v.N
		s.Obtained[i].W += v.W
	}
	for i, v := range o.Hands {
		s.Hands[i] += v
	}
	s.Scores = append(s.Scores, o.Scores...)
	if s.Builds == nil {
		s.Builds = make(map[uint64]int)
	}
	for k, v := range o.Builds {
		s.Builds[k] += v
	}
}
func (s *Stats) sort() {
	sort.Ints(s.Scores)
	for i := range s.Stages {
		sort.Ints(s.Stages[i].Scores)
	}
}
func percentile(sorted []int, p int) int {
	if len(sorted) == 0 {
		return 0
	}
	return sorted[(len(sorted)*p-1)/100]
}

type Result struct {
	Scenario
	*Stats
	wins []bool
}

func run(s Scenario, n, workers int, prefix string) Result {
	var wg sync.WaitGroup
	workers = min(n, workers)
	partial := make([]Stats, workers)
	wins := make([]bool, n)
	for w := 0; w < workers; w++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for i := w; i < n; i += workers {
				g := simulate(prefix+strconv.Itoa(i), s, &partial[w], nil)
				wins[i] = g.leg == 23 && g.score >= g.goal
			}
		}()
	}
	wg.Wait()
	all := new(Stats)
	for i := range partial {
		all.merge(&partial[i])
	}
	all.sort()
	return Result{s, all, wins}
}
