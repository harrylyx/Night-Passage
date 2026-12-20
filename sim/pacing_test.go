package main

import (
	"encoding/csv"
	"os"
	"path/filepath"
	"reflect"
	"strconv"
	"testing"
)

func TestHarpoonVariants(t *testing.T) {
	g := start("FORK", 0, 0)
	g.add(rHarpoon)
	// 2 through 6 in mixed suits
	for i, id := range g.hand[:5] {
		g.deck[id] = Card{R: uint8(i + 2), S: uint8(i % 4)}
	}
	for _, x := range []struct {
		trial adjustments
		four  int
		bonus int
	}{
		{adjustments{}, 4, 32}, {adjustments{harpoonCut: 16}, 4, 16}, {adjustments{harpoonCut: 32}, 4, 0}, {adjustments{fiveOnly: true}, 0, 32},
	} {
		g.trial = x.trial
		if g.pattern(15).h != x.four || g.pattern(31).h != 4 {
			t.Fatal(x)
		}
		if p := g.evaluate(g.pattern(31), false); p.points != (30+20+x.bonus*5)*4 {
			t.Fatal(x, p)
		}
	}
}
func TestPacingBaseline(t *testing.T) {
	// SEA0..199 from the browser-engine pilot with the release dye limit.
	for _, tc := range []struct{ style, wins, late, one, ten int }{
		{4, 147, 1785, 1682, 1147}, {5, 175, 2134, 1643, 689},
	} {
		s := Scenario{policy: builder, style: tc.style}
		a := paceBatch(s, adjustments{}, "SEA", 200, 4)
		if !reflect.DeepEqual(a, paceBatch(s, adjustments{}, "SEA", 200, 1)) {
			t.Fatal("worker count changed outcomes")
		}
		var late outcomes
		wins := 0
		for i, v := range a {
			wins += flagInt(v.cleared == 24)
			for j := 12; j < min(24, v.cleared+1); j++ {
				late.add(&v, j)
			}
			other := track("SEA"+strconv.Itoa(i), s, adjustments{doubleLate: true})
			if !reflect.DeepEqual(v.first[:12], other.first[:12]) || min(v.cleared, 12) != min(other.cleared, 12) {
				t.Fatal("late targets changed opening", i)
			}
		}
		if wins != tc.wins || len(late.ratios) != tc.late || late.one != tc.one || late.ten != tc.ten {
			t.Fatal(tc, wins, len(late.ratios), late.one, late.ten)
		}
	}
}
func TestDyeRules(t *testing.T) {
	for _, c := range []struct {
		trial       adjustments
		edits, cost int
	}{
		{adjustments{repeatDye: true}, 2, 4}, {adjustments{}, 1, 2}, {adjustments{repeatDye: true, dyeExtra: 2}, 2, 6}, {adjustments{repeatDye: true, dyeExtra: 4}, 2, 8},
	} {
		g := start("DYE", 0, 0)
		g.trial = c.trial
		g.coins = 10
		g.refit(5)
		if g.edits != c.edits || g.coins != 10-c.cost {
			t.Fatal(c, g.edits, g.coins)
		}
	}
}
func TestPacingReport(t *testing.T) {
	dir := t.TempDir()
	if err := studyPacing(dir, "T", 8, 2); err != nil {
		t.Fatal(err)
	}
	file, err := os.Open(filepath.Join(dir, "pacing.csv"))
	if err != nil {
		t.Fatal(err)
	}
	defer file.Close()
	rows, err := csv.NewReader(file).ReadAll()
	if err != nil {
		t.Fatal(err)
	}
	base := map[string]int{}
	for _, r := range rows[1:] {
		number := func(i int) int {
			v, e := strconv.Atoi(r[i])
			if e != nil {
				t.Fatal(e)
			}
			return v
		}
		if r[2] == "基线" {
			base[r[1]] = number(4)
		}
		if base[r[1]]+number(15)-number(16) != number(4) || number(20) > number(14) || number(14) > number(7) {
			t.Fatal(r)
		}
	}
}
