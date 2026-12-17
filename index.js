const canvas = document.querySelector('canvas')
const c = canvas.getContext('2d')

canvas.width = 1024
canvas.height = 576

const MAP_WIDTH_TILES = 70
const offset = {
  x: -735,
  y: -650
}

// Estado global del juego y progreso
const gameState = {
  started: false,
  playerName: 'Capitán',
  roomCode: '6MESES',
  selectedChar: 'p1',
  treasuresFound: 0,
  totalTreasures: 3,
  zoneName: 'Isla: Puerto Inicio',
  activeRiddle: null,
  remotePlayers: {}
}

let multiplayerChannel = null

// Fallbacks seguros por si algún archivo data/*.js aún no está creado
const safeCollisions =
  typeof collisions !== 'undefined' && Array.isArray(collisions)
    ? collisions
    : []
const safeBattleZonesData =
  typeof battleZonesData !== 'undefined' && Array.isArray(battleZonesData)
    ? battleZonesData
    : []
const safeCharactersMapData =
  typeof charactersMapData !== 'undefined' && Array.isArray(charactersMapData)
    ? charactersMapData
    : []

function chunkGrid(arr, cols = MAP_WIDTH_TILES) {
  const grid = []
  for (let i = 0; i < arr.length; i += cols) {
    grid.push(arr.slice(i, cols + i))
  }
  return grid
}

const collisionsMap = chunkGrid(safeCollisions)
const battleZonesMap = chunkGrid(safeBattleZonesData)
const charactersMap = chunkGrid(safeCharactersMapData)

const boundaries = []

collisionsMap.forEach((row, i) => {
  row.forEach((symbol, j) => {
    if (symbol === 1025) {
      boundaries.push(
        new Boundary({
          position: {
            x: j * Boundary.width + offset.x,
            y: i * Boundary.height + offset.y
          }
        })
      )
    }
  })
})

const battleZones = []

battleZonesMap.forEach((row, i) => {
  row.forEach((symbol, j) => {
    if (symbol === 1025) {
      battleZones.push(
        new Boundary({
          position: {
            x: j * Boundary.width + offset.x,
            y: i * Boundary.height + offset.y
          }
        })
      )
    }
  })
})

// Sprites base de los personajes de ustedes
const p1Img = new Image()
p1Img.src =
  (window.GAME_ASSETS &&
    window.GAME_ASSETS.characters &&
    window.GAME_ASSETS.characters.p1) ||
  'cfda413e-f310-4622-b154-a73d6f181e4b.jpg'

const p2Img = new Image()
p2Img.src =
  (window.GAME_ASSETS &&
    window.GAME_ASSETS.characters &&
    window.GAME_ASSETS.characters.p2) ||
  'bc995b56-f36e-4c9b-9854-1ed0594ecba0.jpg'

function createPlayerSpriteSet(baseImage) {
  // Cuadrícula 4x4: fila 0 = abajo/frente, fila 1 = arriba/espalda, fila 2 = izquierda, fila 3 = derecha
  const makeDir = (rowIndex) =>
    new Sprite({
      position: {
        x: canvas.width / 2 - 24,
        y: canvas.height / 2 - 24
      },
      image: baseImage,
      frames: { max: 4, hold: 10 },
      row: rowIndex,
      totalRows: 4,
      scale: 0.75
    })

  return {
    down: makeDir(0),
    up: makeDir(1),
    left: makeDir(2),
    right: makeDir(3)
  }
}

const playerSpritesByChar = {
  p1: createPlayerSpriteSet(p1Img),
  p2: createPlayerSpriteSet(p2Img)
}

const player = new Sprite({
  position: {
    x: canvas.width / 2 - 24,
    y: canvas.height / 2 - 24
  },
  image: p1Img,
  frames: { max: 4, hold: 10 },
  row: 0,
  totalRows: 4,
  scale: 0.75,
  sprites: playerSpritesByChar.p1
})
player.isInteracting = false
player.interactionAsset = null

