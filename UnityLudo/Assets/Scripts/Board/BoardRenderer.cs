using UnityEngine;
using LudoGame.Core;

namespace LudoGame.Board
{
    public class BoardRenderer : MonoBehaviour
    {
        public static BoardRenderer Instance { get; private set; }

        [Header("Colors")]
        public Color redColor = new Color(0.92f, 0.25f, 0.25f);
        public Color greenColor = new Color(0.22f, 0.78f, 0.35f);
        public Color yellowColor = new Color(0.98f, 0.76f, 0.15f);
        public Color blueColor = new Color(0.25f, 0.55f, 0.95f);
        public Color boardBgColor = new Color(0.95f, 0.95f, 0.96f);
        public Color pathCellColor = Color.white;
        public Color safeCellColor = new Color(0.88f, 0.92f, 0.98f);
        public Color borderColor = new Color(0.2f, 0.2f, 0.25f);

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
        }

        public void GenerateBoardVisuals()
        {
            // Clear existing visuals
            foreach (Transform child in transform)
            {
                DestroyImmediate(child.gameObject);
            }

            BoardData bd = BoardData.Instance;
            if (bd == null) return;

            // 1. Create main board background tile
            GameObject bgObj = new GameObject("BoardBackground");
            bgObj.transform.SetParent(transform, false);
            SpriteRenderer bgSr = bgObj.AddComponent<SpriteRenderer>();
            bgSr.sprite = CreateSquareSprite();
            bgSr.color = boardBgColor;
            bgSr.sortingOrder = 0;
            bgObj.transform.localScale = new Vector3(15f * bd.cellSize + 0.3f, 15f * bd.cellSize + 0.3f, 1f);

            // 2. Render 15x15 Cells
            for (int x = 0; x < 15; x++)
            {
                for (int y = 0; y < 15; y++)
                {
                    Vector2Int gridPos = new Vector2Int(x, y);
                    Vector3 worldPos = bd.GridToWorldPosition(gridPos);
                    Color cellColor = GetCellColor(x, y);

                    GameObject cellObj = new GameObject($"Cell_{x}_{y}");
                    cellObj.transform.SetParent(transform, false);
                    cellObj.transform.position = worldPos;
                    cellObj.transform.localScale = new Vector3(bd.cellSize * 0.92f, bd.cellSize * 0.92f, 1f);

                    SpriteRenderer sr = cellObj.AddComponent<SpriteRenderer>();
                    sr.sprite = CreateSquareSprite();
                    sr.color = cellColor;
                    sr.sortingOrder = 1;

                    // Add star overlay on safe star cells
                    if (IsStarCell(x, y))
                    {
                        GameObject starObj = new GameObject("StarIcon");
                        starObj.transform.SetParent(cellObj.transform, false);
                        starObj.transform.localScale = Vector3.one * 0.5f;
                        SpriteRenderer starSr = starObj.AddComponent<SpriteRenderer>();
                        starSr.sprite = CreateStarSprite();
                        starSr.color = new Color(0.95f, 0.8f, 0.1f);
                        starSr.sortingOrder = 2;
                    }
                }
            }

            // 3. Render 4 Colored Home Base Panels
            CreateBasePanel(PlayerColor.Red, new Vector2Int(0, 9), redColor, bd);
            CreateBasePanel(PlayerColor.Green, new Vector2Int(9, 9), greenColor, bd);
            CreateBasePanel(PlayerColor.Yellow, new Vector2Int(9, 0), yellowColor, bd);
            CreateBasePanel(PlayerColor.Blue, new Vector2Int(0, 0), blueColor, bd);

            // 4. Render Center Triangle Goal Area
            CreateCenterGoal(bd);
        }

