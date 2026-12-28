/* ============================================================
   DATA/ENEMIES.JS — все враги.
Формат строк: id | name | emoji | ascii | hp | speed | radius | ai | damage | tier | flags | 
   flags: elite / boss / (пусто)
   asset: N:path:WxH
   ============================================================ */
var ENEMIES_XML = `
# id | name | emoji | ascii | hp | speed | radius | ai | damage | tier | flags | asset | drop

slime       | Слизь         | 🟢 | o | 30   | 60  | 14 | chase  | 6  | 0  |       | 4:assets/enemies/slime.png:32x32    | default
bat         | Летучая мышь  | 🦇 | ^ | 25   | 150 | 13 | flyby  | 9  | 1  |       | 4:assets/enemies/bat.png:32x32      | default
zombie      | Зомби         | 🧟 | Z | 80   | 45  | 16 | chase  | 14 | 2  |       | 6:assets/enemies/zombie.png:40x40   | default
ghost       | Призрак       | 👻 | G | 60   | 110 | 15 | chase  | 12 | 3  |       | 4:assets/enemies/ghost.png:36x36    | default
demon       | Демон         | 👹 | D | 160  | 90  | 18 | flyby  | 22 | 6  |       | 6:assets/enemies/demon.png:48x48    | default
voidling    | Пустотник     | 👾 | V | 240  | 130 | 18 | chase  | 30 | 10 |       | 6:assets/enemies/voidling.png:48x48 | default
elite1      | Элита-страж   | 👑 | E | 400  | 50  | 24 | chase  | 30 | 0  | elite | 6:assets/enemies/elite1.png:64x64   | default
elite2      | Элита-кристалл| 💎 | X | 900  | 55  | 26 | chase  | 45 | 8  | elite | 6:assets/enemies/elite2.png:72x72   | default
boss        | Босс-дракон   | 🐉 | B | 5000 | 40  | 40 | chase  | 60 | 0  | boss  | 8:assets/enemies/boss.png:120x120   | default
clone_elite1 | Элита-страж   | 👑 | E | 400  | 50  | 24 | chase  | 30 | 0  | elite | 6:assets/enemies/elite1.png:64x64 | none
clone_elite2 | Элита-кристалл| 💎 | X | 900  | 55  | 26 | chase  | 45 | 8  | elite | 6:assets/enemies/elite2.png:72x72 | none
clone_boss   | Босс-дракон   | 🐉 | B | 5000 | 40  | 40 | chase  | 60 | 0  | boss  | 8:assets/enemies/boss.png:120x120 | none
`;
var ENEMY_MODS_XML = `
# id            | name           | hpMul  | dmgMul | spdMul | sizeMul | flags           | extra      | pool
zone            | Зонник         | 1.2    | 0.8    | 0.8    | 1.0     | zone            | SLW30      | zombie
ranged          | Дальник        | 0.6    | 1.5    | 0.0    | 1.0     | ranged          | projectile | bat+demon
healer          | Лекарь         | 0.8    | 0.0    | 0.8    | 1.0     | healer          |            | ghost
explosive       | Взрывник       | 0.7    | 1.0    | 1.2    | 1.0     | explosive       | explode    | slime
armored         | Броненосец     | 1.5    | 1.0    | 0.7    | 1.0     | armored         | 0.7        | zombie
fast            | Быстрый        | 0.7    | 1.0    | 1.5    | 1.0     | fast            |            | bat
spor            | Спорник        | 0.5    | 0.5    | 0.8    | 1.0     | spor            |            | zombie
flee            | Дезертир       | 1.0    | 0.5    | 1.2    | 1.0     | flee            |            | demon
idle            | Плакальщица    | 1.0    | 0.0    | 0.0    | 1.0     | idle            | wave       | elite2
summoner        | Призыватель    | 1.3    | 0.5    | 0.6    | 1.0     | summoner        | slime      | elite1
marker          | Меченый        | 0.6    | 0.5    | 1.4    | 1.0     | marker          | VUL20      | bat
carousel_leader | Вожак карусели | 2.0    | 1.0    | 1.0    | 1.0     | carousel_leader |            | elite1
`;