// NPCs de One Piece con acertijos (se suman a los del mapa si existen)
const characters = []

const defaultOnePieceNpcs = [
  new Character({
    name: 'Luffy',
    position: { x: 420, y: 240 },
    image: p1Img,
    frames: { max: 4, hold: 20 },
    row: 0,
    totalRows: 4,
    scale: 0.75,
    animate: true,
    dialogue: [
      '¡Shishishi! ¡El One Piece está más allá del Grand Line!',
      'Pero antes de seguir, responde mi acertijo sobre este viaje de 6 meses:'
    ],
    riddle: {
      question: '¿Cuál es el sueño más grande de Luffy?',
      options: [
        'Ser el Rey de los Piratas',
        'Tener un barco gigante',
        'Comer toda la carne del mar'
      ],
      answerIndex: 0,
      rewardText: '¡Bien hecho! Obtuviste el Primer Fragmento del Eternal Pose.'
    }
  }),
  new Character({
    name: 'Zoro',
    position: { x: 640, y: 310 },
    image: p2Img,
    frames: { max: 4, hold: 24 },
    row: 0,
    totalRows: 4,
    scale: 0.75,
    dialogue: [
      'Tch... no me digas que te perdiste otra vez.',
      'Demuestra que sabes leer el rumbo antes de avanzar:'
    ],
    riddle: {
      question: '¿Cuántas espadas usa Zoro habitualmente?',
      options: ['Dos espadas', 'Tres espadas', 'Una katana'],
      answerIndex: 1,
      rewardText: 'Nada mal... Aquí tienes el Segundo Fragmento del Eternal Pose.'
    }
  }),
  new Character({
    name: 'Nami',
    position: { x: 520, y: 150 },
    image: p1Img,
    frames: { max: 4, hold: 18 },
    row: 0,
    totalRows: 4,
    scale: 0.75,
    dialogue: [
      '¡El clima en este mar cambia en segundos!',
      'Resuelve este último acertijo y te diré dónde está el verdadero tesoro:'
    ],
    riddle: {
      question: '¿Qué encontramos al final de toda esta aventura de 6 meses?',
      options: [
        'Solo monedas de oro',
        'Un mapa vacío',
        'Al mayor tesoro: él, mi One Piece'
      ],
      answerIndex: 2,
      rewardText: '¡Lo descubriste! El verdadero One Piece es él.'
    }
  })
]

characters.push(...defaultOnePieceNpcs)

charactersMap.forEach((row, i) => {
  row.forEach((symbol, j) => {
    if (symbol === 1026 || symbol === 1031) {
      characters.push(
        new Character({
          name: symbol === 1026 ? 'Aldeano' : 'Navegante Viejo',
          position: {
            x: j * Boundary.width + offset.x,
            y: i * Boundary.height + offset.y
          },
          image: symbol === 1026 ? p1Img : p2Img,
          frames: { max: 4, hold: 30 },
          row: 0,
          totalRows: 4,
          scale: 0.75,
          dialogue: ['¡Sigan buscando su One Piece juntos!']
        })
      )
    }

    if (symbol !== 0) {
      boundaries.push(
        new Boundary({
          position: {
            x: j * Boundary.width + offset.x,
            y: i * Boundary.height + offset.y
          }
        })
      )
    }
  })
})

const mapImage = new Image()
mapImage.src = './img/Pellet Town.png'

const foregroundImage = new Image()
foregroundImage.src = './img/foregroundObjects.png'

const background = new Sprite({
  position: { x: offset.x, y: offset.y },
  image: mapImage
})

const foreground = new Sprite({
  position: { x: offset.x, y: offset.y },
  image: foregroundImage
})

const keys = {
  w: { pressed: false },
  a: { pressed: false },
  s: { pressed: false },
  d: { pressed: false }
}

let lastKey = ''
let animationId = null

