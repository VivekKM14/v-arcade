using UnityEngine;
using LudoGame.Save;

namespace LudoGame.Audio
{
    public class AudioManager : MonoBehaviour
    {
        public static AudioManager Instance { get; private set; }

        private AudioSource sfxSource;
        private AudioSource musicSource;

        private AudioClip diceRollClip;
        private AudioClip tokenMoveClip;
        private AudioClip captureClip;
        private AudioClip homeReachClip;
        private AudioClip victoryClip;
        private AudioClip clickClip;

        private void Awake()
        {
            if (Instance != null && Instance != this)
            {
                Destroy(gameObject);
                return;
            }
            Instance = this;
            DontDestroyOnLoad(gameObject);

            sfxSource = gameObject.AddComponent<AudioSource>();
            musicSource = gameObject.AddComponent<AudioSource>();
            musicSource.loop = true;

            GenerateProceduralAudioClips();
        }

        private void GenerateProceduralAudioClips()
        {
            AudioClip customDice = Resources.Load<AudioClip>("Audio/dice-roll");
            diceRollClip = customDice != null ? customDice : CreateDiceRollSound();
            tokenMoveClip = CreatePopSound(440f, 0.08f);
            captureClip = CreateCaptureSound();
            homeReachClip = CreateHomeChimeSound();
            victoryClip = CreateVictoryFanfareSound();
            clickClip = CreatePopSound(800f, 0.04f);
        }

        private AudioClip CreatePopSound(float freq, float duration)
        {
            int sampleRate = 44100;
            int samples = Mathf.RoundToInt(sampleRate * duration);
            float[] data = new float[samples];
            for (int i = 0; i < samples; i++)
            {
                float t = (float)i / sampleRate;
                float env = 1f - (t / duration);
                float f = freq + (100f * (1f - (t / duration)));
                data[i] = Mathf.Sin(2 * Mathf.PI * f * t) * env * 0.5f;
            }
            AudioClip clip = AudioClip.Create("Pop", samples, 1, sampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private AudioClip CreateDiceRollSound()
        {
            int sampleRate = 44100;
            float duration = 0.35f;
            int samples = Mathf.RoundToInt(sampleRate * duration);
            float[] data = new float[samples];
            System.Random rand = new System.Random(42);
            for (int i = 0; i < samples; i++)
            {
                float t = (float)i / sampleRate;
                float noise = ((float)rand.NextDouble() * 2f - 1f) * 0.3f;
                float envelope = Mathf.Sin(t / duration * Mathf.PI);
                data[i] = noise * envelope;
            }
            AudioClip clip = AudioClip.Create("DiceRoll", samples, 1, sampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private AudioClip CreateCaptureSound()
        {
            int sampleRate = 44100;
            float duration = 0.25f;
            int samples = Mathf.RoundToInt(sampleRate * duration);
            float[] data = new float[samples];
            for (int i = 0; i < samples; i++)
            {
                float t = (float)i / sampleRate;
                float freq = 600f - (400f * (t / duration));
                float env = 1f - (t / duration);
                data[i] = Mathf.Sin(2 * Mathf.PI * freq * t) * env * 0.6f;
            }
            AudioClip clip = AudioClip.Create("Capture", samples, 1, sampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private AudioClip CreateHomeChimeSound()
        {
            int sampleRate = 44100;
            float duration = 0.4f;
            int samples = Mathf.RoundToInt(sampleRate * duration);
            float[] data = new float[samples];
            for (int i = 0; i < samples; i++)
            {
                float t = (float)i / sampleRate;
                float f1 = 523.25f; // C5
                float f2 = 659.25f; // E5
                float f3 = 783.99f; // G5
                float env = Mathf.PingPong(t * 2f, 1f) * (1f - t / duration);
                data[i] = (Mathf.Sin(2 * Mathf.PI * f1 * t) + Mathf.Sin(2 * Mathf.PI * f2 * t) + Mathf.Sin(2 * Mathf.PI * f3 * t)) / 3f * env * 0.7f;
            }
            AudioClip clip = AudioClip.Create("HomeChime", samples, 1, sampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private AudioClip CreateVictoryFanfareSound()
        {
            int sampleRate = 44100;
            float duration = 0.8f;
            int samples = Mathf.RoundToInt(sampleRate * duration);
            float[] data = new float[samples];
            for (int i = 0; i < samples; i++)
            {
                float t = (float)i / sampleRate;
                float freq = 440f;
                if (t > 0.2f && t <= 0.4f) freq = 554.37f;
                else if (t > 0.4f && t <= 0.6f) freq = 659.25f;
                else if (t > 0.6f) freq = 880f;

                float env = 1f - (t % 0.2f) / 0.2f;
                data[i] = Mathf.Sin(2 * Mathf.PI * freq * t) * env * 0.6f;
            }
            AudioClip clip = AudioClip.Create("Victory", samples, 1, sampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        public void PlayClick() => PlaySFX(clickClip);
        public void PlayDiceRoll() => PlaySFX(diceRollClip);
        public void PlayTokenMove() => PlaySFX(tokenMoveClip);
        public void PlayCapture() => PlaySFX(captureClip);
        public void PlayHomeReach() => PlaySFX(homeReachClip);
        public void PlayVictory() => PlaySFX(victoryClip);

        private void PlaySFX(AudioClip clip)
        {
            if (clip != null && SaveSystem.SoundEnabled)
            {
                sfxSource.PlayOneShot(clip);
            }
        }
    }
}
