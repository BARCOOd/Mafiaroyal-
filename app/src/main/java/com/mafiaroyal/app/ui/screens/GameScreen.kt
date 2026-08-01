package com.mafiaroyal.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavController
import com.mafiaroyal.app.game.*
import com.mafiaroyal.app.ui.GameHolder
import com.mafiaroyal.app.ui.Routes
import com.mafiaroyal.app.ui.theme.*
import kotlinx.coroutines.delay

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GameScreen(nav: NavController, holder: GameHolder) {
    var state by remember { mutableStateOf(holder.state) }
    val engine = holder.engine

    // Auto-navigate to result if game over
    LaunchedEffect(state.phase) {
        if (state.phase == Phase.GAME_OVER) {
            nav.navigate(Routes.RESULT)
        }
    }

    Scaffold(containerColor = NightBlue, topBar = {
        TopAppBar(
            title = {
                Text("روز ${state.day} • ${
                    when (state.phase) {
                        Phase.NIGHT -> "🌙 شب"
                        Phase.DAY -> "☀️ روز"
                        Phase.VOTING -> "🗳️ رأی‌گیری"
                        Phase.REVEAL -> "📢 اعلام"
                        Phase.GAME_OVER -> "پایان"
                    }
                }", color = RoyalGold)
            },
            colors = TopAppBarDefaults.topAppBarColors(containerColor = NightBlue)
        )
    }) { pad ->
        Column(
            Modifier
                .fillMaxSize()
                .padding(pad)
                .padding(16.dp)
        ) {
            // Alive players status bar
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                BadgeBox("🗡️ مافیا", "${state.aliveMafia.size}", MafiaRed)
                BadgeBox("🛡️ شهروند", "${state.aliveCitizens.size}", CitizenGreen)
                BadgeBox("👥 زنده", "${state.alivePlayers.size}", RoyalGold)
            }

            Spacer(Modifier.height(12.dp))

            when (state.phase) {
                Phase.NIGHT -> NightPanel(state) { action, target ->
                    state = when (action) {
                        NightAction.ADVANCE -> engine.performNightAction(state, null)
                        NightAction.TARGET -> engine.performNightAction(state, target)
                        NightAction.SKIP_SNIPER -> engine.skipSniper(state)
                        NightAction.RESOLVE -> engine.resolveNight(state)
                    }
                    holder.state = state
                }
                Phase.DAY -> DayPanel(state) {
                    state = engine.finishDayToVoting(state)
                    holder.state = state
                }
                Phase.VOTING -> VotingPanel(state) { votes ->
                    state = engine.castVotes(state, votes)
                    holder.state = state
                }
                else -> {}
            }

            Spacer(Modifier.height(12.dp))
            Text("📜 وقایع", color = RoyalGold, fontWeight = FontWeight.Bold)
            LazyColumn(Modifier.weight(1f)) {
                items(state.messageLog.takeLast(20).reversed()) { line ->
                    Card(
                        colors = CardDefaults.cardColors(containerColor = CardDark),
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp)
                    ) {
                        Text(
                            line,
                            Modifier.padding(10.dp),
                            color = TextWhite,
                            style = MaterialTheme.typography.bodyMedium
                        )
                    }
                }
            }
        }
    }
}

enum class NightAction { ADVANCE, TARGET, SKIP_SNIPER, RESOLVE }

