function rectangularCollision({ rectangle1, rectangle2 }) {
  if (!rectangle1 || !rectangle2) return false

  const w1 = rectangle1.width || 48
  const h1 = rectangle1.height || 48
  const w2 = rectangle2.width || 48
  const h2 = rectangle2.height || 48

  return (
    rectangle1.position.x + w1 >= rectangle2.position.x &&
    rectangle1.position.x <= rectangle2.position.x + w2 &&
    rectangle1.position.y <= rectangle2.position.y + h2 &&
    rectangle1.position.y + h1 >= rectangle2.position.y
  )
}

function checkForCharacterCollision({
  characters,
  player,
  characterOffset = { x: 0, y: 0 }
}) {
  if (!player) return
  player.interactionAsset = null

  if (!Array.isArray(characters)) return

  for (let i = 0; i < characters.length; i++) {
    const character = characters[i]
    if (!character || !character.position) continue

    if (
      rectangularCollision({
        rectangle1: player,
        rectangle2: {
          ...character,
          width: character.width || 48,
          height: character.height || 48,
          position: {
            x: character.position.x + characterOffset.x,
            y: character.position.y + characterOffset.y
          }
        }
      })
    ) {
      player.interactionAsset = character
      break
    }
  }
}

function formatTreasureProgress(found, total) {
  return `${Math.max(0, found)}/${Math.max(1, total)}`
}
