package com.mafiaroyal.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import androidx.navigation.compose.rememberNavController
import com.mafiaroyal.app.ui.NavGraph
import com.mafiaroyal.app.ui.theme.MafiaRoyaleTheme
import com.mafiaroyal.app.ui.theme.NightBlue

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MafiaRoyaleTheme {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = NightBlue
                ) {
                    val nav = rememberNavController()
                    NavGraph(nav)
                }
            }
        }
    }
}
