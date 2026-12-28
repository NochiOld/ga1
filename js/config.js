/* ============================================================
   CONFIG.JS — полный конфиг.
   🌐 Мир бесконечный (без width/height).
   📈 HP мобов растёт быстрее.
   ❌ Из магий убран pull.
   ============================================================ */
var CONFIG = {
  world: {
    // ширина/высота — только для камеры, не для игрока
    virtualWidth: 999999,
    virtualHeight: 999999,
    cullDist: 1300,        // 🗑️ удалять объекты дальше от игрока
    despawnDist: 1300      // 📍 деспавн NPC
  },

  bossFight: {
    intervalSec: 300,     // 🆕 5 минут (было 300 в LevelSystem.nextBossAt)
    unlockAtBoss: 4,      // 🆕 4-й босс открывает следующий забег (было bossIndex === 3)
    finalBossCount: 10    // 🆕 10 боссов = финал (было >= 10)
  },

  runs: [
  { id: 1,  biome: 'run_1_name',  bg: 'assets/biomes/run_1.svg',  preview: 'assets/biomes/run_1_preview.svg',  mobs: ['slime','bat','zombie'], music: 'assets/music/run_1.ogg' },
  { id: 2,  biome: 'run_2_name',   bg: 'assets/biomes/run_2.svg',  preview: 'assets/biomes/run_2_preview.svg',  mobs: ['slime','ghost','zombie','elite1'], music: 'assets/music/run_2.ogg' },
  { id: 3,  biome: 'run_3_name',   bg: 'assets/biomes/run_3.svg',  preview: 'assets/biomes/run_3_preview.svg',  mobs: ['bat','ghost','voidling','elite1'], music: 'assets/music/run_3.ogg' },
  { id: 4,  biome: 'run_4_name',   bg: 'assets/biomes/run_4.svg',  preview: 'assets/biomes/run_4_preview.svg',  mobs: ['zombie','demon','elite1'], music: 'assets/music/run_4.ogg' },
  { id: 5,  biome: 'run_5_name',     bg: 'assets/biomes/run_5.svg',  preview: 'assets/biomes/run_5_preview.svg',  mobs: ['ghost','voidling','elite2'], music: 'assets/music/run_5.ogg' },
  { id: 6,  biome: 'run_6_name', bg: 'assets/biomes/run_6.svg',  preview: 'assets/biomes/run_6_preview.svg',  mobs: ['demon','voidling','elite2'], music: 'assets/music/run_6.ogg' },
  { id: 7,  biome: 'run_7_name',   bg: 'assets/biomes/run_7.svg',  preview: 'assets/biomes/run_7_preview.svg',  mobs: ['voidling','elite2','boss'], music: 'assets/music/run_7.ogg' },
  { id: 8,  biome: 'run_8_name',     bg: 'assets/biomes/run_8.svg',  preview: 'assets/biomes/run_8_preview.svg',  mobs: ['bat','ghost','demon'], music: 'assets/music/run_8.ogg' },
  { id: 9,  biome: 'run_9_name',   bg: 'assets/biomes/run_9.svg',  preview: 'assets/biomes/run_9_preview.svg',  mobs: ['slime','bat','zombie','ghost','demon','voidling','elite1','elite2'], music: 'assets/music/run_9.ogg' },
  { id: 10, biome: 'run_10_name',   bg: 'assets/biomes/run_10.svg', preview: 'assets/biomes/run_10_preview.svg', mobs: ['slime','bat','zombie','ghost','demon','voidling','elite1','elite2','boss'], music: 'assets/music/run_10.ogg' },
],
runScale: {
  hpBase: 0.5,      // hpMul = 1 + (N-1)^1.5 * hpBase
  hpPow: 1.5,
  dmgBase: 0.2,     // dmgMul = 1 + (N-1) * dmgBase
  spdBase: 0        // скорость НЕ трогаем
},

  view: {
    width: 1280, height: 720,
    baseScale: 1.0, // 🆕 1.0 = эталон
    minScale: 0.7,  // 🆕 чтобы на узких экранах не было слишком мелко
    maxScale: 1.5
  },

  player: {
    radius: 14,
    speed: 220,
    maxHp: 100,
    color: '#5cf',
    pickupRange: 100,
    invulnTime: 0.7,
    // 🆕 базовые статы для отображения и расчётов
    baseDamage: 30,
    baseCritChance: 0.05,
    baseCritDmg: 0.5,
    baseKd: 1.0,
    baseDuration: 1.0,
    baseRadius: 100,
    sprite: { path: 'assets/player/player.png', frameW: 32, frameH: 32, fps: 8, frames: 12, anim: { idle: [0,1,2,3], walk: [4,5,6,7,8,9,10,11] } }
  },

  spawn: {
    minRadius: 200,        // 📍 ближе к игроку (было 400)
    maxRadius: 500,        // 📍 но дальше viewport (было 340→360 = виден край)
    maxActive: 240,        // 👥 больше мобов (было 140)
	offscreenMul: 1.02,
    baseInterval: 0.28,    // ⚡ чаще спавн (было 0.38)
    eliteInterval: 20,
    hardCap: 260,
    rating: {
      baseRate: 1.0,
      growthPerMin: 0.18,
      maxRate: 7.0,
      eliteEvery: 20,
      strongBiasPerMin: 0.10
    }
  },

  // 📈 HP мобов растёт круче: было 0.35/ур, стало 0.55 + квадратичный
  mobScale: {
    linear: 0.55,      // +55% HP за каждый "уровень сложности"
    quadratic: 0.03,   // +3% HP² (усиливается к поздним уровням)
    speed: 0.15,       // +15% скорости за уровень сложности
    damage: 0.40       // +40% урона за уровень
  },

  xp: {
    baseReq: 35, grow: 1.11,
    small:  { value: 1,  chance: 0.75, radius: 3,  color: '#66ccff' },
    medium: { value: 5,  chance: 0.20, radius: 5,  color: '#ffdd44' },
    large:  { value: 20, chance: 0.045, radius: 7, color: '#ff66ff' },
    giant:  { value: 60, chance: 0.005, radius: 10, color: '#66ff66' }
  },

  magics: {},
  
  obelisks: {
    spawnInterval: 90,        // раз в 90 сек
    minDist: 4000,            // 4000 px (≈ 18 сек при 220 px/s)
    maxDist: 6000,            // 6000 px (≈ 27 сек)
    radius: 24,
    color: '#b080ff',
    icon: '🗿'
  },
};