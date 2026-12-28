/* ============================================================
   DATA/BUTTONS.JS — все кнопки с иконками.
   Формат: id | text | icon | sound | desc | 
   icon: путь к SVG (пустой = emoji)
   ============================================================ */
var BUTTONS_XML = `
# id | text | icon | sound | desc

# ============================================================
# ГЛАВНОЕ МЕНЮ
# ============================================================
btn_new_game | Новая игра | assets/icons/btn_new_game.svg | assets/sound/ui_click.ogg | Начать новый забег | 
btn_shop | Магазин | assets/icons/btn_shop.svg | assets/sound/ui_click.ogg | Магазин улучшений | 
btn_wiki | Вики | assets/icons/btn_wiki.svg | assets/sound/ui_click.ogg | Справка | 
btn_rating | Рейтинг | assets/icons/btn_rating.svg | assets/sound/ui_click.ogg | Лучшие результаты | 
btn_settings | Настройки | assets/icons/btn_settings.svg | assets/sound/ui_click.ogg | Настройки | 

# ============================================================
# ИГРА
# ============================================================
btn_pause | ⏸ | assets/icons/btn_pause.svg | assets/sound/ui_pause.ogg | Пауза (пробел) | 
btn_resume | ▶ | assets/icons/btn_resume.svg | assets/sound/ui_resume.ogg | Продолжить | 
btn_close | ✕ | assets/icons/btn_close.svg | assets/sound/ui_close.ogg | Закрыть | 
btn_continue | Продолжить | assets/icons/btn_continue.svg | assets/sound/ui_click.ogg | Продолжить игру | 

# ============================================================
# ДЕБАГ (без иконок — только текст)
# ============================================================
dbg_boss | 🐉 Босс |  |  | Вызвать босса | 
dbg_skip_boss | ⏩ До босса −5с |  |  | Промотать время | 
dbg_collect | 🧲 Собрать всё |  |  | Собрать все орбы | 
dbg_artifact | 🎁 Артефакт |  |  | Выдать артефакт | 
dbg_levelup | ⭐ +Уровень |  |  | Дать уровень | 
dbg_panel | 📊 Панель |  |  | Открыть дебаг-панель | 
dbg_collisions | 🚀 Коллизии |  |  | Вкл/выкл коллизии | 
dbg_save | 💾 Сохранить |  |  | Сохранить сейв | 
dbg_reset | 🗑 Сброс сейва |  |  | Удалить сейв | 

# ============================================================
# СООБЩЕНИЯ (toast)
# ============================================================
msg_elite | 👑 Элита! |  | assets/sound/ui_elite.ogg | Появилась элита | 
msg_boss | 🐉 БОСС! |  | assets/sound/ui_boss.ogg | Появился босс | 
msg_levelup | ⭐ Уровень! |  | assets/sound/ui_levelup.ogg | Новый уровень | 
msg_fusion | 🔥 ФЬЮЖН! |  | assets/sound/ui_fusion.ogg | Открыт фьюжн | 
msg_shop | 🛒 Магазин |  | assets/sound/ui_shop.ogg | Магазин открыт | 
`;