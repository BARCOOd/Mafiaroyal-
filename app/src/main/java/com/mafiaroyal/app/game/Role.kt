package com.mafiaroyal.app.game

enum class Team { MAFIA, CITIZEN }

enum class Role(
    val team: Team,
    val isNightRole: Boolean,
    val titleFa: String,
    val descriptionFa: String,
    val icon: String // emoji
) {
    GODFATHER(Team.MAFIA, isNightRole = true, titleFa = "گادفادر", icon = "👑",
        descriptionFa = "رئیس مافیا. کارآگاه او را به‌عنوان شهروند می‌بیند."),
    MAFIA(Team.MAFIA, isNightRole = true, titleFa = "مافیا", icon = "🗡️",
        descriptionFa = "هر شب یک شهروند را ترور می‌کنید."),
    DOCTOR(Team.CITIZEN, isNightRole = true, titleFa = "دکتر", icon = "💊",
        descriptionFa = "هر شب جان یک نفر را نجات می‌دهی."),
    DETECTIVE(Team.CITIZEN, isNightRole = true, titleFa = "کارآگاه", icon = "🔍",
        descriptionFa = "هر شب از نریتور درباره هویت یک نفر استعلام می‌گیری."),
    SNIPER(Team.CITIZEN, isNightRole = true, titleFa = "تک‌تیرانداز", icon = "🎯",
        descriptionFa = "یک گلوله داری؛ یک‌بار در شب می‌توانی کسی را بزنی."),
    CITIZEN(Team.CITIZEN, isNightRole = false, titleFa = "شهروند", icon = "👤",
        descriptionFa = "با بحث و رأی‌گیری مافیا را پیدا کن.");

    val isMafia: Boolean get() = team == Team.MAFIA
}
