package main

import (
	"reflect"
	"strconv"
	"testing"
)

func TestStyles(t *testing.T) {
	for i, expected := range []int{14, 11, 18, 19, 13, 19, 17, 12} {
		wins := 0
		for j := 0; j < 20; j++ {
			g := simulate("SEA"+strconv.Itoa(j), Scenario{policy: builder, style: i}, nil, nil)
			if g.leg == 23 && g.score >= g.goal {
				wins++
			}
		}
		if wins != expected {
			t.Errorf("style %v wins %v, expected %v", i, wins, expected)
		}
	}
}
func BenchmarkRun(b *testing.B) {
	for _, k := range []int{skilled, builder, expert} {
		b.Run(policyNames[k], func(b *testing.B) {
			for i := 0; i < b.N; i++ {
				simulate("SEA"+strconv.Itoa(i), Scenario{policy: k, style: -1}, nil, nil)
			}
		})
	}
}

func TestParallelAndAccounting(t *testing.T) {
	for _, s := range scenarios() {
		one := run(s, 12, 1, "ALT")
		many := run(s, 12, 4, "ALT")
		if !reflect.DeepEqual(one, many) {
			t.Fatal(s.name, "changed with number of workers")
		}
		seedMoney := 4
		if s.ship == 1 {
			seedMoney = 11
		}
		if seedMoney*one.N+one.Income-one.Spent != one.Cash {
			t.Fatal(s.name, "ledger mismatch")
		}
		reaches := one.N
		for _, leg := range one.Stages {
			if leg.N != reaches {
				t.Fatal(s.name, "missing stages")
			}
			reaches = leg.W
		}
		if reaches != one.W {
			t.Fatal(s.name, "inconsistent wins")
		}
	}
}

func TestComboSampler(t *testing.T) {
	b := combinations("FIX", 500)
	seen := 0
	for _, c := range b.Gear {
		seen += c.N
	}
	if seen > 2500 || seen < 2400 {
		t.Fatal("unexpected usable samples", seen)
	}
	if b.Gear[rCoin].ratio() != 1 {
		t.Fatal("economic relic changed single-hand score")
	}
}
