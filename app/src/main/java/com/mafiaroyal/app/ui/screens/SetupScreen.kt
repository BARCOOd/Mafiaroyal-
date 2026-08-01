package com.mafiaroyal.app.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavController
import com.mafiaroyal.app.ui.GameHolder
import com.mafiaroyal.app.ui.Routes
import com.mafiaroyal.app.ui.theme.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SetupScreen(nav: NavController, holder: GameHolder) {
    var playerCount by remember { mutableIntStateOf(8) }
    var mafiaCount by remember { mutableIntStateOf(2) }
    var godfather by remember { mutableStateOf(true) }
    var doctor by remember { mutableStateOf(true) }
    var detective by remember { mutableStateOf(true) }
    var sniper by remember { mutableStateOf(false) }
    var dayMin by remember { mutableIntStateOf(5) }

    val maxMafia = maxOf(1, (playerCount - 1) / 2)
    if (mafiaCount > maxMafia) mafiaCount = maxMafia
    if (mafiaCount < 1) mafiaCount = 1

    Scaffold(containerColor = NightBlue, topBar = {
        TopAppBar(
            title = { Text("تنظیمات بازی", color = RoyalGold) },
            colors = TopAppBarDefaults.topAppBarColors(containerColor = NightBlue)
        )
    }) { pad ->
        Column(
            Modifier
                .fillMaxSize()
                .padding(pad)
                .padding(horizontal = 20.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text("تعداد بازیکنان: $playerCount", color = TextWhite, fontWeight = FontWeight.Bold)
            Slider(
                value = playerCount.toFloat(),
                onValueChange = { playerCount = it.toInt() },
                valueRange = 4f..20f,
                steps = 15,
                colors = SliderDefaults.colors(thumbColor = RoyalGold, activeTrackColor = RoyalGold)
            )

            Text("تعداد مافیا: $mafiaCount", color = TextWhite, fontWeight = FontWeight.Bold)
            Slider(
                value = mafiaCount.toFloat(),
                onValueChange = { mafiaCount = it.toInt() },
                valueRange = 1f..maxMafia.toFloat(),
                steps = (maxMafia - 2).coerceAtLeast(0),
                colors = SliderDefaults.colors(thumbColor = MafiaRed, activeTrackColor = MafiaRed)
            )

            Text("زمان بحث روز (دقیقه): $dayMin", color = TextWhite, fontWeight = FontWeight.Bold)
            Slider(
                value = dayMin.toFloat(),
                onValueChange = { dayMin = it.toInt() },
                valueRange = 1f..10f,
                steps = 8,
                colors = SliderDefaults.colors(thumbColor = CitizenGreen, activeTrackColor = CitizenGreen)
            )

            Text("🎭 نقش‌های ویژه", color = RoyalGold, fontWeight = FontWeight.Bold, fontSize = 18.sp)
            RoleToggle("👑 گادفادر", godfather) { godfather = it }
            RoleToggle("💊 دکتر", doctor) { doctor = it }
            RoleToggle("🔍 کارآگاه", detective) { detective = it }
            RoleToggle("🎯 تک‌تیرانداز", sniper) { sniper = it }

            Spacer(Modifier.height(8.dp))

            Button(
                onClick = {
                    // Save setup defaults; names will be entered next
                    holder.state = holder.engine.newGame(
                        com.mafiaroyal.app.game.GameSetup(
                            playerNames = List(playerCount) { "بازیکن ${it + 1}" },
                            mafiaCount = mafiaCount,
                            includeGodfather = godfather,
                            includeDoctor = doctor,
                            includeDetective = detective,
                            includeSniper = sniper,
                            dayTimerMinutes = dayMin
                        )
                    )
                    nav.navigate(Routes.players(playerCount))
                },
                modifier = Modifier.fillMaxWidth().height(54.dp),
                colors = ButtonDefaults.buttonColors(containerColor = RoyalGold, contentColor = NightBlue),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text("بعد: وارد کردن اسامی", style = MaterialTheme.typography.titleMedium)
            }
            Spacer(Modifier.height(20.dp))
        }
    }
}

@Composable
private fun RoleToggle(label: String, checked: Boolean, onChecked: (Boolean) -> Unit) {
    Card(
        colors = CardDefaults.cardColors(containerColor = CardDark),
        shape = RoundedCornerShape(12.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(label, color = TextWhite, style = MaterialTheme.typography.bodyLarge)
            Switch(checked = checked, onCheckedChange = onChecked, colors = SwitchDefaults.colors(
                checkedThumbColor = RoyalGold, checkedTrackColor = RoyalGoldDark
            ))
        }
    }
}
