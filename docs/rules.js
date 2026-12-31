'use strict'
// A tape and a break-in advance on the same numbered beats.
const Rules = (() => {
  const id = 'echo-heist',
    title = 'Echo Heist'
  const chapters = [
    [
      'Midnight District',
      'Every clock froze at midnight. Kit stole a machine that can play back five seconds of the past.',
    ],
    [
      'The Silent Bank',
      'A ledger points to the Clockmaker. Two stolen minutes are hidden behind twin seals.',
    ],
    ['A Borrowed Beat', 'The vaults can hear footsteps. Sometimes the smartest move is to stand still.'],
    ['The Laser Line', 'The Clockmaker knows you’re coming. His shutters blink on every other beat.'],
    [
      'The Thirteenth Hour',
      'The city’s missing hours are locked in the spire. This time, Kit has a plan for getting out.',
    ],
  ]
  const names = [
    'Double Act',
    'Night Shift',
    'Blue Prints',
    'Catwalk',
    'The Switch',
    'Quiet Exit',
    'Two Keys',
    'Side Door',
    'Hush Money',
    'Spare Change',
    'In Plain Sight',
    'Second Safe',
    'Hold Still',
    'Soft Shoes',
    'The Lookout',
    'Inside Job',
    'Rush Hour',
    'Second Hand',
    'Red Light',
    'Pulse Check',
    'Tripwire',
    'Close Call',
    'The Back Stair',
    'After Hours',
    'On the Roof',
    'Skeleton Key',
    'In Reverse',
    'The Minute Hand',
    'Last Lock',
    'Steal Back Time',
  ]
  const skins = ['Kit', 'Saffron', 'Mint Chip', 'Nightfox', 'Goldfinger', 'Shadow', 'Starlight', 'Mastermind']
  const steps = [5, 5, 5, 6, 6, 6, 6, 6, 7, 7, 7, 7, 7, 7, 8, 8, 8, 8, 8, 8, 8, 9, 9, 9, 9, 9, 9, 10, 10, 10]
  const adjacent = (i, n) =>
    [i - 3, i + 3, i - 1, i + 1].filter((j) => j >= 0 && j < n && Math.abs((i % 3) - (j % 3)) <= 1)
  function carve(start, n, len, rand) {
    const p = [start]
    function route() {
      if (p.length === len + 1) return true
      for (const j of shuffle(adjacent(p.at(-1), n), rand)) {
        if (p.includes(j)) continue
        p.push(j)
        if (route()) return true
        p.pop()
      }
      return false
    }
    if (!route()) throw Error('Missing floor plan')
    return p
  }
  function plan(level, seed = 0) {
    const rand = random(442 + level * 551 + seed * 77)
    const n = level < 8 ? 12 : 15,
      limit = steps[level],
      wait = level >= 12
    const turns = level < 6 ? [2, limit] : [2, limit - 2, limit]
    if (level > 7) turns[0] = 2 + rand(limit - 5)
    if (level >= 18) turns[1] = limit - 2 - rand(2)
    if (turns[1] <= turns[0] + 1) turns[0] = turns[1] - 2
    const rooms = [0, 1].map((k) => {
      const start = n - 3 + k * 2
      let p = carve(start, n, limit - (wait ? 1 : 0), rand)
      if (!level && !seed) p = k ? [11, 10, 7, 4, 3, 0] : [9, 6, 3, 4, 1, 2]
      if (wait) {
        const valid = p
          .slice(0, -1)
          .map((_, i) => i)
          .filter((i) => !turns.includes(i) && !turns.includes(i + 1))
        const j = valid[rand(valid.length)] ?? 0
        p.splice(j, 0, p[j])
      }
      const gates = turns.map((t) => p[t])
      const free = Array.from({ length: n }, (_, i) => i).filter((i) => !p.includes(i))
      const walls = shuffle(free, rand).slice(0, level === 0 ? 3 : 2)
      const candidates = shuffle(
        [...new Set(p)].filter((i) => !gates.includes(i) && i !== start),
        rand,
      )
      const loot = k ? candidates.splice(0, 2) : []
      const lasers = {}
      if (level >= 18)
        for (const j of candidates.slice(0, level >= 24 ? 2 : 1)) {
          if (p.indexOf(j) === p.lastIndexOf(j)) lasers[j] = p.indexOf(j) % 2
        }
      return { start, gates, walls, loot, lasers }
    })
    return { rooms, n, limit, wait, turns, free: level >= 6 }
  }
  // The vault only hears switch times. Explore each distinct timing once.
  // Every candidate already has a two-coin route by construction.
  function variety(b) {
    const seen = new Set()
    let optional = false,
      flexible = false,
      first = null
    function record(p) {
      if (optional && flexible) return
      if (p.length > b.limit) {
        const key = b.rooms[0].gates.map((g) => p.indexOf(g)).join(',')
        if (seen.has(key)) return
        seen.add(key)
        replay([b.rooms[1].start], p, key)
        return
      }
      for (const j of moves(b, 0, p)) {
        p.push(j)
        record(p)
        p.pop()
      }
    }
    function replay(p, tape, key) {
      if (p.length > b.limit) {
        if (first === null) first = key
        if (key !== first) flexible = true
        if (!b.rooms[1].loot.every((i) => p.includes(i))) optional = true
        return
      }
      for (const j of moves(b, 1, p, tape)) {
        p.push(j)
        replay(p, tape, key)
        p.pop()
      }
    }
    record([b.rooms[0].start])
    return { optional, flexible }
  }
  function make(level, seed = 0) {
    if (!level && !seed) {
      const b = plan(0)
      b.rooms[0].walls = [0, 5, 10]
      b.rooms[1].walls = [1, 2, 6]
      b.rooms[1].loot = [10, 3]
      return b
    }
    let alt
    for (let i = 0; i < 64; i++) {
      const b = plan(level, seed + i * 15485863)
      const quality = variety(b)
      if (!quality.optional) continue
      if (level < 12 || quality.flexible) return b
      alt ??= b
    }
    if (alt) return alt
    if (seed) return make(level)
    throw new Error('Missing campaign vault ' + level)
  }
  function moves(b, k, p, tape) {
    const r = b.rooms[k],
      i = p.at(-1),
      t = p.length
    if (t > b.limit) return []
    const out = adjacent(i, b.n).filter((j) => !p.includes(j) && !r.walls.includes(j))
    if (b.wait && new Set(p).size === p.length) out.push(i)
    return out.filter((j) => {
      if (r.lasers[j] !== undefined && r.lasers[j] !== t % 2) return false
      const last = r.gates.length - 1
      if (b.free && !k) {
        const next = r.gates.findIndex((g) => !p.includes(g))
        if (t === b.limit) return next === last && j === r.gates[last]
        if (!r.gates.includes(j)) return true
        return next < last && j === r.gates[next]
      }
      const slot = k ? b.rooms[0].gates.indexOf(tape[t]) : b.turns.indexOf(t)
      // Recorded switches are live for exactly one beat.
      if (slot >= 0) return j === r.gates[slot] && (!k || tape[t] === b.rooms[0].gates[slot])
      return !r.gates.includes(j)
    })
  }
  function solve(b, k, p, tape) {
    const room = b.rooms[k]
    let best = -1,
      path = null
    function walk() {
      if (p.length === b.limit + 1) {
        const value = k
          ? room.loot.filter((i) => p.includes(i)).length
          : solve(b, 1, [b.rooms[1].start], p).best
        if (value > best) {
          best = value
          path = p.slice()
        }
        return
      }
      for (const j of moves(b, k, p, tape)) {
        p.push(j)
        walk()
        p.pop()
        if (best === 2) return
      }
    }
    walk()
    return { best, path }
  }
  return {
    id,
    title,
    chapters,
    names,
    skins,
    make,
    solve,
    moves,
    end: 'At 12:01 the city takes its first breath. Kit slips the stolen second into a pocket and looks up. Something beyond the clouds is blinking in code.',
  }
})()
