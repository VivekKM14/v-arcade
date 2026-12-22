using UnityEngine;
using UnityEngine.UI;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine.SceneManagement;
using System.IO;
using LudoGame.Core;
using LudoGame.Board;
using LudoGame.Tokens;
using LudoGame.Dice;
using LudoGame.Players;
using LudoGame.AI;
using LudoGame.UI;
using LudoGame.Audio;

namespace LudoGame.EditorScripts
{
    public class LudoSceneBuilder
    {
        [MenuItem("Ludo/Build Full Game Scene")]
        public static void BuildScene()
        {
            // 1. Create new Scene
            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            // 2. Setup Main Camera
            GameObject camObj = new GameObject("Main Camera");
            Camera cam = camObj.AddComponent<Camera>();
            camObj.tag = "MainCamera";
            cam.orthographic = true;
            cam.orthographicSize = 5.5f;
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.12f, 0.12f, 0.16f);
            camObj.transform.position = new Vector3(0, 0, -10f);

            // 3. Setup Event System
            GameObject eventSystemObj = new GameObject("EventSystem");
            eventSystemObj.AddComponent<UnityEngine.EventSystems.EventSystem>();
            eventSystemObj.AddComponent<UnityEngine.EventSystems.StandaloneInputModule>();

            // 4. Create Token Prefab
            GameObject tokenPrefab = CreateTokenPrefab();

            // 5. Create Core Managers
            GameObject gmObj = new GameObject("GameManager");
            GameManager gm = gmObj.AddComponent<GameManager>();

            GameObject audioObj = new GameObject("AudioManager");
            audioObj.AddComponent<AudioManager>();

            GameObject boardDataObj = new GameObject("BoardData");
            boardDataObj.AddComponent<BoardData>();

            GameObject boardRendererObj = new GameObject("BoardRenderer");
            boardRendererObj.AddComponent<BoardRenderer>();

            GameObject tokenManagerObj = new GameObject("TokenManager");
            TokenManager tm = tokenManagerObj.AddComponent<TokenManager>();
            tm.tokenPrefab = tokenPrefab;

            GameObject turnManagerObj = new GameObject("TurnManager");
            turnManagerObj.AddComponent<TurnManager>();

            GameObject aiObj = new GameObject("LudoAI");
            aiObj.AddComponent<LudoAI>();

            // 6. Create Canvas & UI Architecture
            GameObject canvasObj = new GameObject("Canvas");
            Canvas canvas = canvasObj.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            CanvasScaler scaler = canvasObj.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1920, 1080);
            scaler.matchWidthOrHeight = 0.5f;
            canvasObj.AddComponent<GraphicRaycaster>();

            UIManager uiManager = canvasObj.AddComponent<UIManager>();

            // --- BUILD PANELS ---
            Font defaultFont = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            if (defaultFont == null) defaultFont = Font.CreateDynamicFontFromOSFont("Arial", 16);

            // Panel Helpers
            GameObject mainMenu = CreateUIPanel(canvasObj.transform, "MainMenuPanel");
            GameObject modeSelectMenu = CreateUIPanel(canvasObj.transform, "ModeSelectionPanel");
            GameObject hudPanel = CreateUIPanel(canvasObj.transform, "GameHUDPanel");
            GameObject pausePanel = CreateUIPanel(canvasObj.transform, "PausePanel");
            GameObject settingsPanel = CreateUIPanel(canvasObj.transform, "SettingsPanel");
            GameObject victoryPanel = CreateUIPanel(canvasObj.transform, "VictoryPanel");
            GameObject rulesPanel = CreateUIPanel(canvasObj.transform, "RulesPanel");

            // A. MAIN MENU
            CreateUIText(mainMenu.transform, "TitleText", "L U D O", 72, Color.gold, new Vector2(0, 260), defaultFont);

            GameObject btnPlayLocal = CreateUIButton(mainMenu.transform, "BtnPlayLocal", "PLAY LOCAL", new Vector2(0, 80), new Vector2(320, 70), defaultFont);
            btnPlayLocal.GetComponent<Button>().onClick.AddListener(() => uiManager.ShowModeSelection());

            GameObject btnPlayAI = CreateUIButton(mainMenu.transform, "BtnPlayAI", "VS COMPUTER", new Vector2(0, -10), new Vector2(320, 70), defaultFont);
            btnPlayAI.GetComponent<Button>().onClick.AddListener(() => uiManager.ShowModeSelection());

