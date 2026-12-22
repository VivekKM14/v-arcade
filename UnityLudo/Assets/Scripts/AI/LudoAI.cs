using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using LudoGame.Core;
using LudoGame.Board;
using LudoGame.Tokens;
using LudoGame.Players;

namespace LudoGame.AI
{
    public class LudoAI : MonoBehaviour
    {
        public static LudoAI Instance { get; private set; }

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
        }

        public void TakeAITurn(PlayerColor color, int rollValue, List<Token> legalTokens)
        {
            StartCoroutine(AITurnCoroutine(color, rollValue, legalTokens));
        }

        private IEnumerator AITurnCoroutine(PlayerColor color, int rollValue, List<Token> legalTokens)
        {
            // Natural thinking delay
            yield return new WaitForSeconds(Random.Range(0.6f, 1.1f));

            if (legalTokens == null || legalTokens.Count == 0)
            {
                yield break;
            }

            Token bestToken = ChooseBestToken(color, rollValue, legalTokens);
            if (bestToken != null)
            {
                TurnManager.Instance?.OnTokenSelected(bestToken);
            }
        }

        public Token ChooseBestToken(PlayerColor color, int rollValue, List<Token> legalTokens)
        {
            if (legalTokens.Count == 1) return legalTokens[0];

            Token bestToken = legalTokens[0];
            float maxScore = -9999f;

            foreach (Token token in legalTokens)
            {
                float score = EvaluateMove(color, token, rollValue);
                if (score > maxScore)
                {
                    maxScore = score;
                    bestToken = token;
                }
            }

            return bestToken;
        }

        private float EvaluateMove(PlayerColor color, Token token, int rollValue)
        {
            float score = 0f;

            if (token.state == TokenState.InBase)
            {
                // Bringing token out of base is high priority
                score += 80f;
            }
            else
            {
                int nextStep = token.currentStep + rollValue;

                // Reaching center goal
                if (nextStep == BoardData.TOTAL_STEPS_TO_GOAL)
                {
                    score += 100f;
                }

                // Check for capture opportunity
                if (nextStep <= 50)
                {
                    int targetTrackIdx = BoardData.Instance.GetTrackIndexForStep(color, nextStep);
                    if (!BoardData.Instance.IsSafeCell(color, nextStep))
                    {
                        foreach (PlayerColor otherColor in System.Enum.GetValues(typeof(PlayerColor)))
                        {
                            if (otherColor == color) continue;
                            List<Token> enemyTokens = TokenManager.Instance.GetTokensForPlayer(otherColor);
                            foreach (Token enemy in enemyTokens)
                            {
                                if (enemy.state == TokenState.OnTrack)
                                {
                                    int enemyTrackIdx = BoardData.Instance.GetTrackIndexForStep(otherColor, enemy.currentStep);
                                    if (enemyTrackIdx == targetTrackIdx)
                                    {
                                        score += 120f; // High priority capture!
                                    }
                                }
                            }
                        }
                    }
                }

                // Landing on safe star cell
                if (BoardData.Instance.IsSafeCell(color, nextStep))
                {
                    score += 45f;
                }

                // Progress towards home stretch
                score += (nextStep * 1.5f);
            }

            return score;
        }
    }
}
