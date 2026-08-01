package com.mafiaroyal.app.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.navigation.NavController
import com.mafiaroyal.app.game.GameSetup
import com.mafiaroyal.app.ui.GameHolder
import com.mafiaroyal.app.ui.Routes
import com.mafiaroyal.app.ui.theme.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PlayerNamesScreen(nav: NavController, holder: GameHolder, count: Int) {
    val defaultNames = listOf(
        "علی", "رضا", "مریم", "زهرا", "حسین", "فاطمه", "محمد", "سارا",
        "امیر", "نگار", "بهنام", "نرگس", "مهدی", "پریسا", "پیمان",
        "الناز", "کاوه", "رویا", "آرش", "شیوا"
    )
    var names by remember {
        mutableStateOf(List(count) { defaultNames.getOrElse(it) { "بازیکن ${it + 1}" } }.toMutableList())
    }

    Scaffold(containerColor = NightBlue, topBar = {
        TopAppBar(
            title = { Text("اسامی بازیکنان", color = RoyalGold) },
            colors = TopAppBarDefaults.topAppBarColors(containerColor = NightBlue)
        )
    }) { pad ->
        Column(Modifier.fillMaxSize().padding(pad).padding(16.dp)) {
            Text(
                "لطفاً اسامی $count بازیکن را وارد کنید.",
                color = GreySoft,
                style = MaterialTheme.typography.bodyMedium
            )
            Spacer(Modifier.height(12.dp))
            LazyColumn(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                itemsIndexed(names) { i, n ->
                    OutlinedTextField(
                        value = n,
                        onValueChange = { names = names.toMutableList().apply { this[i] = it } },
                        label = { Text("بازیکن ${i + 1}") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(12.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = RoyalGold,
                            focusedLabelColor = RoyalGold,
                            cursorColor = RoyalGold,
                            unfocusedBorderColor = GreySoft,
                            focusedTextColor = TextWhite,
                            unfocusedTextColor = TextWhite
                        )
                    )
                }
            }
            Spacer(Modifier.height(12.dp))
            Button(
                onClick = {
                    val finalNames = names.map { it.ifBlank { "بازیکن" } }
                    val old = holder.state.setup
                    holder.state = holder.engine.newGame(
                        GameSetup(
                            playerNames = finalNames,
                            mafiaCount = old.mafiaCount,
                            includeDoctor = old.includeDoctor,
                            includeDetective = old.includeDetective,
                            includeSniper = old.includeSniper,
                            includeGodfather = old.includeGodfather,
                            dayTimerMinutes = old.dayTimerMinutes
                        )
                    )
                    nav.navigate(Routes.reveal(0))
                },
                modifier = Modifier.fillMaxWidth().height(54.dp),
                colors = ButtonDefaults.buttonColors(containerColor = RoyalGold, contentColor = NightBlue),
                shape = RoundedCornerShape(14.dp)
            ) {
                Text("توزیع نقش‌ها", style = MaterialTheme.typography.titleMedium)
            }
        }
    }
}