const movables = [
  background,
  ...boundaries,
  foreground,
  ...battleZones,
  ...characters
]

const renderables = [
  background,
  ...boundaries,
  ...battleZones,
  ...characters,
  player,
  foreground
]

const battle = {
  initiated: false
}

// Colisiones seguras si js/utils.js aún no está subido
function localRectangularCollision({ rectangle1, rectangle2 }) {
  if (typeof rectangularCollision === 'function') {
    return rectangularCollision({ rectangle1, rectangle2 })
  }
  return (
    rectangle1.position.x + rectangle1.width >= rectangle2.position.x &&
    rectangle1.position.x <= rectangle2.position.x + rectangle2.width &&
    rectangle1.position.y <= rectangle2.position.y + rectangle2.height &&
    rectangle1.position.y + rectangle1.height >= rectangle2.position.y
  )
}

function localCheckCharacterCollision({
  charactersList,
  playerSprite,
  characterOffset
}) {
  if (typeof checkForCharacterCollision === 'function') {
    checkForCharacterCollision({
      characters: charactersList,
      player: playerSprite,
      characterOffset
    })
    return
  }

  playerSprite.interactionAsset = null
  for (let i = 0; i < charactersList.length; i++) {
    const character = charactersList[i]
    if (
      localRectangularCollision({
        rectangle1: playerSprite,
        rectangle2: {
          ...character,
          position: {
            x: character.position.x + characterOffset.x,
            y: character.position.y + characterOffset.y
          }
        }
      })
    ) {
      playerSprite.interactionAsset = character
      break
    }
  }
}

function updateHud() {
  const zoneBadge = document.getElementById('zoneBadge')
  const roomBadge = document.getElementById('roomBadge')
  const playerCount = Object.keys(gameState.remotePlayers).length + 1

  if (zoneBadge) zoneBadge.textContent = gameState.zoneName
  if (roomBadge) {
    roomBadge.textContent = `Sala: ${gameState.roomCode} (${playerCount}/4) | Tesoros: ${gameState.treasuresFound}/${gameState.totalTreasures}`
  }
}

function triggerEnding() {
  const endingOverlay = document.getElementById('endingOverlay')
  const endingMessage = document.getElementById('endingMessage')
  if (endingMessage) {
    endingMessage.textContent = `Después de cruzar mares, vencer jefes y resolver cada acertijo junto a ${gameState.playerName}, el mayor tesoro nunca estuvo dentro de un cofre... El One Piece eres tú. ¡Felices 6 meses, mi amor!`
  }
  if (endingOverlay) {
    endingOverlay.style.display = 'flex'
  }
}

function renderRiddleOptions(npc) {
  const optionsContainer = document.getElementById('riddleOptions')
  if (!optionsContainer || !npc.riddle) return
  optionsContainer.innerHTML = ''

  npc.riddle.options.forEach((optText, idx) => {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.textContent = optText
    btn.addEventListener('click', () => {
      optionsContainer.innerHTML = ''
      const textBox = document.getElementById('characterDialogueText')
      if (idx === npc.riddle.answerIndex) {
        if (!npc.riddleSolved) {
          npc.riddleSolved = true
          gameState.treasuresFound = Math.min(
            gameState.totalTreasures,
            gameState.treasuresFound + 1
          )
          updateHud()
          broadcastState()
        }
        textBox.textContent = npc.riddle.rewardText
        gameState.activeRiddle = null

        if (gameState.treasuresFound >= gameState.totalTreasures) {
          setTimeout(() => {
            closeCharacterDialogue()
            triggerEnding()
          }, 1200)
        }
      } else {
        textBox.textContent =
          '¡Ups! Esa no es la respuesta correcta. Presiona ESPACIO para intentar de nuevo.'
        gameState.activeRiddle = null
      }
    })
    optionsContainer.appendChild(btn)
  })
}

