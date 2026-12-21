package main

import (
	"bufio"
	"bytes"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"slices"
	"testing"
)

func TestRulesCurrent(t *testing.T) {
	data, err := os.ReadFile("../rules/fleet.js")
	if err != nil {
		t.Fatal(err)
	}
	if fmt.Sprintf("%x", sha256.Sum256(data)) != version {
		t.Fatal("fleet.js changed: run go generate and verify parity before benchmarking")
	}
}
func snapshot(g *Game) json.RawMessage {
	cards := make([][4]int, g.size)
	for i, c := range g.deck[:g.size] {
		cards[i] = [4]int{int(c.R), int(c.S), int(c.Foil), int(c.Spark)}
	}
	b, _ := json.Marshal([]any{g.leg, g.score, g.goal, g.coins, g.tide, g.record, g.rng, g.size, g.wave, g.rig, g.plays, g.throws, g.items[:g.count], g.level, g.hand[:g.n], g.stack[:g.left], cards})
	return b
}
func TestParity(t *testing.T) {
	cmd := exec.Command("node", "verify.cjs")
	cmd.Stderr = os.Stderr
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	if err = cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer cmd.Process.Kill()
	scan := bufio.NewScanner(stdout)
	legs, trials, runs := 0, 0, 0
	for scan.Scan() {
		var x struct {
			Seed                                                   string
			Legs                                                   []json.RawMessage
			H, Ship, Mode, Hz, Leg, Round, Wave, Rig, Points, Gain int
			Ids, Items                                             []int
			Levels                                                 [len(handNames)]int
			Cards                                                  [9][4]uint8
			Valid, Boost                                           bool
		}
		if err = json.Unmarshal(scan.Bytes(), &x); err != nil {
			t.Fatal(err)
		}
		if len(x.Legs) > 0 {
			i := 0
			runs++
			simulate(x.Seed, Scenario{policy: builder, style: x.H}, nil, func(g *Game) {
				if i >= len(x.Legs) || !bytes.Equal(snapshot(g), x.Legs[i]) {
					t.Fatalf("%s style %d leg %d diverged: %s", x.Seed, x.H, i+1, snapshot(g))
				}
				i++
				legs++
			})
			if i != len(x.Legs) {
				t.Fatal("premature end", x.Seed, x.H, i)
			}
			continue
		}
		g := start(x.Seed, x.Ship, x.Mode)
		g.hz = x.Hz
		g.leg = x.Leg
		g.wave = x.Wave
		g.rig = x.Rig
		g.round = x.Round
		g.plays = 4 - g.round
		g.history = 1<<4 | 1<<1
		g.prev = 1
		g.last = 2
		g.tide = 4
		g.coins = 28
		g.removed = 3
		g.edits = 7
		g.broke = 1
		g.trips = 3
		g.used = 5
		g.discards = 2
		g.dumped = 5
		g.ghost = g.stack[g.left-5]
		g.level = x.Levels
		g.salt = true
		for _, k := range x.Items {
			g.add(k)
		}
		for i, c := range x.Cards {
			id := g.ghost
			if i < 8 {
				id = g.hand[i]
			}
			g.deck[id] = Card{c[0], c[1], c[2], c[3]}
		}
		g.prepare()
		var mask uint8
		for _, id := range x.Ids {
			mask |= 1 << slices.Index(g.hand[:], id)
		}
		p := g.evaluate(g.pattern(mask), x.Boost)
		if p.points != x.Points || p.h != x.H || g.allowed(p) != x.Valid || p.gain != x.Gain {
			t.Fatalf("mismatch %+v vs %s", p, scan.Text())
		}
		trials++
	}
	if err = scan.Err(); err != nil {
		t.Fatal(err)
	}
	if err = cmd.Wait(); err != nil {
		t.Fatal(err)
	}
	if runs != 160 || trials != 4000 {
		t.Fatal("incomplete reference output")
	}
	t.Logf("%d voyages / %d stages / %d independent hands matched", runs, legs, trials)
}
