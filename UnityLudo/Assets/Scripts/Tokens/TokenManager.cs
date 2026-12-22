using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using LudoGame.Core;
using LudoGame.Board;
using LudoGame.Audio;

namespace LudoGame.Tokens
{
    public class TokenManager : MonoBehaviour
    {
        public static TokenManager Instance { get; private set; }

        public GameObject tokenPrefab;
        private Dictionary<PlayerColor, List<Token>> playerTokens = new Dictionary<PlayerColor, List<Token>>();

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
        }

        private void OnDestroy()
        {
            if (Instance == this) Instance = null;
        }

        public void InitializeTokens(List<PlayerColor> activeColors)
        {
            // Clear existing tokens
            foreach (Transform child in transform)
            {
                Destroy(child.gameObject);
            }
            playerTokens.Clear();

            foreach (PlayerColor color in activeColors)
            {
                List<Token> tokens = new List<Token>();
                Color visualColor = GetColorValue(color);

                for (int i = 0; i < 4; i++)
                {
                    GameObject tokenObj = Instantiate(tokenPrefab, transform);
                    tokenObj.name = $"Token_{color}_{i}";

                    Token token = tokenObj.GetComponent<Token>();
                    if (token == null) token = tokenObj.AddComponent<Token>();

                    token.Initialize(color, i, visualColor);
                    tokens.Add(token);
                }

                playerTokens[color] = tokens;
            }

            UpdateAllStackingOffsets();
        }

        public List<Token> GetTokensForPlayer(PlayerColor color)
        {
            if (playerTokens.TryGetValue(color, out List<Token> tokens))
            {
                return tokens;
            }
            return new List<Token>();
        }

        public void UpdateAllStackingOffsets()
        {
            BoardData bd = BoardData.Instance != null ? BoardData.Instance : Object.FindFirstObjectByType<BoardData>();
            if (bd == null) return;

            // Group tokens on outer track by absolute track index
            Dictionary<int, List<Token>> trackGroups = new Dictionary<int, List<Token>>();

            foreach (var kvp in playerTokens)
            {
                foreach (Token token in kvp.Value)
                {
                    if (token.state == TokenState.OnTrack)
                    {
                        int trackIdx = bd.GetTrackIndexForStep(token.color, token.currentStep);
                        if (!trackGroups.ContainsKey(trackIdx))
                        {
                            trackGroups[trackIdx] = new List<Token>();
                        }
                        trackGroups[trackIdx].Add(token);
                    }
                    else
                    {
                        token.SetStackOffset(Vector3.zero);
                    }
                }
            }

            // Apply stacking offsets for cells with multiple tokens
            foreach (var kvp in trackGroups)
            {
                List<Token> stacked = kvp.Value;
                int count = stacked.Count;
                if (count == 1)
                {
                    stacked[0].SetStackOffset(Vector3.zero);
                }
                else
                {
                    float radius = 0.12f;
                    for (int i = 0; i < count; i++)
                    {
                        float angle = (i * 360f / count) * Mathf.Deg2Rad;
                        Vector3 offset = new Vector3(Mathf.Cos(angle) * radius, Mathf.Sin(angle) * radius, -0.05f * i);
                        stacked[i].SetStackOffset(offset);
                    }
                }
            }
        }

        public bool CheckAndExecuteCapture(Token movedToken, out Token capturedToken)
        {
            capturedToken = null;
            if (movedToken == null || movedToken.state != TokenState.OnTrack) return false;
            BoardData bd = BoardData.Instance != null ? BoardData.Instance : Object.FindFirstObjectByType<BoardData>();
            if (bd == null) return false;

            // Check if cell is safe
            if (bd.IsSafeCell(movedToken.color, movedToken.currentStep))
            {
                return false;
            }

            int movedTrackIdx = bd.GetTrackIndexForStep(movedToken.color, movedToken.currentStep);

            foreach (var kvp in playerTokens)
            {
                if (kvp.Key == movedToken.color) continue; // Cannot capture own tokens

                foreach (Token enemyToken in kvp.Value)
                {
                    if (enemyToken.state == TokenState.OnTrack)
                    {
                        int enemyTrackIdx = bd.GetTrackIndexForStep(enemyToken.color, enemyToken.currentStep);
                        if (enemyTrackIdx == movedTrackIdx)
                        {
                            // Capture!
                            capturedToken = enemyToken;
                            enemyToken.ResetToBasePosition();
                            AudioManager.Instance?.PlayCapture();
                            HapticFeedback.HeavyVibrate();
                            UpdateAllStackingOffsets();
                            return true;
                        }
                    }
                }
            }

            return false;
        }

        public bool CheckHasPlayerWon(PlayerColor color)
        {
            List<Token> tokens = GetTokensForPlayer(color);
            if (tokens.Count == 0) return false;

            foreach (Token token in tokens)
            {
                if (token.state != TokenState.Finished) return false;
            }

            return true;
        }

        public int GetFinishedCount(PlayerColor color)
        {
            List<Token> tokens = GetTokensForPlayer(color);
            int count = 0;
            foreach (Token token in tokens)
            {
                if (token.state == TokenState.Finished) count++;
            }
            return count;
        }

        public Color GetColorValue(PlayerColor color)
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
