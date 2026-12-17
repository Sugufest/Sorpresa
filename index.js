const canvas = document.querySelector('canvas')
const c = canvas.getContext('2d')

canvas.width = 1024
canvas.height = 576
c.imageSmoothingEnabled = false

const offset = {
  x: -735,
  y: -650
}

const gameState = {
  started: false,
  playerName: 'Capitán',
  roomCode: '6MESES',
  selectedChar: 'p1',
  treasuresFound: 0,
  totalTreasures: 3,
  zoneName: 'Isla: Puerto Inicio',
  activeRiddle: null,
  remotePlayers: {},
  worldX: 0,
  worldY: 0
}

let multiplayerChannel = null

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

// Dibuja un frame de la cuadrícula 4x4 directamente (sin getImageData)
function drawGridSprite(img, row, col, x, y, size = 60) {
  if (!img.complete || img.naturalWidth === 0) return
  const cols = 4
  const rows = 4
  const fw = img.naturalWidth / cols
  const fh = img.naturalHeight / rows

  // Ajuste ligero hacia el centro de cada celda para evitar líneas divisorias
  const marginX = fw * 0.08
  const marginY = fh * 0.06

  c.drawImage(
    img,
    col * fw + marginX,
    row * fh + marginY,
    fw - marginX * 2,
    fh - marginY * 2,
    x,
    y,
    size,
    size
  )
}

function drawIslandWorld() {
  const ox = gameState.worldX
  const oy = gameState.worldY

  // Mar azul brillante
  c.fillStyle = '#1976d2'
  c.fillRect(0, 0, canvas.width, canvas.height)

  // Arena de la isla
  c.fillStyle = '#f5d08a'
  c.fillRect(150 + ox, 75 + oy, 724, 426)

  // Pasto verde
  c.fillStyle = '#4caf50'
  c.fillRect(190 + ox, 115 + oy, 644, 346)

  // Caminos de tierra
  c.fillStyle = '#d7b899'
  c.fillRect(468 + ox, 115 + oy, 88, 346)
  c.fillRect(230 + ox, 248 + oy, 564, 72)

  // Árboles en la isla
  const trees = [
    [215, 130],
    [280, 130],
    [680, 130],
    [745, 130],
    [215, 385],
    [745, 385]
  ]
  trees.forEach(([tx, ty]) => {
    const x = tx + ox
    const y = ty + oy
    c.fillStyle = '#5d4037'
    c.fillRect(x + 18, y + 30, 12, 22)
    c.fillStyle = '#1b5e20'
    c.fillRect(x, y, 48, 34)
    c.fillStyle = '#388e3c'
    c.fillRect(x + 6, y - 6, 36, 18)
  })
}

const player = {
  position: {
    x: canvas.width / 2 - 30,
    y: canvas.height / 2 - 30
  },
  width: 60,
  height: 60,
  row: 0,
  col: 0,
  frameElapsed: 0,
  animate: false,
  isInteracting: false,
  interactionAsset: null,
  draw() {
    const img = gameState.selectedChar === 'p2' ? p2Img : p1Img
    drawGridSprite(
      img,
      this.row,
      this.col,
      this.position.x,
      this.position.y,
      this.width
    )
    if (this.animate) {
      this.frameElapsed++
      if (this.frameElapsed % 10 === 0) {
        this.col = (this.col + 1) % 4
      }
    } else {
      this.col = 0
    }
  }
}

function makeNpc({ name, x, y, sprite, dialogue, riddle }) {
  return {
    name,
    position: { x, y },
    width: 60,
    height: 60,
    row: 0,
    col: 0,
    sprite,
    dialogue,
    dialogueIndex: 0,
    riddleSolved: false,
    riddle,
    draw() {
      const img = this.sprite === 'p2' ? p2Img : p1Img
      drawGridSprite(img, this.row, this.col, this.position.x, this.position.y, this.width)
      c.fillStyle = '#ffffff'
      c.strokeStyle = '#111111'
      c.lineWidth = 3
      c.font = '10px "Press Start 2P", cursive'
      c.textAlign = 'center'
      c.strokeText(this.name, this.position.x + this.width / 2, this.position.y - 8)
      c.fillText(this.name, this.position.x + this.width / 2, this.position.y - 8)
      c.textAlign = 'left'
    }
  }
}

