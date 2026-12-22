using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.UI;
using LudoGame.Core;
using LudoGame.Audio;

namespace LudoGame.Dice
{
    public class Dice : MonoBehaviour
    {
        public static Dice Instance { get; private set; }

        public event Action<int> OnDiceRolled;

        [Header("UI / Visual Components")]
        public Image diceImage;
        public Button diceButton;
        public Transform diceTransform;
        public Sprite[] diceFaceSprites; // 6 sprites for dots 1..6

        private bool isRolling = false;
        private bool isEnabledForRoll = false;
        private int currentDiceValue = 1;

        public bool IsRolling => isRolling;
        public int CurrentValue => currentDiceValue;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;

            if (diceButton != null)
            {
                diceButton.onClick.AddListener(OnDiceClicked);
            }
        }

        public void SetRollEnabled(bool enabled)
        {
            isEnabledForRoll = enabled;
            if (diceButton != null)
            {
                diceButton.interactable = enabled;
            }
        }

        public void OnDiceClicked()
        {
            if (!isEnabledForRoll || isRolling) return;
            RollDice();
        }

        public void RollDice()
        {
            if (isRolling) return;
            StartCoroutine(RollDiceCoroutine());
        }

        private IEnumerator RollDiceCoroutine()
        {
            isRolling = true;
            SetRollEnabled(false);

            AudioManager.Instance?.PlayDiceRoll();
            HapticFeedback.LightVibrate();

            float duration = 0.5f;
            float elapsed = 0f;
            int tempVal = 1;

            Vector3 origScale = diceTransform != null ? diceTransform.localScale : Vector3.one;

            while (elapsed < duration)
            {
                elapsed += Time.deltaTime;
                tempVal = UnityEngine.Random.Range(1, 7);

                if (diceImage != null && diceFaceSprites != null && diceFaceSprites.Length >= 6)
                {
                    diceImage.sprite = diceFaceSprites[tempVal - 1];
                }

                // Shake / Bounce effect
                if (diceTransform != null)
                {
                    float angle = UnityEngine.Random.Range(-25f, 25f);
                    float scalePulse = 1f + 0.2f * Mathf.Sin(elapsed / duration * Mathf.PI * 4f);
                    diceTransform.localRotation = Quaternion.Euler(0, 0, angle);
                    diceTransform.localScale = origScale * scalePulse;
                }

                yield return new WaitForSeconds(0.05f);
            }

            // Final randomized result
            currentDiceValue = UnityEngine.Random.Range(1, 7);

            if (diceImage != null && diceFaceSprites != null && diceFaceSprites.Length >= 6)
            {
                diceImage.sprite = diceFaceSprites[currentDiceValue - 1];
            }

            if (diceTransform != null)
            {
                diceTransform.localRotation = Quaternion.identity;
                diceTransform.localScale = origScale;
            }

            isRolling = false;

            OnDiceRolled?.Invoke(currentDiceValue);
        }

        public Sprite CreateFaceSprite(int value)
        {
            int size = 64;
            Texture2D tex = new Texture2D(size, size);
            Color[] colors = new Color[size * size];

            // White rounded dice background with border
            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    bool isBorder = (x < 3 || x >= size - 3 || y < 3 || y >= size - 3);
                    colors[y * size + x] = isBorder ? new Color(0.2f, 0.2f, 0.25f) : Color.white;
                }
            }

            // Draw Dots
            List<Vector2Int> dots = GetDotPositions(value, size);
            foreach (Vector2Int dot in dots)
            {
                int r = 4;
                for (int dy = -r; dy <= r; dy++)
                {
                    for (int dx = -r; dx <= r; dx++)
                    {
                        if (dx * dx + dy * dy <= r * r)
                        {
                            int px = dot.x + dx;
                            int py = dot.y + dy;
                            if (px >= 0 && px < size && py >= 0 && py < size)
                            {
                                colors[py * size + px] = new Color(0.15f, 0.15f, 0.2f);
                            }
                        }
                    }
                }
            }

            tex.SetPixels(colors);
            tex.Apply();
            return Sprite.Create(tex, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f), size);
        }

        private List<Vector2Int> GetDotPositions(int val, int size)
        {
            List<Vector2Int> list = new List<Vector2Int>();
            int c = size / 2;
            int l = size / 4;
            int r = size * 3 / 4;

            if (val == 1) { list.Add(new Vector2Int(c, c)); }
            else if (val == 2) { list.Add(new Vector2Int(l, l)); list.Add(new Vector2Int(r, r)); }
            else if (val == 3) { list.Add(new Vector2Int(l, l)); list.Add(new Vector2Int(c, c)); list.Add(new Vector2Int(r, r)); }
            else if (val == 4) { list.Add(new Vector2Int(l, l)); list.Add(new Vector2Int(r, l)); list.Add(new Vector2Int(l, r)); list.Add(new Vector2Int(r, r)); }
            else if (val == 5) { list.Add(new Vector2Int(l, l)); list.Add(new Vector2Int(r, l)); list.Add(new Vector2Int(c, c)); list.Add(new Vector2Int(l, r)); list.Add(new Vector2Int(r, r)); }
            else if (val == 6) { list.Add(new Vector2Int(l, l)); list.Add(new Vector2Int(r, l)); list.Add(new Vector2Int(l, c)); list.Add(new Vector2Int(r, c)); list.Add(new Vector2Int(l, r)); list.Add(new Vector2Int(r, r)); }
            return list;
        }
    }
}