@Composable
private fun NightPanel(state: GameState, onAction: (NightAction, Int?) -> Unit) {
    val instruction = when (state.nightStep) {
        NightStep.MAFIA_WAKE -> "🌙 همه بخوابند. مافیاها بیدار شوند..."
        NightStep.MAFIA_SHOW_TEAM -> "👁️ مافیاها همدیگر را ببینند و بشناسند."
        NightStep.MAFIA_TARGET -> "🗡️ مافیا، هدف امشب را انتخاب کن."
        NightStep.GODFATHER_EXTRA -> if (state.players.any { it.alive && it.role == Role.GODFATHER })
            "👑 گادفادر نظر نهایی را اعلام می‌کند." else "مرحله بعد..."
        NightStep.DOCTOR_WAKE -> "💊 مافیا بخوابد. دکتر بیدار شود."
        NightStep.DOCTOR_SAVE -> "💊 دکتر، یک نفر را برای نجات انتخاب کن."
        NightStep.DETECTIVE_WAKE -> "🔍 دکتر بخوابد. کارآگاه بیدار شود."
        NightStep.DETECTIVE_ASK -> "🔍 کارآگاه، یک نفر را استعلام کن."
        NightStep.DETECTIVE_RESULT -> "🔎 نتیجه استعلام به کارآگاه اعلام می‌شود."
        NightStep.SNIPER_WAKE -> "🎯 کارآگاه بخوابد. تک‌تیرانداز بیدار شود."
        NightStep.SNIPER_SHOOT -> "🎯 تک‌تیرانداز: آیا می‌خواهی شلیک کنی؟"
        NightStep.NIGHT_SUMMARY -> "📢 شب تمام شد. اعلام کشته‌های شب..."
    }

    Card(
        colors = CardDefaults.cardColors(containerColor = SurfaceDark),
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(Modifier.padding(16.dp)) {
            Text(instruction, color = TextWhite, style = MaterialTheme.typography.titleMedium)
            Spacer(Modifier.height(12.dp))

            when (state.nightStep) {
                NightStep.MAFIA_TARGET -> TargetPicker(
                    state = state,
                    prompt = "انتخاب هدف مافیا",
                    filterMafia = true,
                    onPick = { onAction(NightAction.TARGET, it) }
                )
                NightStep.DOCTOR_SAVE -> TargetPicker(
                    state = state,
                    prompt = "دکتر چه کسی را نجات می‌دهد؟",
                    filterMafia = false,
                    onPick = { onAction(NightAction.TARGET, it) }
                )
                NightStep.DETECTIVE_ASK -> {
                    TargetPicker(state = state, prompt = "استعلام چه کسی؟", filterMafia = false, onPick = { id ->
                        onAction(NightAction.TARGET, id)
                    })
                }
                NightStep.DETECTIVE_RESULT -> {
                    val target = state.detectiveAskId?.let { id -> state.players.first { it.id == id } }
                    if (target != null) {
                        val shownRole = if (target.role == Role.GODFATHER) Role.CITIZEN.titleFa else target.role.titleFa
                        Text("🔎 ${target.name}: $shownRole", color = RoyalGold, style = MaterialTheme.typography.headlineSmall)
                        Spacer(Modifier.height(10.dp))
                    }
                    Button(
                        onClick = { onAction(NightAction.ADVANCE, null) },
                        colors = ButtonDefaults.buttonColors(containerColor = RoyalGold, contentColor = NightBlue),
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("ادامه", style = MaterialTheme.typography.titleMedium) }
                }
                NightStep.SNIPER_SHOOT -> {
                    Text("یک هدف انتخاب کن یا از شلیک صرف‌نظر کن:", color = GreySoft)
                    Spacer(Modifier.height(8.dp))
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.heightIn(max = 220.dp)) {
                        items(state.alivePlayers.filter { it.role != Role.SNIPER }) { p ->
                            PlayerButton(p, color = MafiaRed) { onAction(NightAction.TARGET, p.id) }
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                    OutlinedButton(onClick = { onAction(NightAction.SKIP_SNIPER, null) }) {
                        Text("عدم شلیک", color = TextWhite)
                    }
                }
                NightStep.NIGHT_SUMMARY -> {
                    Button(
                        onClick = { onAction(NightAction.RESOLVE, null) },
                        colors = ButtonDefaults.buttonColors(containerColor = RoyalGold, contentColor = NightBlue),
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("اعلام صبح", style = MaterialTheme.typography.titleMedium) }
                }
                else -> {
                    Button(
                        onClick = { onAction(NightAction.ADVANCE, null) },
                        colors = ButtonDefaults.buttonColors(containerColor = RoyalGold, contentColor = NightBlue),
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("مرحله بعد", style = MaterialTheme.typography.titleMedium) }
                }
            }
        }
    }
}

@Composable
private fun TargetPicker(state: GameState, prompt: String, filterMafia: Boolean, onPick: (Int) -> Unit) {
    Text(prompt, color = GreySoft)
    Spacer(Modifier.height(6.dp))
    val list = if (filterMafia) state.alivePlayers.filter { !it.role.isMafia } else state.alivePlayers
    LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.heightIn(max = 220.dp)) {
        items(list) { p ->
            PlayerButton(p, color = RoyalGold) { onPick(p.id) }
        }
    }
}