function closeCharacterDialogue() {
  player.isInteracting = false
  gameState.activeRiddle = null
  if (player.interactionAsset) {
    player.interactionAsset.dialogueIndex = 0
  }
  const box = document.getElementById('characterDialogueBox')
  const opts = document.getElementById('riddleOptions')
  if (opts) opts.innerHTML = ''
  if (box) box.style.display = 'none'
}

function handleInteractKey() {
  if (!gameState.started || battle.initiated) return

  const box = document.getElementById('characterDialogueBox')
  const textBox = document.getElementById('characterDialogueText')

  if (player.isInteracting && player.interactionAsset) {
    if (gameState.activeRiddle) return

    const npc = player.interactionAsset
    npc.dialogueIndex++

    if (npc.dialogueIndex <= npc.dialogue.length - 1) {
      textBox.textContent = `${npc.name}: ${npc.dialogue[npc.dialogueIndex]}`
      return
    }

    if (npc.riddle && !npc.riddleSolved) {
      gameState.activeRiddle = npc.riddle
      textBox.textContent = `${npc.name} pregunta: ${npc.riddle.question}`
      renderRiddleOptions(npc)
      return
    }

    if (npc.riddleSolved) {
      textBox.textContent = `${npc.name}: Ya completaste este desafío. ¡Sigue hacia el One Piece!`
      npc.dialogueIndex = npc.dialogue.length
      return
    }

    closeCharacterDialogue()
    return
  }

  if (player.interactionAsset) {
    const npc = player.interactionAsset
    npc.dialogueIndex = 0
    player.isInteracting = true
    if (box && textBox) {
      box.style.display = 'flex'
      textBox.textContent = `${npc.name}: ${npc.dialogue[0]}`
    }
  }
}

// Sincronización ligera entre pestañas/jugadores de la misma sala (hasta 4)
function setupMultiplayer(roomCode) {
  if (multiplayerChannel) {
    multiplayerChannel.close()
  }
  if ('BroadcastChannel' in window) {
    multiplayerChannel = new BroadcastChannel(`onepiece_6m_${roomCode}`)
    multiplayerChannel.onmessage = (event) => {
      const data = event.data
      if (!data || data.id === gameState.clientId) return

      if (data.type === 'state') {
        if (Object.keys(gameState.remotePlayers).length < 3 || gameState.remotePlayers[data.id]) {
          gameState.remotePlayers[data.id] = data
          updateHud()
        }
      } else if (data.type === 'treasure') {
        gameState.treasuresFound = Math.max(
          gameState.treasuresFound,
          data.treasuresFound || 0
        )
        updateHud()
      }
    }
  }
}

function broadcastState() {
  if (!multiplayerChannel) return
  multiplayerChannel.postMessage({
    type: 'state',
    id: gameState.clientId,
    name: gameState.playerName,
    char: gameState.selectedChar,
    row: player.row,
    frame: player.frames.val,
    treasuresFound: gameState.treasuresFound,
    ts: Date.now()
  })
}

