package com.mafiaroyal.app.game

import kotlin.random.Random

data class GameSetup(
    val playerNames: List<String>,
    val mafiaCount: Int,
    val includeDoctor: Boolean = true,
    val includeDetective: Boolean = true,
    val includeSniper: Boolean = true,
    val includeGodfather: Boolean = true,
    val dayTimerMinutes: Int = 5
)

enum class Phase { NIGHT, DAY, VOTING, REVEAL, GAME_OVER }
enum class NightStep {
    MAFIA_WAKE, MAFIA_SHOW_TEAM, MAFIA_TARGET,
    GODFATHER_EXTRA,
    DOCTOR_WAKE, DOCTOR_SAVE,
    DETECTIVE_WAKE, DETECTIVE_ASK, DETECTIVE_RESULT,
    SNIPER_WAKE, SNIPER_SHOOT,
    NIGHT_SUMMARY
}

data class GameState(
    val setup: GameSetup,
    val players: List<Player> = emptyList(),
    val day: Int = 1,
    val phase: Phase = Phase.NIGHT,
    val nightStep: NightStep = NightStep.MAFIA_WAKE,
    val mafiaTargetId: Int? = null,
    val doctorSaveId: Int? = null,
    val detectiveAskId: Int? = null,
    val sniperTargetId: Int? = null,
    val lastNightKills: List<Int> = emptyList(),
    val winner: Team? = null,
    val messageLog: List<String> = emptyList(),
    val nomination: Player? = null,
    val voteTally: Map<Int, Int> = emptyMap()
) {
    val alivePlayers get() = players.filter { it.alive }
    val aliveMafia get() = alivePlayers.filter { it.role.team == Team.MAFIA }
    val aliveCitizens get() = alivePlayers.filter { it.role.team == Team.CITIZEN }
}

class GameEngine {

    fun newGame(setup: GameSetup): GameState {
        require(setup.playerNames.size >= 4) { "حداقل ۴ بازیکن لازم است." }
        require(setup.mafiaCount >= 1) { "حداقل یک مافیا لازم است." }
        require(setup.mafiaCount < setup.playerNames.size / 2 + 1) { "تعداد مافیا زیاد است." }

        // Build the deck of roles
        val roles = mutableListOf<Role>()
        if (setup.includeGodfather && setup.mafiaCount >= 2) roles += Role.GODFATHER
        while (roles.count { it.team == Team.MAFIA } < setup.mafiaCount) roles += Role.MAFIA
        if (setup.includeDoctor) roles += Role.DOCTOR
        if (setup.includeDetective) roles += Role.DETECTIVE
        if (setup.includeSniper) roles += Role.SNIPER
        while (roles.size < setup.playerNames.size) roles += Role.CITIZEN
        roles.shuffle(Random)

        val players = setup.playerNames.mapIndexed { i, name ->
            Player(id = i, name = name.trim(), role = roles[i])
        }

        return GameState(setup = setup, players = players)
    }

    fun performNightAction(state: GameState, targetId: Int?): GameState {
        return when (state.nightStep) {
            NightStep.MAFIA_TARGET -> state.copy(mafiaTargetId = targetId).advanceNightStep()
            NightStep.DOCTOR_SAVE -> state.copy(doctorSaveId = targetId).advanceNightStep()
            NightStep.DETECTIVE_ASK -> state.copy(detectiveAskId = targetId).advanceNightStep()
            NightStep.SNIPER_SHOOT -> resolveSniper(state, targetId)
            else -> state.advanceNightStep()
        }
    }

    fun skipSniper(state: GameState): GameState {
        // Sniper chooses not to shoot tonight
        return state.copy(sniperTargetId = null).advanceNightStep()
    }

    fun revealRoleOf(state: GameState, playerId: Int): Role? =
        state.players.firstOrNull { it.id == playerId }?.role

    fun resolveNight(state: GameState): GameState {
        // Kill rules: sniper shot always kills (unless saved), mafia kill kills unless saved.
        val mafiaTarget = state.mafiaTargetId
        val saved = state.doctorSaveId
        val shot = state.sniperTargetId

        val killed = mutableListOf<Int>()
        val players = state.players.map { p ->
            var killMark = false
            if (mafiaTarget == p.id && saved != p.id) killMark = true
            if (shot == p.id && saved != p.id) killMark = true
            // Sniper can shoot mafia too
            if (killMark) killed += p.id
            p.copy(alive = !killMark, isKilledThisNight = killMark, savedByDoctor = saved == p.id)
        }

        val log = state.messageLog.toMutableList()
        log += "🌙 شب ${state.day} تمام شد."
        if (killed.isEmpty()) {
            log += "☀️ صبح شد! دیشب کسی کشته نشد."
        } else {
            val names = killed.mapNotNull { id -> players.firstOrNull { it.id == id }?.name }
            val roles = killed.mapNotNull { id -> players.firstOrNull { it.id == id }?.role?.titleFa }
            log += "☠️ کشته‌های شب: " + names.zip(roles).joinToString("، ") { "${it.first} (${it.second})" }
        }

        var newState = state.copy(
            players = players.map { it.copy(isKilledThisNight = false, savedByDoctor = false, snipeTargetId = null) },
            lastNightKills = killed,
            messageLog = log,
            mafiaTargetId = null,
            doctorSaveId = null,
            detectiveAskId = null,
            sniperTargetId = null
        )
        newState = newState.copy(phase = Phase.DAY).checkWin()
        return newState
    }

