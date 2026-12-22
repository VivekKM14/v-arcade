using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using LudoGame.Core;
using LudoGame.Save;
using LudoGame.Audio;

namespace LudoGame.UI
{
    public class UIManager : MonoBehaviour
    {
        public static UIManager Instance { get; private set; }

        [Header("Panels")]
        public GameObject mainMenuPanel;
        public GameObject modeSelectionPanel;
        public GameObject gameHUDPanel;
        public GameObject pausePanel;
        public GameObject settingsPanel;
        public GameObject victoryPanel;
        public GameObject rulesPanel;

        [Header("HUD Elements")]
        public Text turnBannerText;
        public Image turnBannerBg;
        public Text statusToastText;
        public GameObject statusToastObj;

        [Header("Victory Elements")]
        public Text victoryText;

        [Header("Settings Toggles")]
        public Toggle soundToggle;
        public Toggle musicToggle;
        public Toggle vibrationToggle;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
        }

        private void Start()
        {
            ShowMainMenu();
            InitSettingsUI();
        }

        private void InitSettingsUI()
        {
            if (soundToggle != null)
            {
                soundToggle.isOn = SaveSystem.SoundEnabled;
                soundToggle.onValueChanged.AddListener(val => { SaveSystem.SoundEnabled = val; AudioManager.Instance?.PlayClick(); });
            }
            if (musicToggle != null)
            {
                musicToggle.isOn = SaveSystem.MusicEnabled;
                musicToggle.onValueChanged.AddListener(val => { SaveSystem.MusicEnabled = val; AudioManager.Instance?.PlayClick(); });
            }
            if (vibrationToggle != null)
            {
                vibrationToggle.isOn = SaveSystem.VibrationEnabled;
                vibrationToggle.onValueChanged.AddListener(val => { SaveSystem.VibrationEnabled = val; AudioManager.Instance?.PlayClick(); });
            }
        }

        public void ShowMainMenu()
        {
            SetAllPanelsInactive();
            if (mainMenuPanel != null) mainMenuPanel.SetActive(true);
            GameManager.Instance?.SetGameState(GameState.MainMenu);
        }

        public void ShowModeSelection()
        {
            SetAllPanelsInactive();
            if (modeSelectionPanel != null) modeSelectionPanel.SetActive(true);
            GameManager.Instance?.SetGameState(GameState.ModeSelection);
        }

        public void ShowGameHUD()
        {
            SetAllPanelsInactive();
            if (gameHUDPanel != null) gameHUDPanel.SetActive(true);
        }

        public void ShowPauseMenu()
        {
            if (pausePanel != null) pausePanel.SetActive(true);
            GameManager.Instance?.SetGameState(GameState.Paused);
            AudioManager.Instance?.PlayClick();
        }

        public void HidePauseMenu()
        {
            if (pausePanel != null) pausePanel.SetActive(false);
            GameManager.Instance?.SetGameState(GameState.TurnStart);
            AudioManager.Instance?.PlayClick();
        }

        public void ToggleSettings()
        {
            if (settingsPanel != null)
            {
                bool active = !settingsPanel.activeSelf;
                settingsPanel.SetActive(active);
                AudioManager.Instance?.PlayClick();
            }
        }

        public void ToggleRules()
        {
            if (rulesPanel != null)
            {
                rulesPanel.SetActive(!rulesPanel.activeSelf);
                AudioManager.Instance?.PlayClick();
            }
        }

        public void ShowVictoryScreen(PlayerColor winnerColor)
        {
            SetAllPanelsInactive();
            if (victoryPanel != null) victoryPanel.SetActive(true);
            if (victoryText != null)
            {
                victoryText.text = $"{winnerColor.ToString().ToUpper()} PLAYER WINS!";
                victoryText.color = GetColorValue(winnerColor);
            }
            AudioManager.Instance?.PlayVictory();
            HapticFeedback.HeavyVibrate();
        }

        public void UpdateTurnBanner(PlayerColor color, bool isAI)
        {
            if (turnBannerText != null)
            {
                turnBannerText.text = isAI ? $"{color.ToString().ToUpper()} TURN (BOT)" : $"{color.ToString().ToUpper()} TURN";
            }
            if (turnBannerBg != null)
            {
                turnBannerBg.color = GetColorValue(color);
            }
        }

        public void ShowStatusMessage(string msg)
        {
            if (statusToastText != null && statusToastObj != null)
            {
                statusToastText.text = msg;
                StopAllCoroutines();
                StartCoroutine(StatusToastCoroutine());
            }
        }

        private IEnumerator StatusToastCoroutine()
        {
            if (statusToastObj != null) statusToastObj.SetActive(true);
            yield return new WaitForSeconds(1.5f);
            if (statusToastObj != null) statusToastObj.SetActive(false);
        }

        private void SetAllPanelsInactive()
        {
            if (mainMenuPanel != null) mainMenuPanel.SetActive(false);
            if (modeSelectionPanel != null) modeSelectionPanel.SetActive(false);
            if (gameHUDPanel != null) gameHUDPanel.SetActive(false);
            if (pausePanel != null) pausePanel.SetActive(false);
            if (settingsPanel != null) settingsPanel.SetActive(false);
            if (victoryPanel != null) victoryPanel.SetActive(false);
            if (rulesPanel != null) rulesPanel.SetActive(false);
        }

        // Button Callbacks
        public void OnClickPlayLocal2P()
        {
            AudioManager.Instance?.PlayClick();
            GameManager.Instance?.StartNewGame(GameMode.Local2P, 0);
        }

        public void OnClickPlayLocal4P()
        {
            AudioManager.Instance?.PlayClick();
            GameManager.Instance?.StartNewGame(GameMode.Local4P, 0);
        }

        public void OnClickPlayVsAI(int aiCount)
        {
            AudioManager.Instance?.PlayClick();
            GameManager.Instance?.StartNewGame(GameMode.VsAI, aiCount);
        }

        public void OnClickRestart()
        {
            AudioManager.Instance?.PlayClick();
            GameManager.Instance?.RestartCurrentGame();
        }

        public void OnClickReturnToMainMenu()
        {
            AudioManager.Instance?.PlayClick();
            ShowMainMenu();
        }

        private Color GetColorValue(PlayerColor color)
        {
            switch (color)
            {
                case PlayerColor.Red: return new Color(0.92f, 0.25f, 0.25f);
                case PlayerColor.Green: return new Color(0.22f, 0.78f, 0.35f);
                case PlayerColor.Yellow: return new Color(0.98f, 0.76f, 0.15f);
                case PlayerColor.Blue: return new Color(0.25f, 0.55f, 0.95f);
                default: return Color.white;
            }
        }
    }
}
