package com.mafiaroyal.app.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.navigation.NavHostController
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.navArgument
import com.mafiaroyal.app.game.GameEngine
import com.mafiaroyal.app.ui.screens.*

object Routes {
    const val HOME = "home"
    const val SETUP = "setup"
    const val PLAYER_NAMES = "players/{count}"
    const val ROLE_REVEAL = "reveal/{playerId}"
    const val GAME = "game"
    const val RESULT = "result"

    fun players(count: Int) = "players/$count"
    fun reveal(playerId: Int) = "reveal/$playerId"
}

class GameHolder {
    val engine = GameEngine()
    var state = engine.newGame(
        com.mafiaroyal.app.game.GameSetup(
            playerNames = listOf("علی", "رضا", "مریم", "زهرا", "حسین", "فاطمه"),
            mafiaCount = 2
        )
    )
}

@Composable
fun NavGraph(nav: NavHostController) {
    val holder = remember { GameHolder() }

    NavHost(navController = nav, startDestination = Routes.HOME) {
        composable(Routes.HOME) { HomeScreen(nav) }
        composable(Routes.SETUP) { SetupScreen(nav, holder) }
        composable(
            Routes.PLAYER_NAMES,
            arguments = listOf(navArgument("count") { type = NavType.IntType })
        ) { back ->
            val count = back.arguments?.getInt("count") ?: 6
            PlayerNamesScreen(nav, holder, count)
        }
        composable(
            Routes.ROLE_REVEAL,
            arguments = listOf(navArgument("playerId") { type = NavType.IntType })
        ) { back ->
            val pid = back.arguments?.getInt("playerId") ?: 0
            RoleRevealScreen(nav, holder, pid)
        }
        composable(Routes.GAME) { GameScreen(nav, holder) }
        composable(Routes.RESULT) { ResultScreen(nav, holder) }
    }
}
