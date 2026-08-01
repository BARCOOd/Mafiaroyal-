package com.mafiaroyal.app.ui.screens

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavController
import com.mafiaroyal.app.game.Team
import com.mafiaroyal.app.ui.GameHolder
import com.mafiaroyal.app.ui.Routes
import com.mafiaroyal.app.ui.theme.*

@Composable
fun ResultScreen(nav: NavController, holder: GameHolder) {
    val state = holder.state
    val winner = state.winner
    val winText = if (winner == Team.MAFIA) "💀 مافیا برنده شد!" else "🎉 شهروندان برنده شدند!"
    val winColor = if (winner == Team.MAFIA) MafiaRed else CitizenGreen

    Column(
        Modifier.fillMaxSize().background(NightBlue).padding(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Spacer(Modifier.height(32.dp))
        Text("پایان بازی", color = RoyalGold, style = MaterialTheme.typography.headlineLarge)
        Spacer(Modifier.height(12.dp))
        Text(winText, color = winColor, style = MaterialTheme.typography.displayLarge, textAlign = TextAlign.Center)
        Spacer(Modifier.height(24.dp))
        Text("نقش‌های واقعی", color = RoyalGold, fontWeight = FontWeight.Bold, fontSize = 18.sp)
        Spacer(Modifier.height(8.dp))
        LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.weight(1f)) {
            items(state.players) { p ->
                Card(
                    colors = CardDefaults.cardColors(containerColor = CardDark),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(Modifier.padding(12.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(p.name, color = TextWhite, style = MaterialTheme.typography.bodyLarge)
                        Text(
                            "${p.role.icon} ${p.role.titleFa}",
                            color = if (p.role.isMafia) MafiaRed else CitizenGreen,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }
        }
        Spacer(Modifier.height(16.dp))
        Button(
            onClick = {
                nav.navigate(Routes.HOME) { popUpTo(0) }
            },
            colors = ButtonDefaults.buttonColors(containerColor = RoyalGold, contentColor = NightBlue),
            modifier = Modifier.fillMaxWidth().height(54.dp),
            shape = RoundedCornerShape(14.dp)
        ) {
            Text("بازی جدید", style = MaterialTheme.typography.titleMedium)
        }
    }
}