            GameObject btnSettings = CreateUIButton(mainMenu.transform, "BtnSettings", "SETTINGS", new Vector2(0, -100), new Vector2(320, 60), defaultFont);
            btnSettings.GetComponent<Button>().onClick.AddListener(() => uiManager.ToggleSettings());

            GameObject btnRules = CreateUIButton(mainMenu.transform, "BtnRules", "HOW TO PLAY", new Vector2(0, -180), new Vector2(320, 60), defaultFont);
            btnRules.GetComponent<Button>().onClick.AddListener(() => uiManager.ToggleRules());

            // B. MODE SELECTION
            CreateUIText(modeSelectMenu.transform, "ModeTitle", "SELECT MODE", 56, Color.white, new Vector2(0, 260), defaultFont);

            GameObject btn2P = CreateUIButton(modeSelectMenu.transform, "Btn2P", "2 PLAYERS LOCAL", new Vector2(0, 140), new Vector2(360, 65), defaultFont);
            btn2P.GetComponent<Button>().onClick.AddListener(() => uiManager.OnClickPlayLocal2P());

            GameObject btn4P = CreateUIButton(modeSelectMenu.transform, "Btn4P", "4 PLAYERS LOCAL", new Vector2(0, 50), new Vector2(360, 65), defaultFont);
            btn4P.GetComponent<Button>().onClick.AddListener(() => uiManager.OnClickPlayLocal4P());

            GameObject btnVs1AI = CreateUIButton(modeSelectMenu.transform, "Btn1AI", "1 PLAYER + 1 BOT", new Vector2(0, -40), new Vector2(360, 60), defaultFont);
            btnVs1AI.GetComponent<Button>().onClick.AddListener(() => uiManager.OnClickPlayVsAI(1));

            GameObject btnVs2AI = CreateUIButton(modeSelectMenu.transform, "Btn2AI", "1 PLAYER + 2 BOTS", new Vector2(0, -110), new Vector2(360, 60), defaultFont);
            btnVs2AI.GetComponent<Button>().onClick.AddListener(() => uiManager.OnClickPlayVsAI(2));

            GameObject btnVs3AI = CreateUIButton(modeSelectMenu.transform, "Btn3AI", "1 PLAYER + 3 BOTS", new Vector2(0, -180), new Vector2(360, 60), defaultFont);
            btnVs3AI.GetComponent<Button>().onClick.AddListener(() => uiManager.OnClickPlayVsAI(3));

            GameObject btnBackMode = CreateUIButton(modeSelectMenu.transform, "BtnBackMode", "BACK", new Vector2(0, -270), new Vector2(200, 50), defaultFont);
            btnBackMode.GetComponent<Button>().onClick.AddListener(() => uiManager.ShowMainMenu());

            // C. GAMEPLAY HUD
            // Turn Banner
            GameObject turnBanner = new GameObject("TurnBanner");
            turnBanner.transform.SetParent(hudPanel.transform, false);
            RectTransform bannerRt = turnBanner.AddComponent<RectTransform>();
            bannerRt.anchoredPosition = new Vector2(0, 460);
            bannerRt.sizeDelta = new Vector2(400, 70);
            Image bannerBg = turnBanner.AddComponent<Image>();
            bannerBg.color = new Color(0.92f, 0.25f, 0.25f);
            Text bannerText = CreateUIText(turnBanner.transform, "Text", "RED TURN", 32, Color.white, Vector2.zero, defaultFont);

            // Pause Button
            GameObject btnPause = CreateUIButton(hudPanel.transform, "BtnPause", "II", new Vector2(860, 460), new Vector2(70, 70), defaultFont);
            btnPause.GetComponent<Button>().onClick.AddListener(() => uiManager.ShowPauseMenu());

            // Dice UI Object
            GameObject diceObj = new GameObject("DiceUI");
            diceObj.transform.SetParent(hudPanel.transform, false);
            RectTransform diceRt = diceObj.AddComponent<RectTransform>();
            diceRt.anchoredPosition = new Vector2(720, -320);
            diceRt.sizeDelta = new Vector2(130, 130);
            Image diceImg = diceObj.AddComponent<Image>();
            Button diceBtn = diceObj.AddComponent<Button>();

            LudoGame.Dice.Dice diceScript = diceObj.AddComponent<LudoGame.Dice.Dice>();
            diceScript.diceImage = diceImg;
            diceScript.diceButton = diceBtn;
            diceScript.diceTransform = diceObj.transform;

