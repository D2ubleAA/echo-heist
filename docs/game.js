'use strict'
const Heist = (() => {
  let tape,
    run,
    rooms,
    hint = -1
  const side = () => Number(tape.length === board.limit + 1)
  const line = () => (side() ? run : tape)
  const actor = (i, echo = false) =>
    '<g opacity="' +
    (echo ? 0.75 : 1) +
    '" stroke="#18122b" stroke-width="2.4"><path fill="' +
    (echo ? '#78f4ef' : tones[i]) +
    '" d="M12 30L9 8 24 16Q32 13 40 16L55 8 52 28Q63 52 32 56Q2 54 12 30Z"/><rect x="8" y="24" width="48" height="22" rx="10" fill="#14132b"/><path d="M22 32v5m19-5v5" stroke="#fff9ee" stroke-width="5" stroke-linecap="round"/><path d="M11 46Q31 54 52 45L47 53Q32 61 15 54Z" fill="' +
    (i % 2 ? '#89fff2' : '#ff516d') +
    '"/>' +
    (i >= 4
      ? '<path d="M14 20L19 6 40 4 47 20ZM6 20H57" fill="#241940" stroke="' +
        tones[i] +
        '" stroke-width="4"/>'
      : '') +
    '</g>'
  const gateName = ['Triangle', 'Circle', 'Diamond']
  const shapes = ['M32 10L55 50H9Z', 'M52 32a20 20 0 1 1-40 0 20 20 0 1 1 40 0', 'M32 7 55 32 32 57 9 32Z']
  const colors = ['#ffc07c', '#fc8fb3', '#75fff1']
  const gateIndex = (r, j) => (r.gates.at(-1) === j ? 2 : r.gates.indexOf(j))
  const mark = (n, turn = 0) =>
    '<path d="' +
    shapes[n] +
    '" fill="#19132d" stroke="' +
    colors[n] +
    '" stroke-width="5" stroke-linejoin="round"/>' +
    (turn
      ? '<text x="32" y="' +
        (n === 0 ? 44 : 38) +
        '" font-size="17" font-weight="830" text-anchor="middle" fill="' +
        colors[n] +
        '">' +
        turn +
        '</text>'
      : '')
  const arrow = (d) =>
    d === 0
      ? '<path d="M23 17V47M41 17V47" stroke="currentColor" stroke-width="8"/>'
      : '<g transform="translate(32 32) rotate(' +
        { 1: 0, [-1]: 180, 3: 90, [-3]: 270 }[d] +
        ')"><path d="M-14 0H14M3-12L15 0 3 12" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/></g>'
  const coin =
    '<circle cx="32" cy="32" r="15" fill="#fdaa3a" stroke="#ffe189" stroke-width="4"/><path fill="#fff2b0" d="M32 19L36 28 46 32 36 36 32 45 28 36 18 32 28 28Z"/>'
  const brick =
    '<path d="M8 21h48M8 43h48M32 21V10M32 43v11M18 21v22M46 21v22" stroke="#392c52" stroke-width="3"/>'
  function turns() {
    const b = board
    return b.rooms[0].gates.map((j, i) =>
      !b.free || i === b.turns.length - 1 ? b.turns[i] : tape.indexOf(j),
    )
  }
  function draw() {
    const b = board,
      k = side(),
      t = line().length - 1,
      when = turns()
    const active = ended ? [] : Rules.moves(b, k, line(), tape)
    for (const [a, room] of rooms.entries()) {
      const r = b.rooms[a],
        here = a ? run.at(-1) : k ? tape[t] : tape.at(-1)
      room.classList.toggle('active', a === k)
      room.firstElementChild.textContent = a ? 'Vault' : k ? 'Echo' : 'Record'
      room.querySelectorAll('button').forEach((c, j) => {
        const ok = k === a && active.includes(j),
          shape = gateIndex(r, j),
          turn = when[r.gates.indexOf(j)]
        const visited = (a ? run : tape).includes(j),
          wall = r.walls.includes(j)
        let art = '',
          label = ''
        if (wall) {
          art = brick
          label = 'Wall'
        } else if (j === here) {
          art = actor(data.skin, (!a && k) || (!k && a))
          if (ok)
            art +=
              '<circle cx="50" cy="50" r="13" fill="#17132d" stroke="var(--mark)" stroke-width="2"/><path d="M46 44v12M54 44v12" fill="none" stroke="#fff" stroke-width="3"/>'
          label = ok ? 'Wait here' : a === k ? 'You' : 'Partner'
        } else if (shape >= 0) {
          label = gateName[shape] + (turn > 0 ? ' on beat ' + turn : '')
          if (a)
            art =
              '<rect x="4" y="4" width="56" height="56" rx="10" fill="#17132d" stroke="#75629a" stroke-width="2"/>'
          art += mark(shape, turn > 0 ? turn : 0)
        } else if (visited) {
          art = '<circle cx="32" cy="32" r="6" fill="var(--mark)" opacity=".6"/>'
          label = 'Footprint'
        } else if (r.loot.includes(j)) {
          art = coin
          label = 'Coin'
        } else if (j in r.lasers) {
          const odd = r.lasers[j] === 1
          label = odd ? 'Odd beats only' : 'Even beats only'
          art =
            '<path d="M7 16h50M7 48h50" stroke="#ff5c86" stroke-width="3" stroke-dasharray="6 3"/><text x="32" y="37" fill="#ffb5ce" font-size="15" font-weight="700" text-anchor="middle">' +
            (odd ? 'ODD' : 'EVEN') +
            '</text>'
        } else if (ok) {
          art = arrow(j - here)
          label = 'Move'
        } else label = 'Floor'
        c.disabled = !ok
        c.className =
          'cell' +
          (wall ? ' wall' : '') +
          (ok ? ' available' : '') +
          (j === here ? ' arrive' : '') +
          (j === here && ok ? ' hold' : '') +
          (k === a && j === hint ? ' hint' : '') +
          (shape >= 0 && turn === t + 1 && !ended ? ' due' : '') +
          (shape >= 0 && turn === t && t > 0 ? ' linked' : '')
        c.setAttribute(
          'aria-label',
          (a ? 'Vault' : 'Recording') +
            ', row ' +
            (((j / 3) | 0) + 1) +
            ', column ' +
            ((j % 3) + 1) +
            '. ' +
            label,
        )
        paint(c, art)
      })
    }
    $('.tape').innerHTML = repeat(b.limit, (i) => {
      const slot = when.indexOf(i + 1),
        n = slot < 0 ? -1 : gateIndex(b.rooms[0], b.rooms[0].gates[slot])
      return (
        '<div class="' +
        (k && i < t ? 'played' : i + 1 < tape.length ? 'recorded' : '') +
        (slot >= 0 ? ' gate' : '') +
        (i === t ? ' coming' : '') +
        '">' +
        (slot >= 0
          ? '<span class="stamp" aria-label="' +
            gateName[n] +
            ' on beat ' +
            (i + 1) +
            '">' +
            svg(mark(n)) +
            (i + 1) +
            '</span>'
          : i + 1 < tape.length
            ? svg(arrow(tape[i + 1] - tape[i]))
            : i + 1) +
        '</div>'
      )
    })
    stats(
      [
        ['Room', k + 1, 2],
        ['Beat', t, b.limit],
        ['Coins', b.rooms[1].loot.filter((i) => run.includes(i)).length, 2],
      ],
      t,
      b.limit,
    )
    text(
      '#objective',
      k
        ? 'Right room · Match each lock on cue. Each coin earns an extra star.'
        : b.free
          ? 'Left room · Triangle → circle → diamond. End on beat ' +
            b.limit +
            '. Both rooms share your timing.'
          : 'Left room first. Triangle on 2, diamond on ' + b.limit + '.',
    )
    $('#undo').disabled = tape.length === 1
    const stuck = !ended && tape.length > 1 && !route().path
    text('#undo span', stuck ? 'Rewind' : 'Undo')
    $('#undo').classList.toggle('primary', stuck)
    text('#restart span', k ? 'Retry vault' : 'Restart')
    if (!ended) liveRating(k ? 1 + b.rooms[1].loot.filter((i) => run.includes(i)).length : 0)
  }
  function start() {
    const b = board
    tape = [b.rooms[0].start]
    run = [b.rooms[1].start]
    hint = -1
    document.body.classList.toggle('deep', b.n === 15)
    $('#stage').innerHTML =
      '<div class="rooms">' +
      repeat(2, () => '<section class="room"><h3></h3><div class="plan"></div></section>') +
      '</div><div class="tape" aria-label="Recorded direction per beat"></div>'
    rooms = [...document.querySelectorAll('.room')]
    rooms.forEach((room, k) => {
      for (let j = 0; j < b.n; j++) room.lastElementChild.append(button('', () => step(k, j)))
    })
    actions(['undo', 'Undo', undo], ['restart', 'Restart', retryVault], ['hint', 'Hint', suggest])
    draw()
    say(
      [
        'Tap or swipe. One step is one beat.',
        'Your switch timing sets the locks in room two.',
        'Tap yourself or press W to wait once per room.',
        'Laser tiles accept only odd or even beats.',
        'Two coins and a clean exit earn all three stars.',
      ][chapter],
    )
  }
  function route() {
    return Rules.solve(board, side(), line(), tape)
  }
  function context(prefix = '') {
    const k = side(),
      t = line().length - 1
    const plan = route()
    if (!plan.path) {
      const redo = k && !Rules.solve(board, 1, [board.rooms[1].start], tape).path
      say(redo ? 'The locks won’t sync. Rewind your recording.' : 'Dead end. Rewind to the last open route.')
      return
    }
    const when = turns()
    const slot = when.findIndex((x) => x > t)
    const shape = slot === when.length - 1 ? 'Diamond' : gateName[slot]
    const waitOpen = Rules.moves(board, k, line(), tape).includes(line().at(-1))
    if (k && t === 0) say('Your turn on the right · Triangle on beat ' + when[0] + '.')
    else if (!k && board.free && tape.indexOf(board.rooms[0].gates.at(-2)) === -1) {
      const next = tape.includes(board.rooms[0].gates[0]) ? 'circle' : 'triangle'
      say(prefix + 'Next · ' + next + (waitOpen ? ' · Tap Kit to wait' : ''))
    } else if (slot >= 0)
      say(
        prefix +
          shape +
          ' in ' +
          (when[slot] - t) +
          (when[slot] - t === 1 ? ' move' : ' moves') +
          (waitOpen ? ' · Wait available' : ''),
      )
    else say(prefix + 'Match the next switch.')
  }
  function step(k, j) {
    if (k !== side() || ended) return
    if (!Rules.moves(board, k, line(), tape).includes(j)) {
      say(j === line().at(-1) ? 'You can’t wait here.' : 'That tile is closed on this beat.')
      return
    }
    const was = line().at(-1)
    line().push(j)
    hint = -1
    const t = line().length - 1,
      room = board.rooms[k]
    const loot = k && j !== was && room.loot.includes(j)
    if (loot) {
      const x = 52 + ((j % 3) + 0.5) * 15,
        y = ((Math.floor(j / 3) + 1) * 70) / (board.n / 3)
      burst(x, y)
      flash(x, y, '+1')
    }
    if (k && t === board.limit) {
      const coins = room.loot.filter((i) => run.includes(i)).length
      const sameTape = coins < 2 && Rules.solve(board, 1, [room.start], tape).best === 2
      finish(
        1 + coins,
        coins + 1,
        coins === 2 ? 'Flawless heist!' : 'Vault open',
        coins + ' / 2 coins · ' + t + ' beats',
        coins === 2
          ? 'Both pockets full. No alarms.'
          : sameTape
            ? 'Both coins are within reach on this recording. Keep the tape and try the vault again.'
            : 'Try a different switch timing to reach both coins.',
      )
    } else {
      cue(loot || room.gates.includes(j) ? 'pick' : 'move')
      context(loot ? 'Coin! · ' : was === j ? 'Held · ' : room.gates.includes(j) ? 'In sync! · ' : '')
      saveMoves()
    }
    draw()
    if (k === side()) travel(rooms[k].querySelectorAll('.cell'), was, j, 3)
    if (k) travel(rooms[0].querySelectorAll('.cell'), tape[t - 1], tape[t], 3)
  }
  // Recover a playable prefix, even if a completed recording cannot open the vault.
  function undo() {
    if (tape.length === 1) return
    resumeMoves()
    const stuck = !route().path
    do {
      if (run.length > 1) run.pop()
      else if (tape.length > 1) tape.pop()
    } while (stuck && tape.length > 1 && !route().path)
    hint = -1
    draw()
    context('Rewound · ')
    saveMoves()
  }
  function retryVault() {
    if (!side()) {
      again()
      return
    }
    resumeMoves()
    run = [board.rooms[1].start]
    hint = -1
    draw()
    context()
    saveMoves()
  }
  function restore(moves) {
    if (moves.length > 2 * board.limit - 1) return false
    const a = [board.rooms[0].start],
      b = [board.rooms[1].start]
    for (const j of moves) {
      const k = Number(a.length > board.limit),
        current = k ? b : a
      if (!Rules.moves(board, k, current, a).includes(j)) return false
      current.push(j)
    }
    tape = a
    run = b
    draw()
    context('Resumed · ')
    return true
  }
  function suggest() {
    if (ended) return
    const result = route()
    if (!result.path) {
      context()
      return
    }
    assisted = true
    saveMoves()
    hint = result.path[line().length]
    draw()
    say(
      hint === line().at(-1)
        ? 'Wait here. Tap your character.'
        : 'Take the outlined tile. ' +
            result.best +
            (result.best === 1 ? ' coin' : ' coins') +
            ' within reach.',
    )
  }
  function key(e) {
    const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[e.key]
    if (d || e.key.toLowerCase() === 'w') {
      e.preventDefault()
      step(side(), line().at(-1) + (d || 0))
    } else if (e.key === 'Backspace' || e.key.toLowerCase() === 'z') {
      e.preventDefault()
      undo()
    } else if (e.key.toLowerCase() === 'h') suggest()
  }
  const scenery = () =>
    svg(
      '<path d="M0 770L780 10 990 0ZM1400 800L540 0 400 0Z" fill="#ff9ee9" opacity=".12"/>' +
        repeat(25, (i) => {
          const h = 100 + ((i * 89) % 295)
          return (
            '<g transform="translate(' +
            i * 57 +
            ' ' +
            (900 - h) +
            ')"><path d="M0 0H16V-24H40V0H56V420H0Z" fill="#110e29"/>' +
            repeat(
              7,
              (j) =>
                '<path d="M9 ' +
                (12 + j * 32) +
                'h8v15h-8zM36 ' +
                (36 + j * 33) +
                'h8v13h-8z" fill="#ffb06d" opacity=".' +
                ((j + i) % 6) +
                '"/>',
            ) +
            '</g>'
          )
        }),
      '0 0 1400 900',
    )
  return {
    start,
    key,
    repaint: draw,
    swipe: (x, y) => step(side(), line().at(-1) + x + 3 * y),
    explain(cell) {
      if (!cell.closest('.active')) {
        say(
          side()
            ? 'The echo moves on its own. Play the right room.'
            : 'Record your steps in the left room first.',
        )
      } else if (cell.classList.contains('wall')) say('Bricks block the way. Pick a lit tile.')
      else if (!route().path) context()
      else context('Try a lit tile · ')
    },
    snapshot: () => (tape.length > 1 || assisted ? [...tape.slice(1), ...run.slice(1)] : null),
    restore,
    recover: retryVault,
    retryLabel: 'Retry vault',
    medal: 'Ghost job',
    medalTip: 'Open the vault with both coins in one take, without hints or rewinds.',
    scenery,
    actor,
    daily: 'vault',
    keys: 'Arrows to move · W wait · Z undo · H hint · R restart',
    help: '<p>Tap or swipe to record the left room. Your steps replay one at a time as you move on the right. Match each switch to its lock on the same beat. Enter the diamond last.</p><p>Use a tile once. From level 7, you set the timing. From level 13 you can tap your character to wait once per room, away from a switch. Lasers accept odd or even beats.</p><p>Opening the vault earns one star. Each coin adds another. Retry vault keeps your tape. Rewind rescues a dead end. R starts both rooms over.</p>',
    lore: [
      'Kit spots a familiar pair of ears behind the glass. The stranger moves a second late.',
      'The ledger has two signatures. Both are Kit’s.',
      'Behind the vault door is a whole room full of lost seconds. One might come in handy.',
      'A flash of red. A pause. Another flash. The clocks in this room are still running.',
      'Kit winds the last clock by hand. A golden beam from the harbor hits the dial.',
    ],
  }
})()
boot(Heist)
