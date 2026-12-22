using UnityEngine;
using LudoGame.Save;

namespace LudoGame.Audio
{
    public static class HapticFeedback
    {
        public static void LightVibrate()
        {
            if (!SaveSystem.VibrationEnabled) return;
            #if UNITY_ANDROID || UNITY_IOS
            Handheld.Vibrate();
            #endif
        }

        public static void HeavyVibrate()
        {
            if (!SaveSystem.VibrationEnabled) return;
            #if UNITY_ANDROID || UNITY_IOS
            Handheld.Vibrate();
            #endif
        }
    }
}
