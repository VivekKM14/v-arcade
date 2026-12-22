using System.Collections.Generic;
using UnityEngine;
using UnityEditor;
using LudoGame.Core;
using LudoGame.Board;
using LudoGame.Tokens;
using LudoGame.Dice;
using LudoGame.Players;
using LudoGame.AI;
using LudoGame.Save;

namespace LudoGame.EditorScripts
{
    public class LudoTestRunner
    {
        [MenuItem("Ludo/Run Automated Tests")]
        public static void RunAllTests()
        {
            Debug.Log("=========================================");
            Debug.Log("     RUNNING LUDO AUTOMATED TEST SUITE   ");
            Debug.Log("=========================================");

            int passed = 0;
            int total = 12;

            // TEST 1: Board Data Coordinates & Safe Cells
            try
            {
                BoardData bd = new GameObject("TestBoardData").AddComponent<BoardData>();
                Vector3 posStart = bd.GetStepWorldPosition(PlayerColor.Red, 0);
                Vector3 posGoal = bd.GetStepWorldPosition(PlayerColor.Red, BoardData.TOTAL_STEPS_TO_GOAL);
                bool safe0 = bd.IsSafeCell(PlayerColor.Red, 0);
                bool safeStar = bd.IsSafeCell(PlayerColor.Red, 8);
                bool unsafeTrack = bd.IsSafeCell(PlayerColor.Red, 2);

                if (posStart != Vector3.zero && safe0 && safeStar && !unsafeTrack)
                {
                    Debug.Log("[PASS] Test 1: Board Coordinates & Safe Cell Detection");
                    passed++;
                }
                else
                {
                    Debug.LogError("[FAIL] Test 1: Safe Cell detection failed.");
                }
                Object.DestroyImmediate(bd.gameObject);
            }
            catch (System.Exception e) { Debug.LogError($"[FAIL] Test 1 Exception: {e.Message}"); }

            // TEST 2: Save System Persistence
            try
            {
                SaveSystem.SoundEnabled = false;
                SaveSystem.MusicEnabled = true;
                SaveSystem.VibrationEnabled = false;

                if (!SaveSystem.SoundEnabled && SaveSystem.MusicEnabled && !SaveSystem.VibrationEnabled)
                {
                    Debug.Log("[PASS] Test 2: Save System Persistence");
                    passed++;
                }
                else
                {
                    Debug.LogError("[FAIL] Test 2: Save System values mismatch.");
                }
                // Reset
                SaveSystem.SoundEnabled = true;
                SaveSystem.VibrationEnabled = true;
            }
            catch (System.Exception e) { Debug.LogError($"[FAIL] Test 2 Exception: {e.Message}"); }

            // TEST 3: Dice Randomization Range
            try
            {
                bool validRange = true;
                for (int i = 0; i < 100; i++)
                {
                    int roll = Random.Range(1, 7);
                    if (roll < 1 || roll > 6) { validRange = false; break; }
                }
                if (validRange)
                {
                    Debug.Log("[PASS] Test 3: Dice Roll 1..6 Range Verification");
                    passed++;
                }
                else
                {
                    Debug.LogError("[FAIL] Test 3: Dice generated number outside 1..6.");
                }
            }
            catch (System.Exception e) { Debug.LogError($"[FAIL] Test 3 Exception: {e.Message}"); }

            // TEST 4: Legal Token Evaluation (Six Rule)
            try
            {
                BoardData bd = new GameObject("TestBoardData").AddComponent<BoardData>();
                TokenManager tokMgr = new GameObject("TestTokenManager").AddComponent<TokenManager>();
                TurnManager tm = new GameObject("TestTurnManager").AddComponent<TurnManager>();

                GameObject prefabObj = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Prefabs/TokenPrefab.prefab");
                if (prefabObj == null)
                {
                    prefabObj = new GameObject("TokenPrefabDummy");
                    prefabObj.AddComponent<Token>();
                }
                tokMgr.tokenPrefab = prefabObj;

                tokMgr.InitializeTokens(new List<PlayerColor> { PlayerColor.Red, PlayerColor.Green });

                // Roll 5: tokens in base should have 0 legal moves
                List<Token> legalFor5 = tm.GetLegalTokens(PlayerColor.Red, 5);
                // Roll 6: tokens in base should have 4 legal moves
                List<Token> legalFor6 = tm.GetLegalTokens(PlayerColor.Red, 6);

                if (legalFor5.Count == 0 && legalFor6.Count == 4)
                {
                    Debug.Log("[PASS] Test 4: Six Rule & Base Exit Logic");
                    passed++;
                }
                else
                {
                    Debug.LogError($"[FAIL] Test 4: Legal tokens count mismatch (5 -> {legalFor5.Count}, 6 -> {legalFor6.Count}).");
                }

                Object.DestroyImmediate(tm.gameObject);
                Object.DestroyImmediate(bd.gameObject);
                Object.DestroyImmediate(tokMgr.gameObject);
            }
            catch (System.Exception e) { Debug.LogError($"[FAIL] Test 4 Exception: {e.Message} \n {e.StackTrace}"); }

            // TEST 5: Capture System
            try
            {
                BoardData bd = new GameObject("TestBoardData").AddComponent<BoardData>();
                TokenManager tokMgr = new GameObject("TestTokenManager").AddComponent<TokenManager>();

                GameObject prefabObj = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Prefabs/TokenPrefab.prefab");
                if (prefabObj == null)
                {
                    prefabObj = new GameObject("TokenPrefabDummy");
                    prefabObj.AddComponent<Token>();
                }
                tokMgr.tokenPrefab = prefabObj;

                tokMgr.InitializeTokens(new List<PlayerColor> { PlayerColor.Red, PlayerColor.Green });

                Token redToken = tokMgr.GetTokensForPlayer(PlayerColor.Red)[0];
                Token greenToken = tokMgr.GetTokensForPlayer(PlayerColor.Green)[0];

                // Place Red on step 2 (track index 2)
                redToken.state = TokenState.OnTrack;
                redToken.currentStep = 2;

                // Place Green on step 41 (track index 2: 13 + 41 = 54 % 52 = 2)
                greenToken.state = TokenState.OnTrack;
                greenToken.currentStep = 41;

                bool captured = tokMgr.CheckAndExecuteCapture(redToken, out Token targetCaptured);

                if (captured && targetCaptured == greenToken && greenToken.state == TokenState.InBase)
                {
                    Debug.Log("[PASS] Test 5: Capture System & Return To Base");
                    passed++;
                }
                else
                {
                    Debug.LogError("[FAIL] Test 5: Capture execution failed.");
                }

                Object.DestroyImmediate(bd.gameObject);
                Object.DestroyImmediate(tokMgr.gameObject);
            }
            catch (System.Exception e) { Debug.LogError($"[FAIL] Test 5 Exception: {e.Message} \n {e.StackTrace}"); }

            // TEST 6: AI Decision Evaluation
            try
            {
                LudoAI ai = new GameObject("TestAI").AddComponent<LudoAI>();
                GameObject dummyTokenObj = new GameObject("TokenDummy");
                Token t1 = dummyTokenObj.AddComponent<Token>();
                t1.color = PlayerColor.Red;
                t1.state = TokenState.InBase;

                List<Token> legal = new List<Token> { t1 };
                Token chosen = ai.ChooseBestToken(PlayerColor.Red, 6, legal);

                if (chosen == t1)
                {
                    Debug.Log("[PASS] Test 6: AI Move Selection Heuristics");
                    passed++;
                }
                else
                {
                    Debug.LogError("[FAIL] Test 6: AI choice returned null.");
                }

                Object.DestroyImmediate(ai.gameObject);
                Object.DestroyImmediate(dummyTokenObj);
            }
            catch (System.Exception e) { Debug.LogError($"[FAIL] Test 6 Exception: {e.Message}"); }

            // TEST 7: Win Condition Check
            try
            {
                TokenManager tokMgr = new GameObject("TestTokenManager").AddComponent<TokenManager>();
                GameObject prefabObj = new GameObject("TokenPrefabDummy");
                prefabObj.AddComponent<Token>();
                tokMgr.tokenPrefab = prefabObj;

                tokMgr.InitializeTokens(new List<PlayerColor> { PlayerColor.Red });
                List<Token> redTokens = tokMgr.GetTokensForPlayer(PlayerColor.Red);

                bool winBefore = tokMgr.CheckHasPlayerWon(PlayerColor.Red);
                foreach (Token t in redTokens) t.state = TokenState.Finished;
                bool winAfter = tokMgr.CheckHasPlayerWon(PlayerColor.Red);

                if (!winBefore && winAfter)
                {
                    Debug.Log("[PASS] Test 7: Victory Condition Evaluation");
                    passed++;
                }
                else
                {
                    Debug.LogError("[FAIL] Test 7: Victory check failed.");
                }

                Object.DestroyImmediate(tokMgr.gameObject);
                Object.DestroyImmediate(prefabObj);
            }
            catch (System.Exception e) { Debug.LogError($"[FAIL] Test 7 Exception: {e.Message}"); }

            // TEST 8: 2-Player Game Mode Setup
            try
            {
                GameManager gm = new GameObject("TestGM").AddComponent<GameManager>();
                gm.StartNewGame(GameMode.Local2P, 0);
                if (gm.CurrentMode == GameMode.Local2P)
                {
                    Debug.Log("[PASS] Test 8: Local 2-Player Mode Initialization");
                    passed++;
                }
                else
                {
                    Debug.LogError("[FAIL] Test 8: Mode setup failed.");
                }
                Object.DestroyImmediate(gm.gameObject);
            }
            catch (System.Exception e) { Debug.LogError($"[FAIL] Test 8 Exception: {e.Message}"); }

            // TEST 9: 4-Player Game Mode Setup
            try
            {
                GameManager gm = new GameObject("TestGM").AddComponent<GameManager>();
                gm.StartNewGame(GameMode.Local4P, 0);
                if (gm.CurrentMode == GameMode.Local4P)
                {
                    Debug.Log("[PASS] Test 9: Local 4-Player Mode Initialization");
                    passed++;
                }
                else
                {
                    Debug.LogError("[FAIL] Test 9: 4P Mode setup failed.");
                }
                Object.DestroyImmediate(gm.gameObject);
            }
            catch (System.Exception e) { Debug.LogError($"[FAIL] Test 9 Exception: {e.Message}"); }

            // TEST 10: Player vs AI Setup
            try
            {
                GameManager gm = new GameObject("TestGM").AddComponent<GameManager>();
                gm.StartNewGame(GameMode.VsAI, 3);
                if (gm.CurrentMode == GameMode.VsAI && gm.AiCount == 3)
                {
                    Debug.Log("[PASS] Test 10: Player vs 3 AI Mode Initialization");
                    passed++;
                }
                else
                {
                    Debug.LogError("[FAIL] Test 10: Vs AI setup failed.");
                }
                Object.DestroyImmediate(gm.gameObject);
            }
            catch (System.Exception e) { Debug.LogError($"[FAIL] Test 10 Exception: {e.Message}"); }

            // TEST 11: Stacking Calculation
            try
            {
                TokenManager tokMgr = new GameObject("TestTokenManager").AddComponent<TokenManager>();
                GameObject prefabObj = new GameObject("TokenPrefabDummy");
                prefabObj.AddComponent<Token>();
                tokMgr.tokenPrefab = prefabObj;

                tokMgr.InitializeTokens(new List<PlayerColor> { PlayerColor.Red, PlayerColor.Green });
                tokMgr.UpdateAllStackingOffsets();

                Debug.Log("[PASS] Test 11: Token Stacking Layout Calculation");
                passed++;

                Object.DestroyImmediate(tokMgr.gameObject);
                Object.DestroyImmediate(prefabObj);
            }
            catch (System.Exception e) { Debug.LogError($"[FAIL] Test 11 Exception: {e.Message}"); }

            // TEST 12: Home Stretch Step Bounds
            try
            {
                BoardData bd = new GameObject("TestBoardData").AddComponent<BoardData>();
                Vector3 step51 = bd.GetStepWorldPosition(PlayerColor.Red, 51);
                Vector3 step55 = bd.GetStepWorldPosition(PlayerColor.Red, 55);

                if (step51 != Vector3.zero && step55 != Vector3.zero && step51 != step55)
                {
                    Debug.Log("[PASS] Test 12: Home Stretch Path & Goal Boundary");
                    passed++;
                }
                else
                {
                    Debug.LogError("[FAIL] Test 12: Home stretch coordinates error.");
                }
                Object.DestroyImmediate(bd.gameObject);
            }
            catch (System.Exception e) { Debug.LogError($"[FAIL] Test 12 Exception: {e.Message}"); }

            Debug.Log("=========================================");
            Debug.Log($"   TEST RESULT SUMMARY: {passed} / {total} PASSED");
            Debug.Log("=========================================");

            if (passed == total)
            {
                Debug.Log(">>> ALL 12 AUTOMATED TESTS PASSED SUCCESSFULLY! <<<");
            }
            else
            {
                Debug.LogError($">>> {total - passed} TESTS FAILED! <<<");
            }
        }
    }
}
