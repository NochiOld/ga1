/* ============================================================
   DATA/ARTIFACTS.JS — артефакты.
Формат: id | name | icon | rarity | stat | val | desc | 
   rarity: common/rare/epic/legendary
   ============================================================ */
var ARTIFACTS_XML = `
# id | name | icon | rarity | stat | val | chance | desc | behavior

# ============================================================
# COMMON
# ============================================================
a_dmg | Кольцо силы | 💍 | common | damage | 0.08 | 10 | +8% урона | 
a_area | Сфера | 🔮 | common | areaRad | 0.10 | 10 | +10% область | 
a_cd | Песочные часы | ⏳ | common | cdMul | 0.06 | 10 | -6% КД | 
a_speed | Сапоги | 👢 | common | moveSpeed | 0.08 | 10 | +8% скорость | 
a_hp | Сердце | ❤️ | common | maxHp | 20 | 10 | +20 HP | 
a_regen | Кольцо регена | 💚 | common | regen | 0.8 | 10 | +0.8 HP/сек | 
a_xp | Книга | 📘 | common | xpMul | 0.10 | 10 | +10% опыта | 

# ============================================================
# RARE
# ============================================================
a_pickup | Магнит | 🧲 | rare | pickupRange | 0.20 | 0.20 | +20% сбор | 
a_crit | Глаз | 👁 | rare | critChance | 0.05 | 0.20 | +5% крит | 
a_vamp | Клык | 🦷 | rare | vamp | 0.02 | 0.20 | +2% вампир | 
a_dodge | Плащ | 🧥 | rare | dodge | 0.03 | 0.20 | +3% уклон | 
a_shield | Щит | 🛡 | rare | shield | 15 | 0.20 | +15 щита | 

# ============================================================
# EPIC
# ============================================================
a_multicast | Двойная звезда | ⭐ | epic | multiCast | 0.10 | 0.10 | +10% двойной каст | 
a_exec | Коса | 🌾 | epic | execDmg | 0.15 | 0.10 | +15% по <30% | 
a_second | Второй шанс | 💫 | epic | secondLife | 0.10 | 0.10 | +10% выжить | 
a_burn | Огненный камень | 🔥 | epic | burnDmg | 4 | 0.10 | +4 ожог | 

# ============================================================
# LEGENDARY
# ============================================================
a_ultra | Корона | 👑 | legendary | allDmg | 0.05 | 0.3 | +5% ко всему | 
a_ultracd | Вечность | ♾ | legendary | cdMul | 0.10 | 0.3 | -10% КД | 
a_ultraxp | Мудрость | 📖 | legendary | xpMul | 0.20 | 0.3 | +20% опыта | 
a_ultra_crit | Абсолют | 💎 | legendary | critChance | 0.3 | 0.10 | +10% крит | 
a_ultra_hp | Титанизм | 🗿 | legendary | maxHp | 50 | 0.3 | +50 HP | 

# ============================================================
# BEHAVIOR (меняют метод воздействия)
# ============================================================
beh_flame_breath | Пламя дракона | 🐲 | epic | damage | 0.05 | 1 |  | beh_flame_breath
beh_fox_tail     | Хвост лисы    | 🦊 | epic | damage | 0.05 | 1 |  | beh_fox_tail
beh_chain_nova   | Цепная нова   | 🌑 | epic | damage | 0.05 | 1 |  | beh_chain_nova
beh_laser        | Лазер         | 🔦 | legendary | damage | 0.05 | 0.5 |  | beh_laser
beh_shotgun      | Дробовик      | 🔫 | rare | damage | 0.05 | 2 |  | beh_shotgun
beh_mine         | Мина          | 💣 | rare | damage | 0.05 | 2 |  | beh_mine
beh_tornado      | Торнадо       | 🌪 | epic | damage | 0.05 | 1 |  | beh_tornado
`;