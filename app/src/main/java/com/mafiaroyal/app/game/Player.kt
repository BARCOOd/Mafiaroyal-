package com.mafiaroyal.app.game

data class Player(
    val id: Int,
    val name: String,
    val role: Role = Role.CITIZEN,
    val alive: Boolean = true,
    val markedForLynch: Boolean = false,
    val votesAgainst: Int = 0,
    val isKilledThisNight: Boolean = false,
    val savedByDoctor: Boolean = false,
    val snipeTargetId: Int? = null,
    val hasFiredSniper: Boolean = false
)
