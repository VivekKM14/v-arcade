using System;

namespace LudoGame.Core
{
    public interface IMonetizationService
    {
        bool IsAdReady { get; }
        void ShowRewardedAd(Action onSuccess, Action onFailure);
        void ShowInterstitialAd();
        void AwardCoins(int amount);
        int GetCoins();
    }

    public class MonetizationService : IMonetizationService
    {
        public static MonetizationService Instance { get; } = new MonetizationService();

        private int coins = 100;

        public bool IsAdReady => false; // Ready for Admob / Unity Ads integration

        public void ShowRewardedAd(Action onSuccess, Action onFailure)
        {
            // Future AdMob / Unity Ads integration
            onSuccess?.Invoke();
        }

        public void ShowInterstitialAd()
        {
            // Future interstitial ad trigger
        }

        public void AwardCoins(int amount)
        {
            coins += amount;
        }

        public int GetCoins() => coins;
    }
}