            // Generate Dice Face Sprites
            Sprite[] diceSprites = new Sprite[6];
            for (int i = 0; i < 6; i++) diceSprites[i] = diceScript.CreateFaceSprite(i + 1);
            diceScript.diceFaceSprites = diceSprites;
            diceImg.sprite = diceSprites[0];

            // Status Toast
            GameObject toastObj = new GameObject("StatusToast");
            toastObj.transform.SetParent(hudPanel.transform, false);
            RectTransform toastRt = toastObj.AddComponent<RectTransform>();
            toastRt.anchoredPosition = new Vector2(0, 200);
            toastRt.sizeDelta = new Vector2(450, 60);
            Image toastBg = toastObj.AddComponent<Image>();
            toastBg.color = new Color(0.1f, 0.1f, 0.15f, 0.9f);
            Text toastText = CreateUIText(toastObj.transform, "Text", "Status Toast", 28, Color.yellow, Vector2.zero, defaultFont);
            toastObj.SetActive(false);

            // D. PAUSE OVERLAY
            GameObject pauseCard = CreateUICard(pausePanel.transform, "PauseCard", new Vector2(450, 420));
            CreateUIText(pauseCard.transform, "Title", "GAME PAUSED", 42, Color.white, new Vector2(0, 130), defaultFont);

            GameObject btnResume = CreateUIButton(pauseCard.transform, "BtnResume", "RESUME", new Vector2(0, 40), new Vector2(280, 60), defaultFont);
            btnResume.GetComponent<Button>().onClick.AddListener(() => uiManager.HidePauseMenu());

            GameObject btnRestart = CreateUIButton(pauseCard.transform, "BtnRestart", "RESTART", new Vector2(0, -40), new Vector2(280, 60), defaultFont);
            btnRestart.GetComponent<Button>().onClick.AddListener(() => uiManager.OnClickRestart());

            GameObject btnPauseMenu = CreateUIButton(pauseCard.transform, "BtnMainMenu", "MAIN MENU", new Vector2(0, -120), new Vector2(280, 60), defaultFont);
            btnPauseMenu.GetComponent<Button>().onClick.AddListener(() => uiManager.OnClickReturnToMainMenu());

            // E. SETTINGS OVERLAY
            GameObject settingsCard = CreateUICard(settingsPanel.transform, "SettingsCard", new Vector2(480, 450));
            CreateUIText(settingsCard.transform, "Title", "SETTINGS", 42, Color.white, new Vector2(0, 150), defaultFont);

            Toggle soundTgl = CreateUIToggle(settingsCard.transform, "SoundToggle", "Sound SFX", new Vector2(0, 60), defaultFont);
            Toggle musicTgl = CreateUIToggle(settingsCard.transform, "MusicToggle", "Music", new Vector2(0, -10), defaultFont);
            Toggle vibTgl = CreateUIToggle(settingsCard.transform, "VibrationToggle", "Vibration", new Vector2(0, -80), defaultFont);

            GameObject btnCloseSettings = CreateUIButton(settingsCard.transform, "BtnClose", "CLOSE", new Vector2(0, -160), new Vector2(200, 50), defaultFont);
            btnCloseSettings.GetComponent<Button>().onClick.AddListener(() => uiManager.ToggleSettings());

            // F. VICTORY OVERLAY
            GameObject vicCard = CreateUICard(victoryPanel.transform, "VictoryCard", new Vector2(520, 400));
            Text vicText = CreateUIText(vicCard.transform, "VicTitle", "RED PLAYER WINS!", 46, Color.gold, new Vector2(0, 100), defaultFont);

            GameObject btnPlayAgain = CreateUIButton(vicCard.transform, "BtnPlayAgain", "PLAY AGAIN", new Vector2(0, -10), new Vector2(300, 65), defaultFont);
            btnPlayAgain.GetComponent<Button>().onClick.AddListener(() => uiManager.OnClickRestart());

            GameObject btnVicMenu = CreateUIButton(vicCard.transform, "BtnVicMenu", "MAIN MENU", new Vector2(0, -90), new Vector2(300, 60), defaultFont);
            btnVicMenu.GetComponent<Button>().onClick.AddListener(() => uiManager.OnClickReturnToMainMenu());

