using System.Collections.Generic;
using UnityEngine;
using LudoGame.Core;

namespace LudoGame.Board
{
    public class BoardData : MonoBehaviour
    {
        public static BoardData Instance { get; private set; }

        public const int TRACK_CELL_COUNT = 52;
        public const int TOTAL_STEPS_TO_GOAL = 56; // 0 to 50 on track + 5 home stretch steps + 1 goal step

        // Standard Safe Track Indices (0-based)
        public static readonly HashSet<int> SafeTrackIndices = new HashSet<int> { 0, 8, 13, 21, 26, 34, 39, 47 };

        // Grid coordinates (0..14, 0..14) for 52 outer track cells
        private Vector2Int[] outerTrackGrid = new Vector2Int[52]
        {
            // Red start to left arm top (0..4)
            new Vector2Int(6, 13), new Vector2Int(6, 12), new Vector2Int(6, 11), new Vector2Int(6, 10), new Vector2Int(6, 9),
            // Left arm top to end (5..10)
            new Vector2Int(5, 8), new Vector2Int(4, 8), new Vector2Int(3, 8), new Vector2Int(2, 8), new Vector2Int(1, 8), new Vector2Int(0, 8),
            // Left end turn (11, 12)
            new Vector2Int(0, 7), new Vector2Int(0, 6),
            // Green start & left arm bottom (13..17)
            new Vector2Int(1, 6), new Vector2Int(2, 6), new Vector2Int(3, 6), new Vector2Int(4, 6), new Vector2Int(5, 6),
            // Bottom arm left (18..23)
            new Vector2Int(6, 5), new Vector2Int(6, 4), new Vector2Int(6, 3), new Vector2Int(6, 2), new Vector2Int(6, 1), new Vector2Int(6, 0),
            // Bottom end turn (24, 25)
            new Vector2Int(7, 0), new Vector2Int(8, 0),
            // Yellow start & bottom arm right (26..30)
            new Vector2Int(8, 1), new Vector2Int(8, 2), new Vector2Int(8, 3), new Vector2Int(8, 4), new Vector2Int(8, 5),
            // Right arm bottom (31..36)
            new Vector2Int(9, 6), new Vector2Int(10, 6), new Vector2Int(11, 6), new Vector2Int(12, 6), new Vector2Int(13, 6), new Vector2Int(14, 6),
            // Right end turn (37, 38)
            new Vector2Int(14, 7), new Vector2Int(14, 8),
            // Blue start & right arm top (39..43)
            new Vector2Int(13, 8), new Vector2Int(12, 8), new Vector2Int(11, 8), new Vector2Int(10, 8), new Vector2Int(9, 8),
            // Top arm right (44..49)
            new Vector2Int(8, 9), new Vector2Int(8, 10), new Vector2Int(8, 11), new Vector2Int(8, 12), new Vector2Int(8, 13), new Vector2Int(8, 14),
            // Top end turn (50, 51)
            new Vector2Int(7, 14), new Vector2Int(6, 14)
        };

        // Home stretch grid coordinates for each player color
        private Dictionary<PlayerColor, Vector2Int[]> homeStretchGrid = new Dictionary<PlayerColor, Vector2Int[]>()
        {
            { PlayerColor.Red,    new Vector2Int[] { new Vector2Int(7, 13), new Vector2Int(7, 12), new Vector2Int(7, 11), new Vector2Int(7, 10), new Vector2Int(7, 9) } },
            { PlayerColor.Green,  new Vector2Int[] { new Vector2Int(1, 7),  new Vector2Int(2, 7),  new Vector2Int(3, 7),  new Vector2Int(4, 7),  new Vector2Int(5, 7) } },
            { PlayerColor.Yellow, new Vector2Int[] { new Vector2Int(7, 1),  new Vector2Int(7, 2),  new Vector2Int(7, 3),  new Vector2Int(7, 4),  new Vector2Int(7, 5) } },
            { PlayerColor.Blue,   new Vector2Int[] { new Vector2Int(13, 7), new Vector2Int(12, 7), new Vector2Int(11, 7), new Vector2Int(10, 7), new Vector2Int(9, 7) } }
        };

