namespace LudoGame.Core
{
    public enum PlayerColor
    {
        Red = 0,
        Green = 1,
        Yellow = 2,
        Blue = 3
    }

    public enum GameState
    {
        MainMenu,
        ModeSelection,
        PlayerSetup,
        TurnStart,
        DiceRolling,
        SelectingToken,
        MovingToken,
        ProcessingCapture,
        CheckingWin,
        GameOver,
        Paused
    }

    public enum GameMode
    {
        Local2P,
        Local4P,
        VsAI
    }

    public enum AIDifficulty
    {
        Easy,
        Normal,
        Hard
    }

    public enum TokenState
    {
        InBase,
        OnTrack,
        InHomeStretch,
        Finished
    }
}