    fun finishDayToVoting(state: GameState): GameState =
        state.copy(phase = Phase.VOTING, voteTally = emptyMap())

    fun nominate(state: GameState, playerId: Int): GameState {
        val target = state.players.firstOrNull { it.id == playerId && it.alive } ?: return state
        return state.copy(nomination = target)
    }

    fun castVotes(state: GameState, votes: Map<Int, Int>): GameState {
        // votes: voterId -> targetId
        val tally = mutableMapOf<Int, Int>()
        votes.values.forEach { tid -> tally[tid] = (tally[tid] ?: 0) + 1 }

        // Determine player with most votes. Ties => no lynch.
        var maxVotes = -1
        var topId: Int? = null
        var tie = false
        tally.forEach { (id, count) ->
            if (count > maxVotes) { maxVotes = count; topId = id; tie = false }
            else if (count == maxVotes) { tie = true }
        }

        val log = state.messageLog.toMutableList()
        val players = if (!tie && topId != null) {
            val lynched = state.players.firstOrNull { it.id == topId }
            if (lynched != null) {
                log += "🗳️ ${lynched.name} (${lynched.role.titleFa}) با $maxVotes رأی اعدام شد."
            }
            state.players.map { if (it.id == topId) it.copy(alive = false) else it }
        } else {
            log += "🗳️ رأی‌ها مساوی شد؛ کسی اخراج نشد."
            state.players
        }

        var newState = state.copy(
            players = players,
            voteTally = tally,
            nomination = null,
            messageLog = log,
            day = state.day + 1,
            phase = Phase.NIGHT,
            nightStep = NightStep.MAFIA_WAKE
        )
        newState = newState.checkWin()
        return newState
    }

    fun endGameMafia(state: GameState): GameState =
        state.copy(phase = Phase.GAME_OVER, winner = Team.MAFIA)

    fun endGameCitizens(state: GameState): GameState =
        state.copy(phase = Phase.GAME_OVER, winner = Team.CITIZEN)

    // ---- internals ----

    private fun resolveSniper(state: GameState, targetId: Int?): GameState {
        if (targetId == null) return state.advanceNightStep()
        // Sniper uses their bullet
        val players = state.players.map { p ->
            if (p.role == Role.SNIPER) p.copy(hasFiredSniper = true, snipeTargetId = targetId) else p
        }
        return state.copy(players = players, sniperTargetId = targetId).advanceNightStep()
    }

    private fun GameState.advanceNightStep(): GameState {
        var step = this.nightStep
        while (true) {
            val next = nextNightStep(step) ?: return resolveNight(this)
            // Skip steps for roles not present or sniper who already fired
            val relevantPlayer = when (next) {
                NightStep.MAFIA_WAKE, NightStep.MAFIA_SHOW_TEAM, NightStep.MAFIA_TARGET, NightStep.GODFATHER_EXTRA ->
                    this.players.firstOrNull { it.alive && it.role == Role.MAFIA }
                        ?: this.players.firstOrNull { it.alive && it.role == Role.GODFATHER }
                NightStep.DOCTOR_WAKE, NightStep.DOCTOR_SAVE ->
                    this.players.firstOrNull { it.alive && it.role == Role.DOCTOR }
                NightStep.DETECTIVE_WAKE, NightStep.DETECTIVE_ASK, NightStep.DETECTIVE_RESULT ->
                    this.players.firstOrNull { it.alive && it.role == Role.DETECTIVE }
                NightStep.SNIPER_WAKE, NightStep.SNIPER_SHOOT ->
                    this.players.firstOrNull { it.alive && it.role == Role.SNIPER && !it.hasFiredSniper }
                NightStep.NIGHT_SUMMARY -> return this.copy(nightStep = next)
            }
            if (relevantPlayer != null) return this.copy(nightStep = next)
            step = next
        }
    }

    private fun nextNightStep(step: NightStep): NightStep? = when (step) {
        NightStep.MAFIA_WAKE -> NightStep.MAFIA_SHOW_TEAM
        NightStep.MAFIA_SHOW_TEAM -> NightStep.MAFIA_TARGET
        NightStep.MAFIA_TARGET -> NightStep.GODFATHER_EXTRA
        NightStep.GODFATHER_EXTRA -> NightStep.DOCTOR_WAKE
        NightStep.DOCTOR_WAKE -> NightStep.DOCTOR_SAVE
        NightStep.DOCTOR_SAVE -> NightStep.DETECTIVE_WAKE
        NightStep.DETECTIVE_WAKE -> NightStep.DETECTIVE_ASK
        NightStep.DETECTIVE_ASK -> NightStep.DETECTIVE_RESULT
        NightStep.DETECTIVE_RESULT -> NightStep.SNIPER_WAKE
        NightStep.SNIPER_WAKE -> NightStep.SNIPER_SHOOT
        NightStep.SNIPER_SHOOT -> NightStep.NIGHT_SUMMARY
        NightStep.NIGHT_SUMMARY -> null
    }

    private fun GameState.checkWin(): GameState {
        val mafia = aliveMafia.size
        val citizens = aliveCitizens.size
        return if (mafia == 0) {
            val log = messageLog + "🎉 شهروندان برنده شدند!"
            copy(phase = Phase.GAME_OVER, winner = Team.CITIZEN, messageLog = log)
        } else if (mafia >= citizens) {
            val log = messageLog + "💀 مافیا برنده شد!"
            copy(phase = Phase.GAME_OVER, winner = Team.MAFIA, messageLog = log)
        } else this
    }
}
