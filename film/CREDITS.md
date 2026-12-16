# Credits

- **Music**: "Sicilian Defense", made in [Suno](https://suno.com) by the author of the film. The track is not in this repository.
- **Tile clicks**: Casino Audio by [Kenney](https://kenney.nl) (CC0).
- **Pieces, slams**: 100 CC0 SFX by rubberduck, and "75 CC0 breaking / falling / hit sfx" by rubberduck, from [OpenGameArt](https://opengameart.org) (CC0).
- **Whooshes, bass hits, clicks, chimes**: [Pixabay](https://pixabay.com/sound-effects/) (Pixabay Content License).
- **Fonts**: Anybody and Archivo (SIL Open Font License).

# Make it again

    npm ci
    node film/capture.mjs                                 # films the real lesson
    node film/film.mjs film/out/picture.mp4 48            # renders the picture
    python film/sound.py <folder with sounds> film/out/sound.wav
    sh film/join.sh film/out/picture.mp4 film/out/sound.wav film/out/sicilian-defense.mp4
