using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using LudoGame.Board;
using LudoGame.Tokens;
using LudoGame.Players;
using LudoGame.UI;
using LudoGame.Save;

namespace LudoGame.Core
{
    public class GameManager : MonoBehaviour
    {
        public static GameManager Instance { get; private set; }

        public GameState CurrentState { get; private set; } = GameState.MainMenu;
        public GameMode CurrentMode { get; private set; } = GameMode.Local2P;
        public int AiCount { get; private set; } = 1;

        private List<PlayerColor> activePlayerColors = new List<PlayerColor>();
        private Dictionary<PlayerColor, bool> playerAiMapping = new Dictionary<PlayerColor, bool>();

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            DontDestroyOnLoad(gameObject);
        }

        private void Start()
        {
            Application.targetFrameRate = 60;
            SetGameState(GameState.MainMenu);
        }

        public void SetGameState(GameState newState)
        {
            CurrentState = newState;
        }

        public void StartNewGame(GameMode mode, int aiCount = 0)
        {
            CurrentMode = mode;
            AiCount = aiCount;

            activePlayerColors.Clear();
            playerAiMapping.Clear();

            if (mode == GameMode.Local2P)
            {
                activePlayerColors.Add(PlayerColor.Red);
                activePlayerColors.Add(PlayerColor.Green);
                playerAiMapping[PlayerColor.Red] = false;
                playerAiMapping[PlayerColor.Green] = false;
            }
            else if (mode == GameMode.Local4P)
            {
                activePlayerColors.Add(PlayerColor.Red);
                activePlayerColors.Add(PlayerColor.Green);
                activePlayerColors.Add(PlayerColor.Yellow);
                activePlayerColors.Add(PlayerColor.Blue);
                foreach (var c in activePlayerColors) playerAiMapping[c] = false;
            }
            else if (mode == GameMode.VsAI)
            {
                activePlayerColors.Add(PlayerColor.Red);
                activePlayerColors.Add(PlayerColor.Green);
                playerAiMapping[PlayerColor.Red] = false;
                playerAiMapping[PlayerColor.Green] = true;

                if (aiCount >= 2)
                {
                    activePlayerColors.Add(PlayerColor.Yellow);
                    playerAiMapping[PlayerColor.Yellow] = true;
                }
                if (aiCount >= 3)
                {
                    activePlayerColors.Add(PlayerColor.Blue);
                    playerAiMapping[PlayerColor.Blue] = true;
                }
            }

            // 1. Generate Board Visuals
            BoardRenderer.Instance?.GenerateBoardVisuals();

            // 2. Spawn and Initialize Tokens
            TokenManager.Instance?.InitializeTokens(activePlayerColors);

            // 3. Setup Turn System
            TurnManager.Instance?.SetupTurnSystem(activePlayerColors, playerAiMapping);

            // 4. Show Gameplay HUD
            UIManager.Instance?.ShowGameHUD();

            SaveSystem.GamesPlayed = SaveSystem.GamesPlayed + 1;
        }

        public void RestartCurrentGame()
        {
            StartNewGame(CurrentMode, AiCount);
        }

        public void HandlePlayerVictory(PlayerColor winnerColor)
        {
            SetGameState(GameState.GameOver);
            if (!playerAiMapping[winnerColor])
            {
                SaveSystem.GamesWon = SaveSystem.GamesWon + 1;
            }
            UIManager.Instance?.ShowVictoryScreen(winnerColor);
        }
    }
}