        private void CreateBasePanel(PlayerColor color, Vector2Int cornerGrid, Color baseColor, BoardData bd)
        {
            Vector3 centerPos = bd.GridToWorldPosition(new Vector2Int(cornerGrid.x + 2, cornerGrid.y + 2)) + new Vector3(bd.cellSize * 0.5f, bd.cellSize * 0.5f, 0);

            // Outer Colored Base
            GameObject baseObj = new GameObject($"Base_{color}");
            baseObj.transform.SetParent(transform, false);
            baseObj.transform.position = centerPos;
            baseObj.transform.localScale = new Vector3(6f * bd.cellSize, 6f * bd.cellSize, 1f);
            SpriteRenderer sr = baseObj.AddComponent<SpriteRenderer>();
            sr.sprite = CreateSquareSprite();
            sr.color = baseColor;
            sr.sortingOrder = 3;

            // Inner White Box
            GameObject innerObj = new GameObject($"BaseInner_{color}");
            innerObj.transform.SetParent(transform, false);
            innerObj.transform.position = centerPos;
            innerObj.transform.localScale = new Vector3(4f * bd.cellSize, 4f * bd.cellSize, 1f);
            SpriteRenderer innerSr = innerObj.AddComponent<SpriteRenderer>();
            innerSr.sprite = CreateSquareSprite();
            innerSr.color = Color.white;
            innerSr.sortingOrder = 4;
        }

        private void CreateCenterGoal(BoardData bd)
        {
            Vector3 centerPos = bd.GridToWorldPosition(new Vector2Int(7, 7));

            GameObject goalObj = new GameObject("CenterGoal");
            goalObj.transform.SetParent(transform, false);
            goalObj.transform.position = centerPos;
            goalObj.transform.localScale = new Vector3(3f * bd.cellSize, 3f * bd.cellSize, 1f);
            SpriteRenderer sr = goalObj.AddComponent<SpriteRenderer>();
            sr.sprite = CreateSquareSprite();
            sr.color = new Color(0.98f, 0.95f, 0.85f);
            sr.sortingOrder = 3;
        }

        private Color GetCellColor(int x, int y)
        {
            // Base area fill
            if ((x < 6 && y > 8) || (x > 8 && y > 8) || (x > 8 && y < 6) || (x < 6 && y < 6))
            {
                return new Color(0.9f, 0.9f, 0.92f);
            }

            // Red home stretch & start cell
            if (x == 7 && y >= 9 && y <= 13) return redColor;
            if (x == 6 && y == 13) return redColor;

            // Green home stretch & start cell
            if (y == 7 && x >= 1 && x <= 5) return greenColor;
            if (x == 1 && y == 6) return greenColor;

            // Yellow home stretch & start cell
            if (x == 7 && y >= 1 && y <= 5) return yellowColor;
            if (x == 8 && y == 1) return yellowColor;

            // Blue home stretch & start cell
            if (y == 7 && x >= 9 && x <= 13) return blueColor;
            if (x == 13 && y == 8) return blueColor;

            // Safe star cells
            if (IsStarCell(x, y)) return safeCellColor;

            // Default path cell
            return pathCellColor;
        }

        private bool IsStarCell(int x, int y)
        {
            return (x == 2 && y == 8) || (x == 6 && y == 2) || (x == 12 && y == 6) || (x == 8 && y == 12);
        }

        private Sprite CreateSquareSprite()
        {
            Texture2D tex = new Texture2D(32, 32);
            Color[] colors = new Color[32 * 32];
            for (int i = 0; i < colors.Length; i++) colors[i] = Color.white;
            tex.SetPixels(colors);
            tex.Apply();
            return Sprite.Create(tex, new Rect(0, 0, 32, 32), new Vector2(0.5f, 0.5f), 32f);
        }

        private Sprite CreateStarSprite()
        {
            int size = 32;
            Texture2D tex = new Texture2D(size, size);
            Color[] colors = new Color[size * size];
            Vector2 center = new Vector2(size / 2f, size / 2f);

            for (int y = 0; y < size; y++)
            {
                for (int x = 0; x < size; x++)
                {
                    float dist = Vector2.Distance(new Vector2(x, y), center);
                    colors[y * size + x] = (dist < size * 0.4f) ? Color.white : Color.clear;
                }
            }
            tex.SetPixels(colors);
            tex.Apply();
            return Sprite.Create(tex, new Rect(0, 0, size, size), new Vector2(0.5f, 0.5f), size);
        }
    }
}
