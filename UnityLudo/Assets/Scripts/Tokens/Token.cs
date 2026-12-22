using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using LudoGame.Core;
using LudoGame.Board;
using LudoGame.Audio;
using LudoGame.Players;

namespace LudoGame.Tokens
{
    public class Token : MonoBehaviour
    {
        [Header("Token Properties")]
        public PlayerColor color;
        public int tokenId; // 0..3
        public TokenState state = TokenState.InBase;
        public int currentStep = -1; // -1 for base, 0..56 for track/goal

        [Header("Visual Components")]
        public SpriteRenderer tokenRenderer;
        public SpriteRenderer glowRenderer;
        public Transform visualHolder;

        private Vector3 targetPosition;
        private Vector3 stackOffset = Vector3.zero;
        private bool isHighlighted = false;
        private bool isMoving = false;
        private Coroutine pulseCoroutine;

        public bool IsMoving => isMoving;

        public void Initialize(PlayerColor color, int tokenId, Color visualColor)
        {
            this.color = color;
            this.tokenId = tokenId;
            this.state = TokenState.InBase;
            this.currentStep = -1;

            if (tokenRenderer != null)
            {
                tokenRenderer.color = visualColor;
            }

            SetHighlight(false);
            ResetToBasePosition();
        }

        public void ResetToBasePosition()
        {
            state = TokenState.InBase;
            currentStep = -1;
            stackOffset = Vector3.zero;
            BoardData bd = BoardData.Instance != null ? BoardData.Instance : Object.FindFirstObjectByType<BoardData>();
            if (bd != null)
            {
                targetPosition = bd.GetBasePosition(color, tokenId);
                transform.position = targetPosition;
            }
        }

        public void SetStackOffset(Vector3 offset)
        {
            stackOffset = offset;
            if (!isMoving)
            {
                transform.position = targetPosition + stackOffset;
            }
        }

        public void SetHighlight(bool enable)
        {
            isHighlighted = enable;
            if (glowRenderer != null)
            {
                glowRenderer.gameObject.SetActive(enable);
            }

            if (enable)
            {
                if (pulseCoroutine == null)
                {
                    pulseCoroutine = StartCoroutine(PulseAnimation());
                }
            }
            else
            {
                if (pulseCoroutine != null)
                {
                    StopCoroutine(pulseCoroutine);
                    pulseCoroutine = null;
                }
                if (visualHolder != null) visualHolder.localScale = Vector3.one;
            }
        }

        private IEnumerator PulseAnimation()
        {
            while (isHighlighted)
            {
                float t = 0f;
                while (t < 0.4f)
                {
                    t += Time.deltaTime;
                    float scale = 1f + 0.15f * Mathf.Sin(t / 0.4f * Mathf.PI);
                    if (visualHolder != null) visualHolder.localScale = Vector3.one * scale;
                    yield return null;
                }
            }
            if (visualHolder != null) visualHolder.localScale = Vector3.one;
        }

        public IEnumerator MoveToStepCoroutine(int targetStep)
        {
            isMoving = true;
            SetHighlight(false);

            List<int> stepsToTake = new List<int>();

            if (state == TokenState.InBase && targetStep == 0)
            {
                // Move out of base onto starting cell
                stepsToTake.Add(0);
                state = TokenState.OnTrack;
            }
            else
            {
                for (int s = currentStep + 1; s <= targetStep; s++)
                {
                    stepsToTake.Add(s);
                }
            }

            BoardData bd = BoardData.Instance;

            foreach (int step in stepsToTake)
            {
                currentStep = step;
                if (currentStep >= BoardData.TOTAL_STEPS_TO_GOAL)
                {
                    state = TokenState.Finished;
                }
                else if (currentStep > 50)
                {
                    state = TokenState.InHomeStretch;
                }

                Vector3 startPos = transform.position;
                Vector3 endPos = bd.GetStepWorldPosition(color, currentStep);
                targetPosition = endPos;

                float duration = 0.15f;
                float elapsed = 0f;

                AudioManager.Instance?.PlayTokenMove();

                while (elapsed < duration)
                {
                    elapsed += Time.deltaTime;
                    float progress = elapsed / duration;
                    // Add subtle bounce arc
                    float arc = Mathf.Sin(progress * Mathf.PI) * 0.25f;
                    Vector3 currentPos = Vector3.Lerp(startPos, endPos, progress);
                    currentPos.y += arc;

                    transform.position = currentPos;
                    yield return null;
                }

                transform.position = endPos + stackOffset;
                yield return new WaitForSeconds(0.04f);
            }

            if (state == TokenState.Finished)
            {
                AudioManager.Instance?.PlayHomeReach();
                HapticFeedback.HeavyVibrate();
                yield return StartCoroutine(CompletionBounce());
            }

            isMoving = false;
        }

        private IEnumerator CompletionBounce()
        {
            float t = 0f;
            Vector3 origScale = visualHolder != null ? visualHolder.localScale : Vector3.one;
            while (t < 0.3f)
            {
                t += Time.deltaTime;
                float scale = 1f + 0.3f * Mathf.Sin(t / 0.3f * Mathf.PI);
                if (visualHolder != null) visualHolder.localScale = origScale * scale;
                yield return null;
            }
            if (visualHolder != null) visualHolder.localScale = origScale;
        }

        private void OnMouseDown()
        {
            if (isHighlighted && !isMoving)
            {
                TurnManager.Instance?.OnTokenSelected(this);
            }
        }
    }
}
