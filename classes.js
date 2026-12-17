class Sprite {
  constructor({
    position,
    velocity = { x: 0, y: 0 },
    image,
    frames = { max: 1, hold: 10 },
    row = 0,
    totalRows = 1,
    sprites = null,
    animate = false,
    rotation = 0,
    scale = 1
  }) {
    this.position = position
    this.velocity = velocity
    this.image = new Image()
    this.frames = { ...frames, val: 0, elapsed: 0 }
    this.row = row
    this.totalRows = totalRows
    this.scale = scale
    this.width = 48
    this.height = 48

    this.image.onload = () => {
      this.width = (this.image.width / this.frames.max) * this.scale
      this.height = (this.image.height / this.totalRows) * this.scale
    }

    if (image && image.src) {
      this.image.src = image.src
    }

    this.animate = animate
    this.sprites = sprites
    this.opacity = 1
    this.rotation = rotation
  }

  draw() {
    if (!this.image.complete || this.image.naturalWidth === 0) return

    const frameW = this.image.width / this.frames.max
    const frameH = this.image.height / this.totalRows
    const drawW = frameW * this.scale
    const drawH = frameH * this.scale

    this.width = drawW
    this.height = drawH

    c.save()
    c.translate(this.position.x + drawW / 2, this.position.y + drawH / 2)
    c.rotate(this.rotation)
    c.translate(-this.position.x - drawW / 2, -this.position.y - drawH / 2)
    c.globalAlpha = this.opacity

    c.drawImage(
      this.image,
      this.frames.val * frameW,
      this.row * frameH,
      frameW,
      frameH,
      this.position.x,
      this.position.y,
      drawW,
      drawH
    )

    c.restore()

    if (!this.animate) {
      this.frames.val = 0
      return
    }

    if (this.frames.max > 1) {
      this.frames.elapsed++
    }

    if (this.frames.elapsed % this.frames.hold === 0) {
      if (this.frames.val < this.frames.max - 1) this.frames.val++
      else this.frames.val = 0
    }
  }
}

class Monster extends Sprite {
  constructor({
    position,
    velocity,
    image,
    frames = { max: 1, hold: 10 },
    row = 0,
    totalRows = 1,
    sprites,
    animate = false,
    rotation = 0,
    scale = 1,
    isEnemy = false,
    name = 'Enemigo',
    attacks = []
  }) {
    super({
      position,
      velocity,
      image,
      frames,
      row,
      totalRows,
      sprites,
      animate,
      rotation,
      scale
    })
    this.health = 100
    this.maxHealth = 100
    this.isEnemy = isEnemy
    this.name = name
    this.attacks = attacks
  }

  faint() {
    const dialogueBox = document.querySelector('#dialogueBox')
    if (dialogueBox) {
      dialogueBox.style.display = 'block'
      dialogueBox.innerHTML = `${this.name} fue derrotado!`
    }

    gsap.to(this.position, {
      y: this.position.y + 20,
      duration: 0.4
    })
    gsap.to(this, {
      opacity: 0,
      duration: 0.4
    })

    if (typeof audio !== 'undefined') {
      if (audio.battle && audio.battle.stop) audio.battle.stop()
      if (audio.victory && audio.victory.play) audio.victory.play()
    }
  }

  attack({ attack, recipient, renderedSprites }) {
    const dialogueBox = document.querySelector('#dialogueBox')
    if (dialogueBox) {
      dialogueBox.style.display = 'block'
      dialogueBox.innerHTML = `${this.name} usó ${attack.name}!`
    }

    const healthBar = this.isEnemy ? '#playerHealthBar' : '#enemyHealthBar'
    recipient.health = Math.max(0, recipient.health - attack.damage)

    const hitEffect = () => {
      gsap.to(healthBar, {
        width: `${(recipient.health / recipient.maxHealth) * 100}%`,
        duration: 0.3
      })

      gsap.to(recipient.position, {
        x: recipient.position.x + 10,
        yoyo: true,
        repeat: 5,
        duration: 0.08
      })

      gsap.to(recipient, {
        opacity: 0.2,
        repeat: 5,
        yoyo: true,
        duration: 0.08
      })
    }

    const tl = gsap.timeline()
    const movementDistance = this.isEnemy ? -24 : 24

    tl.to(this.position, {
      x: this.position.x - movementDistance,
      duration: 0.15
    })
      .to(this.position, {
        x: this.position.x + movementDistance * 2,
        duration: 0.12,
        onComplete: () => {
          if (typeof audio !== 'undefined' && audio.tackleHit && audio.tackleHit.play) {
            audio.tackleHit.play()
          }
          hitEffect()
        }
      })
      .to(this.position, {
        x: this.position.x,
        duration: 0.15
      })
  }
}

class Boundary {
  static width = 48
  static height = 48

  constructor({ position }) {
    this.position = position
    this.width = Boundary.width
    this.height = Boundary.height
  }

  draw() {
    c.fillStyle = 'rgba(255, 0, 0, 0)'
    c.fillRect(this.position.x, this.position.y, this.width, this.height)
  }
}

class Character extends Sprite {
  constructor({
    position,
    velocity,
    image,
    frames = { max: 1, hold: 10 },
    row = 0,
    totalRows = 1,
    sprites,
    animate = false,
    rotation = 0,
    scale = 1,
    name = 'NPC',
    dialogue = [''],
    riddle = null
  }) {
    super({
      position,
      velocity,
      image,
      frames,
      row,
      totalRows,
      sprites,
      animate,
      rotation,
      scale
    })

    this.name = name
    this.dialogue = dialogue
    this.dialogueIndex = 0
    this.riddle = riddle
    this.riddleSolved = false
  }
}