        // Base slot grid coordinates (4 per color)
        private Dictionary<PlayerColor, Vector2Int[]> baseGrid = new Dictionary<PlayerColor, Vector2Int[]>()
        {
            { PlayerColor.Red,    new Vector2Int[] { new Vector2Int(2, 12), new Vector2Int(3, 12), new Vector2Int(2, 11), new Vector2Int(3, 11) } },
            { PlayerColor.Green,  new Vector2Int[] { new Vector2Int(11, 12), new Vector2Int(12, 12), new Vector2Int(11, 11), new Vector2Int(12, 11) } },
            { PlayerColor.Yellow, new Vector2Int[] { new Vector2Int(11, 3),  new Vector2Int(12, 3),  new Vector2Int(11, 2),  new Vector2Int(12, 2) } },
            { PlayerColor.Blue,   new Vector2Int[] { new Vector2Int(2, 3),   new Vector2Int(3, 3),   new Vector2Int(2, 2),   new Vector2Int(3, 2) } }
        };

        // Center goal
        private Vector2Int goalGrid = new Vector2Int(7, 7);

        // Player starting track index (where token enters board on rolling a 6)
        public static readonly Dictionary<PlayerColor, int> StartTrackIndex = new Dictionary<PlayerColor, int>()
        {
            { PlayerColor.Red, 0 },
            { PlayerColor.Green, 13 },
            { PlayerColor.Yellow, 26 },
            { PlayerColor.Blue, 39 }
        };

        // Track index preceding home entry
        public static readonly Dictionary<PlayerColor, int> HomeEntryIndex = new Dictionary<PlayerColor, int>()
        {
            { PlayerColor.Red, 51 },
            { PlayerColor.Green, 11 },
            { PlayerColor.Yellow, 24 },
            { PlayerColor.Blue, 37 }
        };

        [Header("Board Scale Settings")]
        public float cellSize = 0.65f;
        public Vector3 boardCenterOffset = Vector3.zero;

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

        public Vector3 GridToWorldPosition(Vector2Int gridPos)
        {
            float x = (gridPos.x - 7f) * cellSize + boardCenterOffset.x;
            float y = (gridPos.y - 7f) * cellSize + boardCenterOffset.y;
            return new Vector3(x, y, 0f);
        }

        public Vector3 GetBasePosition(PlayerColor color, int slotIndex)
        {
            Vector2Int gridPos = baseGrid[color][slotIndex % 4];
            return GridToWorldPosition(gridPos);
        }

        public Vector3 GetStepWorldPosition(PlayerColor color, int step)
        {
            if (step < 0) return GetBasePosition(color, 0); // Base position

            if (step >= 0 && step <= 50)
            {
                int trackIdx = (StartTrackIndex[color] + step) % TRACK_CELL_COUNT;
                return GridToWorldPosition(outerTrackGrid[trackIdx]);
            }
            else if (step > 50 && step < TOTAL_STEPS_TO_GOAL)
            {
                int homeIdx = step - 51;
                return GridToWorldPosition(homeStretchGrid[color][homeIdx]);
            }
            else
            {
                return GridToWorldPosition(goalGrid);
            }
        }

        public int GetTrackIndexForStep(PlayerColor color, int step)
        {
            if (step < 0 || step > 50) return -1;
            return (StartTrackIndex[color] + step) % TRACK_CELL_COUNT;
        }

        public bool IsSafeCell(PlayerColor color, int step)
        {
            if (step < 0 || step > 50) return true; // Base & Home Stretch are safe
            int trackIdx = GetTrackIndexForStep(color, step);
            return SafeTrackIndices.Contains(trackIdx);
        }
    }
}