@Composable
private fun PlayerButton(p: Player, color: Color, onClick: () -> Unit) {
    Button(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth().height(48.dp),
        colors = ButtonDefaults.buttonColors(containerColor = CardDark, contentColor = color),
        shape = RoundedCornerShape(10.dp)
    ) {
        Text(p.name, style = MaterialTheme.typography.bodyLarge)
    }
}

@Composable
private fun DayPanel(state: GameState, onEnd: () -> Unit) {
    var remaining by remember { mutableIntStateOf(state.setup.dayTimerMinutes * 60) }
    LaunchedEffect(state.day) {
        remaining = state.setup.dayTimerMinutes * 60
        while (remaining > 0) {
            delay(1000); remaining -= 1
        }
    }
    val mm = remaining / 60; val ss = remaining % 60
    Card(colors = CardDefaults.cardColors(containerColor = SurfaceDark), shape = RoundedCornerShape(16.dp)) {
        Column(Modifier.padding(16.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text("☀️ نوبت بحث و دفاع", color = RoyalGold, style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.height(8.dp))
            Text(
                if (state.lastNightKills.isEmpty())
                    "دیشب کسی کشته نشد. در مورد مظنونین بحث کنید."
                else "به یاد کشته‌های شب احترام بگذارید و مافیا را پیدا کنید.",
                color = TextWhite,
                style = MaterialTheme.typography.bodyMedium,
                textAlign = TextAlign.Center
            )
            Spacer(Modifier.height(16.dp))
            Text(
                "%02d:%02d".format(mm, ss),
                color = if (remaining < 30) MafiaRed else RoyalGold,
                style = MaterialTheme.typography.displayLarge,
                fontWeight = FontWeight.Bold
            )
            Spacer(Modifier.height(12.dp))
            Button(
                onClick = onEnd,
                colors = ButtonDefaults.buttonColors(containerColor = RoyalGold, contentColor = NightBlue),
                modifier = Modifier.fillMaxWidth().height(52.dp)
            ) { Text("شروع رأی‌گیری", style = MaterialTheme.typography.titleMedium) }
        }
    }
}

@Composable
private fun VotingPanel(state: GameState, onCast: (Map<Int, Int>) -> Unit) {
    val alive = state.alivePlayers
    // Majority: plurality vote among alive voters
    var pickFor by remember { mutableIntStateOf(0) }
    var votes by remember { mutableStateOf(mutableMapOf<Int, Int>()) }
    val currentVoter = alive.getOrNull(pickFor)

    Card(colors = CardDefaults.cardColors(containerColor = SurfaceDark), shape = RoundedCornerShape(16.dp)) {
        Column(Modifier.padding(16.dp)) {
            Text("🗳️ رأی‌گیری", color = RoyalGold, style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.height(8.dp))
            if (currentVoter != null) {
                Text("نوبت: ${currentVoter.name}", color = TextWhite, style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(8.dp))
                LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.heightIn(max = 260.dp)) {
                    items(alive.filter { it.id != currentVoter.id }) { p ->
                        PlayerButton(p, color = RoyalGold) {
                            votes = votes.toMutableMap().apply { put(currentVoter.id, p.id) }
                            pickFor += 1
                        }
                    }
                }
            } else {
                Text("همه رأی دادند.", color = GreySoft)
                Spacer(Modifier.height(12.dp))
                Button(
                    onClick = { onCast(votes) },
                    colors = ButtonDefaults.buttonColors(containerColor = RoyalGold, contentColor = NightBlue),
                    modifier = Modifier.fillMaxWidth()
                ) { Text("شمارش آرا", style = MaterialTheme.typography.titleMedium) }
            }
            Spacer(Modifier.height(8.dp))
            LinearProgressIndicator(
                progress = { pickFor.toFloat() / alive.size.coerceAtLeast(1) },
                modifier = Modifier.fillMaxWidth().height(8.dp),
                color = RoyalGold,
                trackColor = CardDark
            )
        }
    }
}

@Composable
private fun BadgeBox(title: String, value: String, color: Color) {
    Card(colors = CardDefaults.cardColors(containerColor = CardDark), shape = RoundedCornerShape(12.dp)) {
        Column(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(title, color = GreySoft, style = MaterialTheme.typography.bodySmall)
            Text(value, color = color, fontWeight = FontWeight.Bold, fontSize = 18.sp)
        }
    }
}
