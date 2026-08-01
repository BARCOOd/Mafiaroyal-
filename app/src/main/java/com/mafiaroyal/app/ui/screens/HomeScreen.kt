package com.mafiaroyal.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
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
import com.mafiaroyal.app.ui.Routes
import com.mafiaroyal.app.ui.theme.*

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HomeScreen(nav: NavController) {
    Scaffold(containerColor = NightBlue) { pad ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(pad)
                .padding(24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text("👑", fontSize = 72.sp)
            Spacer(Modifier.height(8.dp))
            Text(
                "مافیا رویال",
                style = MaterialTheme.typography.displayLarge,
                color = RoyalGold
            )
            Spacer(Modifier.height(4.dp))
            Text(
                "بازی مافیای دورهمی با نریتور",
                style = MaterialTheme.typography.titleMedium,
                color = GreySoft
            )
            Spacer(Modifier.height(48.dp))

            Button(
                onClick = { nav.navigate(Routes.SETUP) },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(56.dp),
                colors = ButtonDefaults.buttonColors(containerColor = RoyalGold, contentColor = NightBlue),
                shape = RoundedCornerShape(16.dp)
            ) {
                Text("شروع بازی جدید", style = MaterialTheme.typography.titleLarge)
            }

            Spacer(Modifier.height(12.dp))

            OutlinedButton(
                onClick = { },
                modifier = Modifier.fillMaxWidth().height(52.dp),
                shape = RoundedCornerShape(16.dp)
            ) {
                Text("قوانین بازی", color = TextWhite)
            }

            Spacer(Modifier.height(40.dp))
            Card(
                colors = CardDefaults.cardColors(containerColor = CardDark),
                shape = RoundedCornerShape(16.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(Modifier.padding(16.dp)) {
                    Text("🎭 نقش‌ها", color = RoyalGold, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(6.dp))
                    Text(
                        "گادفادر، مافیا، دکتر، کارآگاه، تک‌تیرانداز، شهروند.",
                        color = TextWhite,
                        style = MaterialTheme.typography.bodyMedium
                    )
                    Spacer(Modifier.height(4.dp))
                    Text(
                        "اپ به‌عنوان نریتور شما را مرحله‌به‌مرحله هدایت می‌کند.",
                        color = GreySoft,
                        style = MaterialTheme.typography.bodySmall,
                        textAlign = TextAlign.Start
                    )
                }
            }
        }
    }
}
