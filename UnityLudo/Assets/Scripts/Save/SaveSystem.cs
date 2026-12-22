using UnityEngine;

namespace LudoGame.Save
{
    public static class SaveSystem
    {
        private const string KEY_SOUND = "Ludo_SoundEnabled";
        private const string KEY_MUSIC = "Ludo_MusicEnabled";
        private const string KEY_VIBRATION = "Ludo_VibrationEnabled";
        private const string KEY_GAMES_PLAYED = "Ludo_GamesPlayed";
        private const string KEY_GAMES_WON = "Ludo_GamesWon";

        public static bool SoundEnabled
        {
            get => PlayerPrefs.GetInt(KEY_SOUND, 1) == 1;
            set
            {
                PlayerPrefs.SetInt(KEY_SOUND, value ? 1 : 0);
                PlayerPrefs.Save();
            }
        }

        public static bool MusicEnabled
        {
            get => PlayerPrefs.GetInt(KEY_MUSIC, 1) == 1;
            set
            {
                PlayerPrefs.SetInt(KEY_MUSIC, value ? 1 : 0);
                PlayerPrefs.Save();
            }
        }

        public static bool VibrationEnabled
        {
            get => PlayerPrefs.GetInt(KEY_VIBRATION, 1) == 1;
            set
            {
                PlayerPrefs.SetInt(KEY_VIBRATION, value ? 1 : 0);
                PlayerPrefs.Save();
            }
        }

        public static int GamesPlayed
        {
            get => PlayerPrefs.GetInt(KEY_GAMES_PLAYED, 0);
            set
            {
                PlayerPrefs.SetInt(KEY_GAMES_PLAYED, value);
                PlayerPrefs.Save();
            }
        }

        public static int GamesWon
        {
            get => PlayerPrefs.GetInt(KEY_GAMES_WON, 0);
            set
            {
                PlayerPrefs.SetInt(KEY_GAMES_WON, value);
                PlayerPrefs.Save();
            }
        }
    }
}