const characters = [
  makeNpc({
    name: 'Luffy',
    x: 290,
    y: 250,
    sprite: 'p1',
    dialogue: [
      '¡Shishishi! ¡El One Piece está más allá del Grand Line!',
      'Responde mi acertijo para avanzar en estos 6 meses:'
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
  makeNpc({
    name: 'Zoro',
    x: 675,
    y: 250,
    sprite: 'p2',
    dialogue: [
      'Tch... no me digas que te perdiste otra vez.',
      'Demuestra que sabes leer el rumbo:'
    ],
    riddle: {
      question: '¿Cuántas espadas usa Zoro habitualmente?',
      options: ['Dos espadas', 'Tres espadas', 'Una katana'],
      answerIndex: 1,
      rewardText: 'Nada mal... Aquí tienes el Segundo Fragmento del Eternal Pose.'
    }
  }),
  makeNpc({
    name: 'Nami',
    x: 482,
    y: 125,
    sprite: 'p1',
    dialogue: [
      '¡El clima en este mar cambia en segundos!',
      'Resuelve este último acertijo para descubrir el tesoro:'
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

const boundaries = []
const battleZones = []
const movables = [...characters]
const battle = { initiated: false }

const keys = {
  w: { pressed: false },
  a: { pressed: false },
  s: { pressed: false },
  d: { pressed: false }
}

let lastKey = ''
let animationId = null

function localRectangularCollision({ rectangle1, rectangle2 }) {
  return (
    rectangle1.position.x + rectangle1.width >= rectangle2.position.x &&
    rectangle1.position.x <= rectangle2.position.x + rectangle2.width &&
    rectangle1.position.y <= rectangle2.position.y + rectangle2.height &&
    rectangle1.position.y + rectangle1.height >= rectangle2.position.y
  )
}

function findNearbyCharacter() {
  const pad = 28
  for (let i = 0; i < characters.length; i++) {
    const ch = characters[i]
    if (
      localRectangularCollision({
        rectangle1: {
          position: {
            x: player.position.x - pad,
            y: player.position.y - pad
          },
          width: player.width + pad * 2,
          height: player.height + pad * 2
        },
        rectangle2: ch
      })
    ) {
      return ch
    }
  }
  return null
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

  const nearby = findNearbyCharacter()
  if (nearby) {
    player.interactionAsset = nearby
    nearby.dialogueIndex = 0
    player.isInteracting = true
    if (box && textBox) {
      box.style.display = 'flex'
      textBox.textContent = `${nearby.name}: ${nearby.dialogue[0]}`
    }
  }
}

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
        if (
          Object.keys(gameState.remotePlayers).length < 3 ||
          gameState.remotePlayers[data.id]
        ) {
          gameState.remotePlayers[data.id] = data
          updateHud()
        }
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
    col: player.col,
    treasuresFound: gameState.treasuresFound,
    ts: Date.now()
  })
}

function animate() {
  animationId = window.requestAnimationFrame(animate)

  c.clearRect(0, 0, canvas.width, canvas.height)
  drawIslandWorld()

  characters.forEach((ch) => ch.draw())
  player.draw()

  const remoteList = Object.values(gameState.remotePlayers).slice(0, 3)
  remoteList.forEach((rp, idx) => {
    const rx = player.position.x + (idx + 1) * 62
    const ry = player.position.y
    const img = rp.char === 'p2' ? p2Img : p1Img
    drawGridSprite(img, rp.row || 0, rp.col || 0, rx, ry, 54)
    c.fillStyle = '#fbbf24'
    c.font = '9px "Press Start 2P", cursive'
    c.textAlign = 'center'
    c.fillText(rp.name || 'Tripulante', rx + 27, ry - 6)
    c.textAlign = 'left'
  })

  if (gameState.started && !player.isInteracting && !battle.initiated) {
    const nearby = findNearbyCharacter()
    if (nearby) {
      c.fillStyle = 'rgba(0,0,0,0.75)'
      c.fillRect(canvas.width / 2 - 140, canvas.height - 46, 280, 30)
      c.fillStyle = '#fbbf24'
      c.font = '10px "Press Start 2P", cursive'
      c.textAlign = 'center'
      c.fillText(
        `[ESPACIO] Hablar con ${nearby.name}`,
        canvas.width / 2,
        canvas.height - 27
      )
      c.textAlign = 'left'
    }
  }

  player.animate = false
  if (!gameState.started || battle.initiated || player.isInteracting) return

  const speed = 3
  if (keys.w.pressed && lastKey === 'w') {
    player.animate = true
    player.row = 1
    gameState.worldY += speed
    movables.forEach((m) => {
      m.position.y += speed
    })
  } else if (keys.a.pressed && lastKey === 'a') {
    player.animate = true
    player.row = 2
    gameState.worldX += speed
    movables.forEach((m) => {
      m.position.x += speed
    })
  } else if (keys.s.pressed && lastKey === 's') {
    player.animate = true
    player.row = 0
    gameState.worldY -= speed
    movables.forEach((m) => {
      m.position.y -= speed
    })
  } else if (keys.d.pressed && lastKey === 'd') {
    player.animate = true
    player.row = 3
    gameState.worldX -= speed
    movables.forEach((m) => {
      m.position.x -= speed
    })
  }
}

animate()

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

    player.row = 0
    player.col = 0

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