            // G. RULES OVERLAY
            GameObject rulesCard = CreateUICard(rulesPanel.transform, "RulesCard", new Vector2(650, 500));
            CreateUIText(rulesCard.transform, "RulesTitle", "LUDO RULES", 40, Color.yellow, new Vector2(0, 200), defaultFont);
            string rulesDesc = "• Roll a 6 to bring a token out of your starting base.\n• Move tokens clockwise around the 52-cell track.\n• Land on an opponent's non-safe cell to capture them!\n• Star cells are Safe Cells where tokens cannot be captured.\n• First player to bring all 4 tokens home wins!";
            CreateUIText(rulesCard.transform, "RulesContent", rulesDesc, 22, Color.white, new Vector2(0, 10), defaultFont);

            GameObject btnCloseRules = CreateUIButton(rulesCard.transform, "BtnCloseRules", "GOT IT", new Vector2(0, -190), new Vector2(200, 50), defaultFont);
            btnCloseRules.GetComponent<Button>().onClick.AddListener(() => uiManager.ToggleRules());

            // Assign UIManager inspector references
            uiManager.mainMenuPanel = mainMenu;
            uiManager.modeSelectionPanel = modeSelectMenu;
            uiManager.gameHUDPanel = hudPanel;
            uiManager.pausePanel = pausePanel;
            uiManager.settingsPanel = settingsPanel;
            uiManager.victoryPanel = victoryPanel;
            uiManager.rulesPanel = rulesPanel;

            uiManager.turnBannerText = bannerText;
            uiManager.turnBannerBg = bannerBg;
            uiManager.statusToastText = toastText;
            uiManager.statusToastObj = toastObj;
            uiManager.victoryText = vicText;

            uiManager.soundToggle = soundTgl;
            uiManager.musicToggle = musicTgl;
            uiManager.vibrationToggle = vibTgl;

            // 7. Save Scene
            string scenePath = "Assets/Scenes/MainGameScene.unity";
            if (!Directory.Exists("Assets/Scenes")) Directory.CreateDirectory("Assets/Scenes");

            EditorSceneManager.SaveScene(scene, scenePath);

            // Add Scene to Build Settings
            EditorBuildSettingsScene[] newScenes = new EditorBuildSettingsScene[1];
            newScenes[0] = new EditorBuildSettingsScene(scenePath, true);
            EditorBuildSettings.scenes = newScenes;

