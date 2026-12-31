import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { runInNewContext } from 'node:vm'
import { url } from './game.mjs'

const docs = url.protocol === 'file:' ? new URL('.', url) : new URL('../docs/', import.meta.url)
const read = (f) => readFile(new URL(f, docs), 'utf8')
const Rules = runInNewContext((await read('math.js')) + '\n' + (await read('rules.js')) + '\nRules')
test('coins are optional on every job and late missions accept different timings', () => {
  for (let level = 0; level < 30; level++) {
    const b = Rules.make(level),
      scores = new Set(),
      timings = new Set()
    function walk(k, p, tape) {
      if (p.length > b.limit) {
        if (!k) walk(1, [b.rooms[1].start], p)
        else {
          scores.add(b.rooms[1].loot.filter((j) => p.includes(j)).length)
          timings.add(b.rooms[0].gates.map((j) => tape.indexOf(j)).join(','))
        }
        return
      }
      for (const j of Rules.moves(b, k, p, tape)) {
        p.push(j)
        walk(k, p, tape)
        p.pop()
      }
    }
    walk(0, [b.rooms[0].start])
    assert.ok(scores.has(2) && scores.size > 1, 'Automatic or missing perfect score on job ' + (level + 1))
    if (level >= 12) assert.ok(timings.size > 1, 'Only one timing on job ' + (level + 1))
  }
})
test('the offline payload stays below 50 KiB over gzip', async () => {
  let size = 0
  for (const name of await readdir(docs)) {
    const content = await read(name)
    size += gzipSync(content).length
    assert.doesNotMatch(content, /<(?:script|img|link) [^>]*(?:src|href)="https?:/i)
  }
  assert.ok(size < 50 * 1024, 'gzip total ' + size)
})
test('30 distinct missions, five chapters, eight skins and a stable daily seed', () => {
  assert.equal(new Set(Rules.skins).size, 8)
  assert.equal(new Set(Rules.names).size, 30)
  assert.equal(Rules.chapters.length, 5)
  for (let i = 0; i < 30; i++)
    assert.equal(JSON.stringify(Rules.make(i, 20261231)), JSON.stringify(Rules.make(i, 20261231)))
})
test('a late echo cannot open the first lock', () => {
  const b = Rules.make(0)
  assert.ok(!Rules.moves(b, 1, [11, 10], [9, 6, 7]).includes(7))
  assert.ok(Rules.moves(b, 1, [11, 10], [9, 6, 3]).includes(7))
})
for (let i = 0; i < 30; i++) {
  test('both rooms support a three-star run on job ' + (i + 1) + ' and 24 variants', () => {
    for (let seed = 0; seed <= 24; seed++) {
      const b = Rules.make(i, seed ? 20261200 + seed : 0)
      const tape = Rules.solve(b, 0, [b.rooms[0].start]).path
      const run = Rules.solve(b, 1, [b.rooms[1].start], tape)
      assert.equal(run.best, 2)
      for (const [k, path] of [tape, run.path].entries()) {
        assert.equal(path.length, b.limit + 1)
        const r = b.rooms[k]
        const p = [r.start]
        for (const j of path.slice(1)) {
          assert.ok(Rules.moves(b, k, p, tape).includes(j))
          assert.ok(!r.walls.includes(j))
          p.push(j)
        }
        assert.equal(p.at(-1), r.gates.at(-1))
        assert.ok(p.length - new Set(p).size <= (b.wait ? 1 : 0))
        for (const [idx, g] of r.gates.entries())
          assert.equal(path.indexOf(g), tape.indexOf(b.rooms[0].gates[idx]))
      }
    }
  })
}
