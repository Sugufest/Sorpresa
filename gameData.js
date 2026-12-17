const attacks = {
  'Gomu Gomu': {
    name: 'Gomu Gomu',
    damage: 30,
    type: 'Paramecia',
    color: '#dc2626'
  },
  Santoryu: {
    name: 'Santoryu',
    damage: 25,
    type: 'Espada',
    color: '#16a34a'
  },
  'Diable Jambe': {
    name: 'Diable Jambe',
    damage: 35,
    type: 'Fuego',
    color: '#ea580c'
  },
  Haki: {
    name: 'Haki',
    damage: 22,
    type: 'Voluntad',
    color: '#2563eb'
  }
}

const monsters = {
  Emby: {
    position: { x: 200, y: 310 },
    image: p1Img,
    frames: { max: 4, hold: 16 },
    row: 1,
    totalRows: 4,
    scale: 0.9,
    isEnemy: false,
    name: 'Capitán de 6 Meses',
    attacks: [
      attacks['Gomu Gomu'],
      attacks['Diable Jambe'],
      attacks['Santoryu'],
      attacks['Haki']
    ]
  },
  Draggle: {
    position: { x: 700, y: 120 },
    image: p2Img,
    frames: { max: 4, hold: 16 },
    row: 0,
    totalRows: 4,
    scale: 0.85,
    isEnemy: true,
    name: 'Guardián del Grand Line',
    attacks: [attacks['Santoryu'], attacks['Haki']]
  }
}

const silentSound = {
  play() {},
  stop() {}
}

const audio = {
  Map: silentSound,
  initBattle: silentSound,
  battle: silentSound,
  victory: silentSound,
  tackleHit: silentSound,
  fireballHit: silentSound,
  initFireball: silentSound
}

const ONE_PIECE_ISLANDS = [
  {
    id: 'villa-inicio',
    name: 'Isla: Puerto Inicio',
    hint: 'Habla con Luffy para empezar la ruta hacia Laugh Tale.'
  },
  {
    id: 'grand-line',
    name: 'Isla: Grand Line',
    hint: 'Resuelve el acertijo de Zoro y supera los combates.'
  },
  {
    id: 'laugh-tale',
    name: 'Isla: Laugh Tale (6 Meses)',
    hint: 'El verdadero One Piece te espera al completar los tesoros.'
  }
]
