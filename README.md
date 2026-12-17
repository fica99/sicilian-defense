# The Sicilian Defense in 56 Seconds

**[Play it online](https://ficarolls.github.io/sicilian-defense/)**

To play it offline, open [dist/index.html](dist/index.html) in a browser and select **Start Lesson**. The file includes all fonts, models, and scripts. If WebGL 2 is unavailable, the board switches to 2D.

- Drag the board to rotate it. Pinch, scroll, or use the zoom buttons to change the view.
- Select a piece to pause the lesson and see what it does. Select **Resume** to keep watching.
- Use the left and right arrow keys to change chapters. When the 3D board has focus, the arrows rotate it instead. Switch to 2D to select squares with the keyboard.
- Compare the Najdorf and Dragon in **Variations**. In **Quiz**, choose a move or select a square. If you let the lesson play, it reveals the answer at 0:54.

The lesson uses chess.js to validate moves. See [Chess.com’s guide to the Sicilian Defense](https://www.chess.com/openings/Sicilian-Defense) for more variations.

## Build and Test

Install Node.js and Google Chrome, then run these commands from the repository root:

```powershell
npm ci
npm run build
npm test
```

- `src/index.html`, `src/style.css`, `src/app.js`: interface, timing, and controls.
- `src/lesson.js`: lesson text and chess positions.
- `src/models.js`, `src/board.js`: pieces, board, and camera.
- `src/card.jpg`: the cover that X shows for the link. The `twitter:player` tags in `src/index.html` let X open the lesson in a square frame inside a post; `.card` in `src/style.css` is the layout for that frame.
- `tools/build.mjs`: standalone HTML build.
- `.github/workflows/pages.yml`: publishes the site after each push to `main`.
- `tools/check.mjs`: interface, accessibility, offline playback, and timing checks.