function animate() {
  animationId = window.requestAnimationFrame(animate)

  renderables.forEach((renderable) => {
    renderable.draw()
  })

  // Indicadores de otros jugadores conectados en la sala (hasta 4 en total)
  const remoteList = Object.values(gameState.remotePlayers).slice(0, 3)
  remoteList.forEach((rp, idx) => {
    const rx = player.position.x + (idx + 1) * 56
    const ry = player.position.y - 10
    const img = rp.char === 'p2' ? p2Img : p1Img
    if (img.complete && img.naturalWidth > 0) {
      const fw = img.width / 4
      const fh = img.height / 4
      c.drawImage(
        img,
        (rp.frame || 0) * fw,
        (rp.row || 0) * fh,
        fw,
        fh,
        rx,
        ry,
        fw * 0.65,
        fh * 0.65
      )
      c.fillStyle = '#fbbf24'
      c.font = '9px "Press Start 2P", cursive'
      c.fillText(rp.name || 'Tripulante', rx, ry - 4)
    }
  })

  let moving = true
  player.animate = false

  if (!gameState.started || battle.initiated || player.isInteracting) return

  const speed = 3
  const anyMoveKey =
    keys.w.pressed || keys.a.pressed || keys.s.pressed || keys.d.pressed

  if (anyMoveKey) {
    for (let i = 0; i < battleZones.length; i++) {
      const battleZone = battleZones[i]
      const overlappingArea =
        (Math.min(
          player.position.x + player.width,
          battleZone.position.x + battleZone.width
        ) -
          Math.max(player.position.x, battleZone.position.x)) *
        (Math.min(
          player.position.y + player.height,
          battleZone.position.y + battleZone.height
        ) -
          Math.max(player.position.y, battleZone.position.y))

      if (
        localRectangularCollision({
          rectangle1: player,
          rectangle2: battleZone
        }) &&
        overlappingArea > (player.width * player.height) / 2 &&
        Math.random() < 0.008 &&
        typeof initBattle === 'function' &&
        typeof animateBattle === 'function'
      ) {
        window.cancelAnimationFrame(animationId)

        if (typeof audio !== 'undefined') {
          if (audio.Map && audio.Map.stop) audio.Map.stop()
          if (audio.initBattle && audio.initBattle.play) audio.initBattle.play()
          if (audio.battle && audio.battle.play) audio.battle.play()
        }

        battle.initiated = true
        gsap.to('#overlappingDiv', {
          opacity: 1,
          repeat: 3,
          yoyo: true,
          duration: 0.4,
          onComplete() {
            gsap.to('#overlappingDiv', {
              opacity: 1,
              duration: 0.4,
              onComplete() {
                initBattle()
                animateBattle()
                gsap.to('#overlappingDiv', {
                  opacity: 0,
                  duration: 0.4
                })
              }
            })
          }
        })
        break
      }
    }
  }

  if (keys.w.pressed && lastKey === 'w') {
    player.animate = true
    player.row = 1
    localCheckCharacterCollision({
      charactersList: characters,
      playerSprite: player,
      characterOffset: { x: 0, y: speed }
    })

    for (let i = 0; i < boundaries.length; i++) {
      const b = boundaries[i]
      if (
        localRectangularCollision({
          rectangle1: player,
          rectangle2: { ...b, position: { x: b.position.x, y: b.position.y + speed } }
        })
      ) {
        moving = false
        break
      }
    }

    if (moving) {
      movables.forEach((m) => {
        m.position.y += speed
      })
    }
  } else if (keys.a.pressed && lastKey === 'a') {
    player.animate = true
    player.row = 2
    localCheckCharacterCollision({
      charactersList: characters,
      playerSprite: player,
      characterOffset: { x: speed, y: 0 }
    })

    for (let i = 0; i < boundaries.length; i++) {
      const b = boundaries[i]
      if (
        localRectangularCollision({
          rectangle1: player,
          rectangle2: { ...b, position: { x: b.position.x + speed, y: b.position.y } }
        })
      ) {
        moving = false
        break
      }
    }

    if (moving) {
      movables.forEach((m) => {
        m.position.x += speed
      })
    }
  } else if (keys.s.pressed && lastKey === 's') {
    player.animate = true
    player.row = 0
    localCheckCharacterCollision({
      charactersList: characters,
      playerSprite: player,
      characterOffset: { x: 0, y: -speed }
    })

    for (let i = 0; i < boundaries.length; i++) {
      const b = boundaries[i]
      if (
        localRectangularCollision({
          rectangle1: player,
          rectangle2: { ...b, position: { x: b.position.x, y: b.position.y - speed } }
        })
      ) {
        moving = false
        break
      }
    }

    if (moving) {
      movables.forEach((m) => {
        m.position.y -= speed
      })
    }
  } else if (keys.d.pressed && lastKey === 'd') {
    player.animate = true
    player.row = 3
    localCheckCharacterCollision({
      charactersList: characters,
      playerSprite: player,
      characterOffset: { x: -speed, y: 0 }
    })

    for (let i = 0; i < boundaries.length; i++) {
      const b = boundaries[i]
      if (
        localRectangularCollision({
          rectangle1: player,
          rectangle2: { ...b, position: { x: b.position.x - speed, y: b.position.y } }
        })
      ) {
        moving = false
        break
      }
    }

    if (moving) {
      movables.forEach((m) => {
        m.position.x -= speed
      })
    }
  }
}