            Debug.Log($"[LudoSceneBuilder] MainGameScene successfully created and built at {scenePath}!");
        }

        private static GameObject CreateTokenPrefab()
        {
            GameObject tokenObj = new GameObject("TokenPrefab");

            CircleCollider2D collider = tokenObj.AddComponent<CircleCollider2D>();
            collider.radius = 0.35f;

            GameObject visObj = new GameObject("VisualHolder");
            visObj.transform.SetParent(tokenObj.transform, false);

            SpriteRenderer sr = visObj.AddComponent<SpriteRenderer>();
            sr.sprite = CreateCircleSprite(32, Color.white);
            sr.sortingOrder = 10;

            // Inner Dot
            GameObject dotObj = new GameObject("InnerDot");
            dotObj.transform.SetParent(visObj.transform, false);
            dotObj.transform.localScale = Vector3.one * 0.5f;
            SpriteRenderer dotSr = dotObj.AddComponent<SpriteRenderer>();
            dotSr.sprite = CreateCircleSprite(16, Color.white);
            dotSr.sortingOrder = 11;

            // Glow Ring
            GameObject glowObj = new GameObject("GlowRing");
            glowObj.transform.SetParent(tokenObj.transform, false);
            glowObj.transform.localScale = Vector3.one * 1.3f;
            SpriteRenderer glowSr = glowObj.AddComponent<SpriteRenderer>();
            glowSr.sprite = CreateCircleSprite(36, new Color(1f, 0.95f, 0.3f, 0.8f));
            glowSr.sortingOrder = 9;
            glowObj.SetActive(false);

            Token tokenScript = tokenObj.AddComponent<Token>();
            tokenScript.tokenRenderer = sr;
            tokenScript.glowRenderer = glowSr;
            tokenScript.visualHolder = visObj.transform;

            if (!Directory.Exists("Assets/Prefabs")) Directory.CreateDirectory("Assets/Prefabs");
            string prefabPath = "Assets/Prefabs/TokenPrefab.prefab";
            GameObject prefab = PrefabUtility.SaveAsPrefabAsset(tokenObj, prefabPath);
            Object.DestroyImmediate(tokenObj);
            return prefab;
        }

        private static Sprite CreateCircleSprite(int size, Color col)
        {
            Texture2D tex = new Texture2D(size, size);
            Color[] colors = new Color[size * size];
            Vector2 center = new Vector2(size / 2f, size / 2f);
            float radius = size / 2f;

            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float dist = Vector2.Distance(new Vector2(x, y), center);
                    colors[y * size + x] = (dist <= radius) ? col : Color.clear;
                }
            }
            tex.SetPixels(colors);
            tex.Apply();
            return Sprite.Create(tex, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f), size);
        }

        private static GameObject CreateUIPanel(Transform parent, string name)
        {
            GameObject panel = new GameObject(name);
            panel.transform.SetParent(parent, false);
            RectTransform rt = panel.AddComponent<RectTransform>();
            rt.anchorMin = Vector2.zero;
            rt.anchorMax = Vector2.one;
            rt.sizeDelta = Vector2.zero;
            Image img = panel.AddComponent<Image>();
            img.color = new Color(0.08f, 0.08f, 0.12f, 0.95f);
            return panel;
        }

        private static GameObject CreateUICard(Transform parent, string name, Vector2 size)
        {
            GameObject card = new GameObject(name);
            card.transform.SetParent(parent, false);
            RectTransform rt = card.AddComponent<RectTransform>();
            rt.sizeDelta = size;
            Image img = card.AddComponent<Image>();
            img.color = new Color(0.16f, 0.16f, 0.24f, 0.98f);
            return card;
        }

        private static GameObject CreateUIButton(Transform parent, string name, string label, Vector2 pos, Vector2 size, Font font)
        {
            GameObject btnObj = new GameObject(name);
            btnObj.transform.SetParent(parent, false);
            RectTransform rt = btnObj.AddComponent<RectTransform>();
            rt.anchoredPosition = pos;
            rt.sizeDelta = size;

            Image img = btnObj.AddComponent<Image>();
            img.color = new Color(0.24f, 0.44f, 0.85f);

            Button btn = btnObj.AddComponent<Button>();
            ColorBlock cb = btn.colors;
            cb.highlightedColor = new Color(0.35f, 0.55f, 0.95f);
            cb.pressedColor = new Color(0.18f, 0.35f, 0.70f);
            btn.colors = cb;

            CreateUIText(btnObj.transform, "Label", label, 24, Color.white, Vector2.zero, font);
            return btnObj;
        }

        private static Text CreateUIText(Transform parent, string name, string content, int fontSize, Color color, Vector2 pos, Font font)
        {
            GameObject txtObj = new GameObject(name);
            txtObj.transform.SetParent(parent, false);
            RectTransform rt = txtObj.AddComponent<RectTransform>();
            rt.anchoredPosition = pos;
            rt.sizeDelta = new Vector2(600, 300);

            Text txt = txtObj.AddComponent<Text>();
            txt.text = content;
            txt.fontSize = fontSize;
            txt.color = color;
            txt.alignment = TextAnchor.MiddleCenter;
            txt.font = font;
            return txt;
        }

        private static Toggle CreateUIToggle(Transform parent, string name, string label, Vector2 pos, Font font)
        {
            GameObject tglObj = new GameObject(name);
            tglObj.transform.SetParent(parent, false);
            RectTransform rt = tglObj.AddComponent<RectTransform>();
            rt.anchoredPosition = pos;
            rt.sizeDelta = new Vector2(250, 40);

            Toggle toggle = tglObj.AddComponent<Toggle>();

            GameObject bg = new GameObject("Background");
            bg.transform.SetParent(tglObj.transform, false);
            RectTransform bgRt = bg.AddComponent<RectTransform>();
            bgRt.anchoredPosition = new Vector2(-80, 0);
            bgRt.sizeDelta = new Vector2(30, 30);
            Image bgImg = bg.AddComponent<Image>();
            bgImg.color = Color.white;

            GameObject check = new GameObject("Checkmark");
            check.transform.SetParent(bg.transform, false);
            RectTransform checkRt = check.AddComponent<RectTransform>();
            checkRt.sizeDelta = new Vector2(20, 20);
            Image checkImg = check.AddComponent<Image>();
            checkImg.color = new Color(0.2f, 0.8f, 0.3f);

            toggle.targetGraphic = bgImg;
            toggle.graphic = checkImg;

            CreateUIText(tglObj.transform, "Label", label, 22, Color.white, new Vector2(40, 0), font);

            return toggle;
        }
    }
}
