const battleBackgroundImage = new Image()
battleBackgroundImage.src = './img/battleBackground.png'
const battleBackground = new Sprite({
  position: {
    x: 0,
    y: 0
  },
  image: battleBackgroundImage
})

let enemyMonster
let playerMonster
let renderedSprites = []
let battleAnimationId = null
let queue = []

const fallbackAttacks = {
  'Gomu Gomu': { name: 'Gomu Gomu', damage: 30, type: 'Paramecia', color: '#dc2626' },
  'Santoryu': { name: 'Santoryu', damage: 25, type: 'Espada', color: '#16a34a' },
  'Diable Jambe': { name: 'Diable Jambe', damage: 35, type: 'Fuego', color: '#ea580c' },
  'Haki': { name: 'Haki', damage: 20, type: 'Voluntad', color: '#2563eb' }
}

function getAttackData(attackName) {
  if (typeof attacks !== 'undefined' && attacks[attackName]) {
    return attacks[attackName]
  }
  return (
    fallbackAttacks[attackName] || {
      name: attackName,
      damage: 20,
      type: 'Normal',
      color: '#111111'
    }
  )
}

function drawBattleBackgroundFallback() {
  if (battleBackgroundImage.complete && battleBackgroundImage.naturalWidth > 0) {
    battleBackground.draw()
    return
  }

  const grad = c.createLinearGradient(0, 0, 0, canvas.height)
  grad.addColorStop(0, '#0f172a')
  grad.addColorStop(0.55, '#1d4ed8')
  grad.addColorStop(1, '#0284c7')
  c.fillStyle = grad
  c.fillRect(0, 0, canvas.width, canvas.height)

  // Suelo / plataforma de combate retro
  c.fillStyle = '#fde68a'
  c.beginPath()
  c.ellipse(260, 410, 140, 38, 0, 0, Math.PI * 2)
  c.fill()

  c.beginPath()
  c.ellipse(760, 210, 140, 38, 0, 0, Math.PI * 2)
  c.fill()
}

function returnToOverworld() {
  gsap.to('#overlappingDiv', {
    opacity: 1,
    duration: 0.35,
    onComplete: () => {
      if (battleAnimationId) cancelAnimationFrame(battleAnimationId)
      const ui = document.querySelector('#userInterface')
      if (ui) ui.style.display = 'none'

      battle.initiated = false
      animate()

      gsap.to('#overlappingDiv', {
        opacity: 0,
        duration: 0.35
      })

      if (typeof audio !== 'undefined' && audio.Map && audio.Map.play) {
        audio.Map.play()
      }
    }
  })
}

function initBattle() {
  const ui = document.querySelector('#userInterface')
  const dialogueBox = document.querySelector('#dialogueBox')
  const enemyHealthBar = document.querySelector('#enemyHealthBar')
  const playerHealthBar = document.querySelector('#playerHealthBar')
  const attacksBox = document.querySelector('#attacksBox')
  const enemyNameEl = document.querySelector('#enemyName')
  const playerNameEl = document.querySelector('#playerName')
  const attackTypeEl = document.querySelector('#attackType')

  if (ui) ui.style.display = 'block'
  if (dialogueBox) dialogueBox.style.display = 'none'
  if (enemyHealthBar) enemyHealthBar.style.width = '100%'
  if (playerHealthBar) playerHealthBar.style.width = '100%'
  if (attacksBox) attacksBox.replaceChildren()
  if (attackTypeEl) {
    attackTypeEl.textContent = 'Tipo'
    attackTypeEl.style.color = '#111111'
  }

  const enemyConfig =
    typeof monsters !== 'undefined' && monsters.Draggle
      ? monsters.Draggle
      : {
          position: { x: 700, y: 120 },
          image: p2Img,
          frames: { max: 4, hold: 16 },
          row: 0,
          totalRows: 4,
          scale: 0.85,
          isEnemy: true,
          name: 'Guardián Pirata',
          attacks: [fallbackAttacks['Santoryu'], fallbackAttacks['Haki']]
        }

  const playerConfig =
    typeof monsters !== 'undefined' && monsters.Emby
      ? monsters.Emby
      : {
          position: { x: 200, y: 310 },
          image: gameState.selectedChar === 'p2' ? p2Img : p1Img,
          frames: { max: 4, hold: 16 },
          row: 1,
          totalRows: 4,
          scale: 0.9,
          isEnemy: false,
          name: gameState.playerName || 'Capitán',
          attacks: [
            fallbackAttacks['Gomu Gomu'],
            fallbackAttacks['Diable Jambe'],
            fallbackAttacks['Santoryu'],
            fallbackAttacks['Haki']
          ]
        }

  enemyMonster = new Monster(enemyConfig)
  playerMonster = new Monster(playerConfig)
  renderedSprites = [enemyMonster, playerMonster]
  queue = []

  if (enemyNameEl) enemyNameEl.textContent = enemyMonster.name
  if (playerNameEl) playerNameEl.textContent = playerMonster.name

  playerMonster.attacks.forEach((attack) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = attack.name
    if (attacksBox) attacksBox.append(button)
  })

  // Solo escuchamos los botones dentro de #attacksBox
  document.querySelectorAll('#attacksBox button').forEach((button) => {
    button.addEventListener('click', (e) => {
      if (dialogueBox && dialogueBox.style.display === 'block') return

      const selectedAttack = getAttackData(e.currentTarget.textContent)
      playerMonster.attack({
        attack: selectedAttack,
        recipient: enemyMonster,
        renderedSprites
      })

      if (enemyMonster.health <= 0) {
        queue.push(() => {
          enemyMonster.faint()
        })
        queue.push(() => {
          returnToOverworld()
        })
        return
      }

      const enemyAttacks = enemyMonster.attacks || [fallbackAttacks['Haki']]
      const randomAttack =
        enemyAttacks[Math.floor(Math.random() * enemyAttacks.length)]

      queue.push(() => {
        enemyMonster.attack({
          attack: randomAttack,
          recipient: playerMonster,
          renderedSprites
        })

        if (playerMonster.health <= 0) {
          queue.push(() => {
            playerMonster.faint()
          })
          queue.push(() => {
            returnToOverworld()
          })
        }
      })
    })

    button.addEventListener('mouseenter', (e) => {
      const selectedAttack = getAttackData(e.currentTarget.textContent)
      if (attackTypeEl) {
        attackTypeEl.textContent = selectedAttack.type
        attackTypeEl.style.color = selectedAttack.color
      }
    })
  })
}

function animateBattle() {
  battleAnimationId = window.requestAnimationFrame(animateBattle)
  drawBattleBackgroundFallback()

  renderedSprites.forEach((sprite) => {
    sprite.draw()
  })
}

const battleDialogueBox = document.querySelector('#dialogueBox')
if (battleDialogueBox) {
  battleDialogueBox.addEventListener('click', (e) => {
    if (queue.length > 0) {
      queue[0]()
      queue.shift()
    } else {
      e.currentTarget.style.display = 'none'
    }
  })
}
