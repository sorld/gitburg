# Gitburg

Turn the history of a local Git repository into a city you can rotate and replay. No account, server or package install.

![Gitburg in daylight with 144 files, two islands and the history timeline](preview.png)

[View the same city at night](night.png)

## First city

Open `index.html` to explore a fictional project. To use your own history, run these commands from this folder with Python 3.9+ and Git on your PATH.

```sh
python3 gitburg.py /path/to/your/repository
python3 gitburg.py . --anonymous --limit 250 -o sample.html
```

On Windows use `py -3` in place of `python3`. Open the generated HTML file in a browser. The default name is `gitburg-report.html`. Existing files are never overwritten.

- Drag sideways to orbit, vertically to tilt. Hold Shift while dragging to pan. Use the wheel to zoom around the pointer or use the + and - controls. Arrow keys work when the canvas has focus.
- Switch between daylight and night with the moon or sun control. Reset returns to the original camera and clears the file filter.
- Choose a language group to highlight its buildings. Tap a roof or hover over a facade to inspect the path.
- Scrub through commits or press Play. Save PNG renders the current view at 1920 x 1200.

## What the city measures

A building represents one historical path. Height grows with the number of commits touching it, relative to the busiest path in the selected history. Roof colors and facade accents group file extensions. Lots stay fixed when you rewind. The bars above the timeline count touches to displayed paths in equal groups of commits, not calendar days.

The tallest buildings cluster around the center. Park space fills undeveloped lots. Larger repositories get a waterfront district across a channel. Bridges, street markings, trees and boats are scenery. The built-in example uses fictional activity, including intervals with more frequent file changes.

Gitburg reads the last 1,000 non-merge commits reachable from HEAD by default. Change the limit with `-n 1` through `-n 10000`. It keeps up to 196 most frequently touched paths. Deletions count as changes and renamed paths are separate buildings. Dates are commit dates in UTC and can go backwards on merged branches. Large histories use memory proportional to the path list returned by Git.

## Sharing

Everything runs locally. A regular report contains the repository name, selected paths, dates and change patterns. The anonymous option removes names but keeps common extensions, dates and activity. Review the report before sharing. Neither mode includes source, messages, author names or email addresses.

## Development

- `gitburg.py` reads NUL-delimited Git output, indexes paths and embeds the viewer in a standalone document.
- `city.js` lays out the lots and piers once in `plan`. The orthographic renderer uses those coordinates for both PNG output and interactive face picking. Camera bounds use the complete history to prevent zoom changes during playback.
- `app.js` manages the history histogram, filters, pointer controls and day/night lighting.
- `index.html` and `style.css` are shared by the demo and the standalone viewer.

Run the integration tests with Python and the renderer tests with Node.js 18+.

```sh
python3 -m unittest -v
node --test test-city.js
```
