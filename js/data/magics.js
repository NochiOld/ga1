var MAGIC_XML = `
# ============================================================
# ФОРМАТ (25 колонок, пустое = "-")
# id | element | icon | method | tier | cd | cd_mode |
# damage | size | count | max_targets | spread |
# duration | tick_interval | stacking | source | target |
# follow | speed | cast_delay | pierce | max_distance |
# effects | asset | sound
# ============================================================
# 🎯 ВНЕШКОЛЬНЫЕ (none) — tier 0 (в magicSelect)
# ============================================================
n_magic_bullet | none | ✨ | projectile | 0 | 2.0 | after_cast | 40 | 0 | 1 | 1 | 0 | 0 | 0 | stack:5 | self | enemy | target | 500 | 0 | 0 | 900 | DMG30 | 4:assets/magic/n_magic_bullet.png:32x32 | assets/sound/n_magic_bullet.ogg
n_spirit | none | 👻 | turret | 0 | 1.2 | after_end | 12 | 220 | 1 | 1 | 0 | 5 | 0.2 | stack:5 | self | enemy | target | 0 | 0 | 0 | 300 | DMG30 | 4:assets/magic/n_spirit.png:40x40 | assets/sound/n_spirit.ogg
n_invisibility | none | 🫥 | invisibility | 1 | 8.0 | after_end | 0 | 0 | 1 | 1 | 0 | 2 | 0 | none | self | self | caster | 0 | 0 | 0 | 0 | - | 4:assets/magic/n_invisibility.png:32x32 | assets/sound/n_invisibility.ogg
n_barrier | none | 🛡 | barrier | 1 | 2.0 | after_end | 0 | 0 | 1 | 1 | 0 | 30 | 0 | none | self | self | caster | 0 | 0 | 0 | 0 | - | 4:assets/magic/n_barrier.png:40x40 | assets/sound/n_barrier.ogg
n_magic_circle | none | 🔯 | magic_circle | 0 | 12.0 | after_end | 0 | 150 | 1 | 1 | 0 | 6 | 0.5 | stack:5 | self | self | caster | 0 | 0 | 0 | 0 | DMG30 | 6:assets/magic/n_magic_circle.png:200x200 | assets/sound/n_magic_circle.ogg
# ============================================================
# 🔥 ОГОНЬ (fire)
# ============================================================
fire_ball | fire | 🔥 | projectile_burst | 0 | 4.5 | after_cast | 140 | 85 | 1 | -1 | 0 | 0 | 0 | none | self | enemy | target | 600 | 0 | 0 | 900 | BRN3 | 6:assets/magic/fire_ball.png:48x48 | assets/sound/fire_ball.ogg
fire_wall | fire | 🔥 | wall_reflect | 2 | 8.0 | after_end | 6 | 300 | 1 | -1 | 0 | 6 | 0.3 | refresh | self | enemy | static | 0 | 0 | 0 | 300 | BRN2 | 6:assets/magic/fire_wall.png:320x64 | assets/sound/fire_wall.ogg
fire_ignite | fire | 🔥 | mark | 2 | 6.0 | after_end | 8 | 200 | 1 | -1 | 0 | 3 | 1.0 | refresh | self | enemy | target | 0 | 0 | 0 | 300 | BRN3 | 4:assets/magic/fire_ignite.png:32x32 | assets/sound/fire_ignite.ogg
fire_echo_burst | fire | ☄️ | chain_explosion | 3 | 9.0 | after_cast | 130 | 80 | 1 | -1 | 0 | 0 | 0 | none | self | enemy | target | 0 | 0 | 0 | 300 | BRN2 | 6:assets/magic/fire_echo_burst.png:64x64 | assets/sound/fire_explode.ogg
fire_inferno | fire | 🔥 | nova_global | 8 | 30.0 | after_end | 1400 | 4000 | 1 | -1 | 0 | 1.5 | 0.5 | refresh | self | enemy | caster | 0 | 0 | -1 | 4000 | BRN5 | 8:assets/magic/fire_inferno.png:256x256 | assets/sound/fire_inferno.ogg
# ============================================================
# ❄️ ХОЛОД (ice)
# ============================================================
ice_shard | ice | ❄️ | piercing_line | 0 | 4.0 | after_cast | 130 | 0 | 1 | 1 | 0 | 0 | 0 | none | self | enemy | target | 900 | 0 | -1 | 600 | FRZ1 | 4:assets/magic/ice_shard.png:64x32 | assets/sound/ice_shard.ogg
ice_wall | ice | ❄️ | wall_reflect | 2 | 8.0 | after_end | 20 | 300 | 1 | -1 | 0 | 8 | 0.3 | refresh | self | enemy | static | 0 | 0 | 0 | 300 | SLW60 | 6:assets/magic/ice_wall.png:320x64 | assets/sound/ice_wall.ogg
ice_freeze | ice | 🧊 | mark | 2 | 8.0 | after_end | 10 | 200 | 1 | -1 | 0 | 2 | 1.0 | refresh | self | enemy | target | 0 | 0 | 0 | 200 | FRZ2+SLW50 | 4:assets/magic/ice_freeze.png:40x40 | assets/sound/ice_freeze.ogg
ice_aura | ice | ❄️ | aura_damage | 4 | 8.0 | after_end | 8 | 80 | 1 | -1 | 0 | 0 | 0.1 | refresh | self | enemy | caster | 0 | 0 | 0 | 0 | SLW45 | 6:assets/magic/ice_aura.png:160x160 | assets/sound/ice_aura.ogg
ice_absolute | ice | ❄️ | storm_global | 8 | 30.0 | after_end | 1300 | 4000 | 1 | -1 | 0 | 2.0 | 0.15 | refresh | self | enemy | caster | 0 | 0 | -1 | 4000 | FRZ5 | 8:assets/magic/ice_absolute.png:256x256 | assets/sound/ice_absolute.ogg
# ============================================================
# ⚡ МОЛНИЯ (lightning)
# ============================================================
lightning_chain | lightning | ⚡ | chain | 0 | 4.5 | after_cast | 140 | 250 | 4 | 4 | 0 | 0 | 0 | none | self | enemy | target | 0 | 0 | 0 | 250 | SHK1 | 4:assets/magic/lightning_chain.png:64x64 | assets/sound/lightning_chain.ogg
lightning_storm | lightning | 🌩 | zone | 3 | 9.0 | after_end | 18 | 280 | 1 | 3 | 0 | 3 | 0.3 | refresh | self | ground | static | 0 | 0 | 0 | 280 | SHK1 | 6:assets/magic/lightning_storm.png:280x280 | assets/sound/lightning_storm.ogg
lightning_shock | lightning | ⚡ | mark | 2 | 6.0 | after_end | 5 | 200 | 1 | -1 | 0 | 1 | 1.0 | refresh | self | enemy | target | 0 | 0 | 0 | 200 | SHK1 | 4:assets/magic/lightning_shock.png:32x32 | assets/sound/lightning_shock.ogg
lightning_delay | lightning | ⚡ | delayed_burst | 3 | 9.0 | after_cast | 260 | 120 | 1 | -1 | 0 | 1.5 | 0 | none | self | enemy | target | 0 | 1.5 | 0 | 300 | SHK1 | 6:assets/magic/lightning_delay.png:128x128 | assets/sound/lightning_delay.ogg
lightning_raijin | lightning | ⚡ | storm_global | 8 | 30.0 | after_end | 250 | 4000 | 10 | -1 | 0 | 2.0 | 0.15 | refresh | self | enemy | caster | 0 | 0 | -1 | 4000 | SHK1 | 8:assets/magic/lightning_raijin.png:256x256 | assets/sound/lightning_raijin.ogg
# ============================================================
# 💀 ТЬМА (dark)
# ============================================================
dark_arrow | dark | 💀 | burst_fan | 0 | 4.0 | after_cast | 40 | 40 | 3 | 3 | 60 | 0 | 0 | none | self | enemy | target | 700 | 0 | 0 | 500 | DRN10 | 4:assets/magic/dark_arrow.png:32x32 | assets/sound/dark_arrow.ogg
dark_nova | dark | 💀 | nova | 2 | 6.0 | after_cast | 180 | 200 | 1 | -1 | 0 | 0 | 0 | none | self | enemy | caster | 0 | 0 | 0 | 0 | - | 6:assets/magic/dark_nova.png:200x200 | assets/sound/dark_nova.ogg
dark_curse | dark | 👁 | mark | 3 | 8.0 | after_end | 5 | 200 | 1 | -1 | 0 | 4 | 1.0 | refresh | self | enemy | target | 0 | 0 | 0 | 200 | VUL20 | 4:assets/magic/dark_curse.png:32x32 | assets/sound/dark_curse.ogg
dark_aura | dark | 🩸 | aura_damage | 4 | 8.0 | after_end | 8 | 90 | 1 | -1 | 0 | 0 | 0.1 | refresh | self | enemy | caster | 0 | 0 | 0 | 0 | DRN15 | 6:assets/magic/dark_aura.png:180x180 | assets/sound/dark_aura.ogg
dark_reaper | dark | 💀 | nova_global | 8 | 30.0 | after_end | 1400 | 4000 | 1 | -1 | 0 | 1.5 | 0.5 | refresh | self | enemy | caster | 0 | 0 | -1 | 4000 | DRN20 | 8:assets/magic/dark_reaper.png:256x256 | assets/sound/dark_reaper.ogg
# ============================================================
# ✨ СВЕТ (holy)
# ============================================================
holy_spark | holy | ✨ | multi_target | 0 | 4.0 | after_cast | 45 | 0 | 3 | 3 | 0 | 0 | 0 | none | self | enemy | target | 850 | 0 | 0 | 500 | - | 4:assets/magic/holy_spark.png:32x32 | assets/sound/holy_spark.ogg
holy_zone | holy | ✨ | zone | 3 | 8.0 | after_end | 30 | 180 | 1 | -1 | 0 | 4 | 0.3 | refresh | self | ground | static | 0 | 0 | 0 | 180 | BLN1 | 6:assets/magic/holy_zone.png:180x180 | assets/sound/holy_zone.ogg
holy_blind | holy | ✨ | mark | 2 | 8.0 | after_end | 10 | 200 | 1 | -1 | 0 | 3 | 1.0 | refresh | self | enemy | target | 0 | 0 | 0 | 200 | BLN4 | 4:assets/magic/holy_blind.png:32x32 | assets/sound/holy_blind.ogg
holy_heal | holy | 💚 | buff_zone | 5 | 14.0 | after_end | 0 | 150 | 1 | 1 | 0 | 4 | 1.0 | refresh | self | ally | caster | 0 | 0 | 0 | 0 | HPR5% | 6:assets/magic/holy_heal.png:200x200 | assets/sound/holy_heal.ogg
holy_judgment | holy | ✨ | beam_global | 8 | 30.0 | after_end | 1500 | 4000 | 1 | -1 | 0 | 1.0 | 0.1 | refresh | self | front | caster | 0 | 0 | -1 | 4000 | BLN2 | 8:assets/magic/holy_judgment.png:256x256 | assets/sound/holy_judgment.ogg
# ============================================================
# 🌪️ ВОЗДУХ (wind)
# ============================================================
wind_gust | wind | 🌪 | burst_fan | 0 | 4.0 | after_cast | 30 | 40 | 5 | 5 | 60 | 0 | 0 | none | self | enemy | target | 700 | 0 | 0 | 400 | KB60 | 4:assets/magic/wind_gust.png:32x32 | assets/sound/wind_gust.ogg
wind_sweep | wind | 🌪 | moving_zone | 3 | 8.0 | after_end | 50 | 240 | 1 | -1 | 0 | 3 | 0.3 | refresh | self | enemy | target | 120 | 0 | 0 | 600 | SLW20+KB | 6:assets/magic/wind_sweep.png:120x120 | assets/sound/wind_sweep.ogg
wind_vuln | wind | 🌪 | mark | 2 | 8.0 | after_end | 10 | 200 | 1 | -1 | 0 | 4 | 1.0 | refresh | self | enemy | target | 0 | 0 | 0 | 200 | SLW25 | 4:assets/magic/wind_vuln.png:32x32 | assets/sound/wind_vuln.ogg
wind_blades | wind | 🗡 | burst_fan | 3 | 5.5 | after_cast | 50 | 40 | 4 | 4 | 45 | 0 | 0 | none | self | enemy | target | 700 | 0 | 0 | 500 | KB30 | 6:assets/magic/wind_blades.png:48x48 | assets/sound/wind_blades.ogg
wind_tempest | wind | 🌪 | storm_global | 8 | 30.0 | after_end | 90 | 4000 | 15 | -1 | 0 | 2.0 | 0.15 | refresh | self | enemy | caster | 0 | 0 | -1 | 4000 | SLW30 | 8:assets/magic/wind_tempest.png:256x256 | assets/sound/wind_tempest.ogg
# ============================================================
# 🐾 ПЕТЫ (25 колонок, source=pet, element=none)
# ============================================================
pet_fairy | none | 🧚 | projectile | 5 | 1.2 | after_cast | 8 | 0 | 1 | 1 | 0 | 0 | 0 | none | pet | enemy | target | 500 | 0 | 0 | 300 | - | 4:assets/pets/pet_fairy.png:24x24 | assets/sound/pet_fairy.ogg
pet_wolf | none | 🐺 | burst | 10 | 0.8 | after_cast | 15 | 40 | 1 | 1 | 0 | 0 | 0 | none | pet | enemy | target | 0 | 0 | 0 | 40 | - | 4:assets/pets/pet_wolf.png:32x32 | assets/sound/pet_wolf.ogg
pet_dragon | none | 🐉 | cone | 15 | 1.5 | after_cast | 25 | 100 | 1 | -1 | 90 | 0.3 | 0.5 | refresh | pet | enemy | target | 0 | 0 | 0 | 100 | BRN3 | 4:assets/pets/pet_dragon.png:48x48 | assets/sound/pet_dragon.ogg
pet_ember | none | 🔥 | projectile | -1 | 1.0 | after_cast | 20 | 0 | 1 | 1 | 0 | 0 | 0 | none | pet | enemy | target | 500 | 0 | 0 | 300 | BRN3 | 4:assets/pets/pet_ember.png:40x40 | assets/sound/pet_ember.ogg
pet_frost | none | ❄️ | projectile | -1 | 1.1 | after_cast | 18 | 0 | 1 | 1 | 0 | 0 | 0 | none | pet | enemy | target | 500 | 0 | 0 | 300 | FRZ1 | 4:assets/pets/pet_frost.png:40x40 | assets/sound/pet_frost.ogg
pet_gale | none | 🌪 | aura_damage | -1 | 0.9 | after_cast | 15 | 80 | 1 | -1 | 0 | 0 | 0.1 | refresh | pet | enemy | caster | 0 | 0 | 0 | 0 | SLW30 | 4:assets/pets/pet_gale.png:40x40 | assets/sound/pet_gale.ogg
pet_shade | none | 🕳 | projectile | -1 | 1.3 | after_cast | 25 | 0 | 1 | 1 | 0 | 0 | 0 | none | pet | enemy | target | 500 | 0 | 0 | 300 | BLN2+DRN10 | 4:assets/pets/pet_shade.png:40x40 | assets/sound/pet_shade.ogg
pet_bone | none | 🦴 | burst | -1 | 1.2 | after_cast | 22 | 40 | 1 | 1 | 0 | 0 | 0 | none | pet | enemy | target | 0 | 0 | 0 | 40 | KB60 | 4:assets/pets/pet_bone.png:40x40 | assets/sound/pet_bone.ogg
pet_blood | none | 🩸 | burst | -1 | 1.0 | after_cast | 20 | 40 | 1 | 1 | 0 | 0 | 0 | none | pet | enemy | target | 0 | 0 | 0 | 40 | DRN10 | 4:assets/pets/pet_blood.png:40x40 | assets/sound/pet_blood.ogg
pet_rune | none | 🔮 | multi_target | -1 | 1.4 | after_cast | 28 | 0 | 3 | 3 | 0 | 0 | 0 | none | pet | enemy | target | 500 | 0 | 0 | 300 | - | 4:assets/pets/pet_rune.png:40x40 | assets/sound/pet_rune.ogg
# ============================================================
# 🐉 BEH-ЗАКЛИНАНИЯ (выдаются артефактами)
# ============================================================
beh_flame_breath | fire | 🐲 | cone | -1 | 5.0 | after_end | 20 | 300 | 1 | -1 | 60 | 5 | 0.5 | refresh | self | front | caster | 0 | 0 | 0 | 300 | BRN3 | 4:assets/magic/fire_ignite_cone.svg:32x32 | assets/sound/fire_ignite.ogg
beh_fox_tail | ice | 🦊 | cone_back | -1 | 5.0 | after_end | 20 | 300 | 1 | -1 | 60 | 5 | 0.5 | refresh | self | front | caster | 0 | 0 | 0 | 300 | FRZ2+SLW30 | 4:assets/magic/ice_freeze_cone_back.svg:32x32 | assets/sound/ice_freeze.ogg
beh_chain_nova | dark | 🌑 | chain | -1 | 6.0 | after_cast | 100 | 250 | 4 | 4 | 0 | 0 | 0 | none | self | enemy | target | 0 | 0 | 0 | 250 | DRN10 | 4:assets/magic/dark_nova_chain.svg:32x32 | assets/sound/dark_nova.ogg
beh_laser | none | 🔦 | beam | -1 | 8.0 | after_cast | 80 | 40 | 1 | 1 | 0 | 0.3 | 0.1 | refresh | self | enemy | target | 0 | 0 | 0 | 800 | - | 4:assets/magic/arcaneRay_beam.svg:32x32 | assets/sound/n_magic_bullet.ogg
beh_shotgun | fire | 🔫 | burst_fan | -1 | 4.5 | after_cast | 60 | 0 | 3 | 3 | 60 | 0 | 0 | none | self | enemy | target | 600 | 0 | 0 | 900 | BRN2 | 4:assets/magic/fire_ball_fan.svg:48x48 | assets/sound/fire_ball.ogg
beh_mine | ice | 💣 | delayed_burst | -1 | 6.0 | after_cast | 150 | 120 | 1 | -1 | 0 | 1.5 | 0 | none | self | enemy | target | 0 | 1.5 | 0 | 300 | FRZ2 | 4:assets/magic/ice_shard_mine.svg:32x32 | assets/sound/ice_shard.ogg
beh_tornado | wind | 🌪 | moving_zone | -1 | 6.0 | after_end | 40 | 240 | 1 | -1 | 0 | 3 | 0.3 | refresh | self | enemy | target | 120 | 0 | 0 | 600 | SLW20+KB | 4:assets/magic/wind_gust_zone.svg:120x120 | assets/sound/wind_gust.ogg
`;
var FUSIONS_XML = `
# id | name | icon | level | element | requires | desc | magics
inferno | Инферно | 🔥 | 20 | 0.10 | fire | | Огненные взрывы + лава | fire_ball + fire_wall
blizzard | Метель | ❄️ | 20 | 0.10 | ice | | Осколки бьют всех | ice_shard + ice_wall
thunderGod | Громовержец | ⚡ | 20 | 0.10 | lightning | | Молнии чаще | lightning_chain + lightning_storm
storm | Шторм | 🌪️ | 50 | wind | 0.10 | | Вихрь + молнии | wind_sweep + lightning_storm
starfall | Звёздопад | 💫 | 50 | holy | 0.10 | | Звёздный дождь | holy_spark + holy_judgment
soulReaper | Жнец душ | 💀 | 70 | dark | 0.10 | | Духи + тьма | dark_arrow + dark_nova
frozenSun | Ледяное солнце | ☀️ | 70 | ice | 0.10 | | Взрывы морозят | ice_freeze + fire_ball
arcaneStorm | Тайный шторм | 🌪 | 70 | lightning | 0.10 | | Луч + молния | n_magic_bullet + lightning_chain
`;

var ULTIMATES_XML = `
# id | name | icon | level | requires | desc | asset
apocalypse | Апокалипсис | 💀 | 100 | inferno | Весь экран горит | assets/magic/ult_apocalypse.svg
absolute_Zero | Абсолютный ноль | ❄️ | 100 | blizzard | Заморозка 5с | assets/magic/ult_absolute_zero.svg
raijin | Райдзин | ⚡ | 100 | thunderGod | Молнии 0.2с | assets/magic/ult_raijin.svg
`;