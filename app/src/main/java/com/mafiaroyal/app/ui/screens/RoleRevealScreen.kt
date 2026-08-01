package com.mafiaroyal.app.ui.screens

import androidx.compose.animation.*
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavController
import com.mafiaroyal.app.game.Role
import com.mafiaroyal.app.ui.GameHolder
import com.mafiaroyal.app.ui.Routes
import com.mafiaroyal.app.ui.theme.*

@Composable
fun RoleRevealScreen(nav: NavController, holder: GameHolder, playerId: Int) {
    val player = holder.state.players[playerId]
    var revealed by remember { mutableStateOf(false) }
    val nextId = playerId + 1
    val isLast = nextId >= holder.state.players.size

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(NightBlue)
            .padding(24.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                "موبایل را به ${player.name} بدهید",
                color = GreySoft,
                style = MaterialTheme.typography.titleMedium
            )
            Spacer(Modifier.height(24.dp))

            if (!revealed) {
                Card(
                    shape = RoundedCornerShape(24.dp),
                    colors = CardDefaults.cardColors(containerColor = CardDark),
                    modifier = Modifier.size(260.dp)
                ) {
                    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        Text("🃏", fontSize = 100.sp)
                    }
                }
                Spacer(Modifier.height(24.dp))
                Button(
                    onClick = { revealed = true },
                    colors = ButtonDefaults.buttonColors(containerColor = RoyalGold, contentColor = NightBlue),
                    modifier = Modifier.height(54.dp)
                ) {
                    Text("نمایش نقش", style = MaterialTheme.typography.titleMedium)
                }
            } else {
                AnimatedVisibility(
                    visible = revealed,
                    enter = fadeIn() + scaleIn()
                ) {
                    Card(
                        shape = RoundedCornerShape(24.dp),
                        colors = CardDefaults.cardColors(
                            containerColor = if (player.role.team == com.mafiaroyal.app.game.Team.MAFIA)
                                CardDark else CardDark
                        ),
                        modifier = Modifier.size(280.dp)
                    ) {
                        Column(
                            Modifier.fillMaxSize().padding(20.dp),
                            verticalArrangement = Arrangement.Center,
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(player.role.icon, fontSize = 72.sp)
                            Spacer(Modifier.height(12.dp))
                            Text(
                                player.role.titleFa,
                                style = MaterialTheme.typography.headlineLarge,
                                color = if (player.role.isMafia) MafiaRed else CitizenGreen
                            )
                            Spacer(Modifier.height(8.dp))
                            Text(
                                if (player.role.isMafia) "تیم: مافیا 🗡️" else "تیم: شهروند 🛡️",
                                color = TextWhite,
                                fontWeight = FontWeight.Bold
                            )
                            Spacer(Modifier.height(10.dp))
                            Text(
                                player.role.descriptionFa,
                                color = GreySoft,
                                style = MaterialTheme.typography.bodyMedium,
                                textAlign = TextAlign.Center
                            )
                        }
                    }
                }
                Spacer(Modifier.height(24.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    OutlinedButton(onClick = { revealed = false }) {
                        Text("مخفی کن", color = TextWhite)
                    }
                    Button(
                        onClick = {
                            if (isLast) nav.navigate(Routes.GAME) {
                                popUpTo(Routes.HOME) { inclusive = false }
                            } else nav.navigate(Routes.reveal(nextId))
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = RoyalGold, contentColor = NightBlue)
                    ) {
                        Text(if (isLast) "شروع بازی" else "نفر بعدی", style = MaterialTheme.typography.titleMedium)
                    }
                }
            }
        }
    }
}