animate()

// Controles de teclado
window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase()

  if (e.key === ' ') {
    if (gameState.started) e.preventDefault()
    handleInteractKey()
    return
  }

  if (player.isInteracting) return

  if (key === 'w' || key === 'arrowup') {
    keys.w.pressed = true
    lastKey = 'w'
  } else if (key === 'a' || key === 'arrowleft') {
    keys.a.pressed = true
    lastKey = 'a'
  } else if (key === 's' || key === 'arrowdown') {
    keys.s.pressed = true
    lastKey = 's'
  } else if (key === 'd' || key === 'arrowright') {
    keys.d.pressed = true
    lastKey = 'd'
  }
})

window.addEventListener('keyup', (e) => {
  const key = e.key.toLowerCase()
  if (key === 'w' || key === 'arrowup') keys.w.pressed = false
  else if (key === 'a' || key === 'arrowleft') keys.a.pressed = false
  else if (key === 's' || key === 'arrowdown') keys.s.pressed = false
  else if (key === 'd' || key === 'arrowright') keys.d.pressed = false
})

// Controles táctiles en pantalla
document.querySelectorAll('#mobileControls [data-key]').forEach((btn) => {
  const k = btn.dataset.key
  const press = (ev) => {
    ev.preventDefault()
    if (k === ' ') {
      handleInteractKey()
      return
    }
    keys[k].pressed = true
    lastKey = k
  }
  const release = (ev) => {
    ev.preventDefault()
    if (k !== ' ') keys[k].pressed = false
  }
  btn.addEventListener('pointerdown', press)
  btn.addEventListener('pointerup', release)
  btn.addEventListener('pointerleave', release)
})

// Botón de inicio en el lobby
const startGameBtn = document.getElementById('startGameBtn')
if (startGameBtn) {
  startGameBtn.addEventListener('click', () => {
    const nameInput = document.getElementById('playerNameInput')
    const roomInput = document.getElementById('roomCodeInput')
    const charSelect = document.getElementById('characterSelect')

    gameState.clientId =
      gameState.clientId || `p_${Math.random().toString(36).slice(2, 8)}`
    gameState.playerName =
      (nameInput && nameInput.value.trim()) || 'Capitán'
    gameState.roomCode =
      (roomInput && roomInput.value.trim().toUpperCase()) || '6MESES'
    gameState.selectedChar = (charSelect && charSelect.value) || 'p1'
    gameState.started = true

    player.image = gameState.selectedChar === 'p2' ? p2Img : p1Img
    player.row = 0
    player.frames.val = 0

    const lobby = document.getElementById('lobbyOverlay')
    if (lobby) lobby.style.display = 'none'

    setupMultiplayer(gameState.roomCode)
    updateHud()
    broadcastState()

    if (typeof audio !== 'undefined' && audio.Map && audio.Map.play) {
      audio.Map.play()
    }
  })
}

const replayBtn = document.getElementById('replayBtn')
if (replayBtn) {
  replayBtn.addEventListener('click', () => {
    gameState.treasuresFound = 0
    characters.forEach((npc) => {
      npc.riddleSolved = false
      npc.dialogueIndex = 0
    })
    updateHud()
    const endingOverlay = document.getElementById('endingOverlay')
    if (endingOverlay) endingOverlay.style.display = 'none'
  })
}
