# Scorchline recorded sound sources

The game combines these licensed recordings with original Web Audio synthesis. These are not sound assets from Command & Conquer or recordings of our own actors. The downloadable public preview encodings were used; the manifest records source hashes and modifications.

- **Tank Shots** — qubodup. https://freesound.org/people/qubodup/sounds/239135/ . CC0 1.0: https://creativecommons.org/publicdomain/zero/1.0/ . Source description identifies US government tank firing footage. Derived: `cannon-a.wav`, `cannon-b.wav`; separated, shortened, mono resampled, DC removed, normalized, enveloped.
- **Tank Engine Loop.flac** — qubodup. https://freesound.org/people/qubodup/sounds/200303/ . The page's formal license badge is **CC BY 4.0**, used conservatively despite CC0 wording in its description. License: https://creativecommons.org/licenses/by/4.0/ . Derived: `diesel-loop.wav`; mono resampled, DC removed, normalized, crossfaded into a loop. Playback pitch/filter vary with vehicle load and faction.
- **2 High Quality Explosions** — **Michel Baradari** (apollo-music.de), submitted by qubodup to OpenGameArt. https://opengameart.org/content/2-high-quality-explosions . **CC BY 3.0**: https://creativecommons.org/licenses/by/3.0/ . Derived from `exp.mp3`: `blast-a.wav`, `blast-b.wav`; separated, mono resampled, DC removed, normalized and faded.

Attribution, source and license links must remain with redistributed builds. No endorsement by the source authors is implied. Recorded cannon sources already contain peak saturation; normalization prevents new file clipping and does not restore information missing from the recording.

## 12.3 recordings
- `rifle-shot.wav`: **Light Machine Gun**, KuraiWolf, https://opengameart.org/content/light-machine-gun — CC BY 4.0, https://creativecommons.org/licenses/by/4.0/. Source `lmg_fire01.mp3`; trimmed, converted to mono PCM24k, normalized, faded.
- `armor-plate.wav`, `mechanical-thud.wav`: **Metal Impact Sounds**, Brian MacIntosh (BMacZero), https://opengameart.org/content/metal-impact-sounds — CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/. Sources `bong1.wav`, `thud2.wav`; mono conversion, trimming, normalization, fades.
- `rotor-loop.wav`: **Helicopter Rotor Loop.flac**, Iwan “qubodup” Gabovitch, https://freesound.org/people/qubodup/sounds/187681/ — CC0 1.0. Licensed public HQ preview; mono conversion, normalization and 100ms overlap loop.
- Crew speech is generated at runtime by available browser/device voices; it is not actor-recorded dialogue. Original role-specific lines have EN/UK/RU subtitles. No voice cloning.
