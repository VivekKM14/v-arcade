using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using LudoGame.Core;
using LudoGame.Board;
using LudoGame.Tokens;
using LudoGame.Dice;
using LudoGame.AI;

namespace LudoGame.Players
{
    public class TurnManager : MonoBehaviour
    {
        public static TurnManager Instance { get; private set; }

        private List<PlayerColor> activePlayers = new List<PlayerColor>();
        private Dictionary<PlayerColor, bool> playerIsAI = new Dictionary<PlayerColor, bool>();
        private int currentTurnIndex = 0;
        private int currentRollValue = 0;
        private bool isTurnProcessing = false;

        private List<Token> currentLegalTokens = new List<Token>();

        public PlayerColor CurrentPlayerColor => activePlayers.Count > 0 ? activePlayers[currentTurnIndex] : PlayerColor.Red;
        public bool IsCurrentPlayerAI => playerIsAI.ContainsKey(CurrentPlayerColor) && playerIsAI[CurrentPlayerColor];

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
            if (Dice.Dice.Instance != null)
            {
                Dice.Dice.Instance.OnDiceRolled += OnDiceRolled;
            }
        }

        private void OnDestroy()
        {
            if (Instance == this) Instance = null;
            if (Dice.Dice.Instance != null)
            {
                Dice.Dice.Instance.OnDiceRolled -= OnDiceRolled;
            }
        }

        public void SetupTurnSystem(List<PlayerColor> players, Dictionary<PlayerColor, bool> aiMap)
        {
            activePlayers = new List<PlayerColor>(players);
            playerIsAI = new Dictionary<PlayerColor, bool>(aiMap);
            currentTurnIndex = 0;
            StartTurn();
        }

        public void StartTurn()
        {
            if (activePlayers.Count == 0) return;

            isTurnProcessing = false;
            PlayerColor color = CurrentPlayerColor;

            GameManager.Instance?.SetGameState(GameState.TurnStart);
            UI.UIManager.Instance?.UpdateTurnBanner(color, IsCurrentPlayerAI);

            ClearHighlights();

            if (IsCurrentPlayerAI)
            {
                Dice.Dice.Instance?.SetRollEnabled(false);
                StartCoroutine(AutoRollAIDice());
            }
            else
            {
                Dice.Dice.Instance?.SetRollEnabled(true);
            }
        }

        private IEnumerator AutoRollAIDice()
        {
            yield return new WaitForSeconds(0.7f);
            Dice.Dice.Instance?.RollDice();
        }

        private void OnDiceRolled(int rollValue)
        {
            if (isTurnProcessing) return;
            isTurnProcessing = true;
            currentRollValue = rollValue;

            GameManager.Instance?.SetGameState(GameState.DiceRolling);

            // Calculate legal tokens
            currentLegalTokens = GetLegalTokens(CurrentPlayerColor, rollValue);

            if (currentLegalTokens.Count == 0)
            {
                // No legal moves
                UI.UIManager.Instance?.ShowStatusMessage("No Legal Moves!");
                StartCoroutine(AdvanceTurnDelayed(1.2f));
            }
            else if (currentLegalTokens.Count == 1)
            {
                // Single legal move: auto-move on its own (for both AI and human players)
                HighlightLegalTokens(currentLegalTokens);
                if (IsCurrentPlayerAI)
                {
                    LudoAI.Instance?.TakeAITurn(CurrentPlayerColor, rollValue, currentLegalTokens);
                }
                else
                {
                    StartCoroutine(AutoMoveSingleTokenDelayed(currentLegalTokens[0], 0.38f));
                }
            }
            else
            {
                // Multiple legal moves
                HighlightLegalTokens(currentLegalTokens);
                GameManager.Instance?.SetGameState(GameState.SelectingToken);

                if (IsCurrentPlayerAI)
                {
                    LudoAI.Instance?.TakeAITurn(CurrentPlayerColor, rollValue, currentLegalTokens);
                }
            }
        }

        private IEnumerator AutoMoveSingleTokenDelayed(Token token, float delay)
        {
            GameManager.Instance?.SetGameState(GameState.SelectingToken);
            yield return new WaitForSeconds(delay);
            OnTokenSelected(token);
        }

        public List<Token> GetLegalTokens(PlayerColor color, int rollValue)
        {
            List<Token> legal = new List<Token>();
            TokenManager tokMgr = TokenManager.Instance != null ? TokenManager.Instance : Object.FindFirstObjectByType<TokenManager>();
            List<Token> playerTokens = tokMgr != null ? tokMgr.GetTokensForPlayer(color) : new List<Token>();

            foreach (Token token in playerTokens)
            {
                if (token.state == TokenState.InBase)
                {
                    if (rollValue == 6) legal.Add(token);
                }
                else if (token.state == TokenState.OnTrack || token.state == TokenState.InHomeStretch)
                {
                    if (token.currentStep + rollValue <= BoardData.TOTAL_STEPS_TO_GOAL)
                    {
                        legal.Add(token);
                    }
                }
            }

            return legal;
        }

        private void HighlightLegalTokens(List<Token> tokens)
        {
            ClearHighlights();
            foreach (Token token in tokens)
            {
                token.SetHighlight(true);
            }
        }

        private void ClearHighlights()
        {
            foreach (PlayerColor col in activePlayers)
            {
                foreach (Token t in TokenManager.Instance.GetTokensForPlayer(col))
                {
                    t.SetHighlight(false);
                }
            }
        }

        public void OnTokenSelected(Token token)
        {
            if (GameManager.Instance?.CurrentState != GameState.SelectingToken && !IsCurrentPlayerAI) return;
            if (!currentLegalTokens.Contains(token)) return;

            ClearHighlights();
            StartCoroutine(ExecuteTokenMoveCoroutine(token));
        }

        private IEnumerator ExecuteTokenMoveCoroutine(Token token)
        {
            GameManager.Instance?.SetGameState(GameState.MovingToken);

            int targetStep = (token.state == TokenState.InBase) ? 0 : token.currentStep + currentRollValue;
            yield return StartCoroutine(token.MoveToStepCoroutine(targetStep));

            TokenManager.Instance?.UpdateAllStackingOffsets();

            // Check capture
            bool captured = TokenManager.Instance.CheckAndExecuteCapture(token, out Token capturedToken);

            // Check win condition
            if (TokenManager.Instance.CheckHasPlayerWon(CurrentPlayerColor))
            {
                GameManager.Instance?.HandlePlayerVictory(CurrentPlayerColor);
                yield break;
            }

            // Extra turn rules: rolling a 6 OR performing a capture grants another turn!
            bool grantsExtraTurn = (currentRollValue == 6) || captured;

            if (grantsExtraTurn)
            {
                string extraMsg = captured ? "Capture! Bonus Turn!" : "Rolled 6! Bonus Turn!";
                UI.UIManager.Instance?.ShowStatusMessage(extraMsg);
                yield return new WaitForSeconds(0.8f);
                StartTurn();
            }
            else
            {
                yield return new WaitForSeconds(0.4f);
                AdvanceToNextPlayer();
            }
        }

        private IEnumerator AdvanceTurnDelayed(float delay)
        {
            yield return new WaitForSeconds(delay);
            AdvanceToNextPlayer();
        }

        public void AdvanceToNextPlayer()
        {
            currentTurnIndex = (currentTurnIndex + 1) % activePlayers.Count;
            StartTurn();
        }
    }
}
