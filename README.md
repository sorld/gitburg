# Gitburg

Turn the history of a local Git repository into a city you can rotate and replay. No account, server or package install.

![A Gitburg city rendered from the synthetic demo history](preview.png)

## First city

Open `index.html` to explore a fictional project. To use your own history, run these commands from this folder with Python 3.9+ and Git on your PATH.

```sh
python3 gitburg.py /path/to/your/repository
python3 gitburg.py . --anonymous --limit 250 -o sample.html
```

On Windows use `py -3` in place of `python3`. Open the generated HTML file in a browser. The default name is `gitburg-report.html`. Existing files are never overwritten.

- Drag to rotate. Use the arrow keys after focusing the canvas.
- Choose a language group to highlight its buildings. Tap a roof to inspect the path.
- Scrub through commits or press Play. Save PNG renders the current view at 1920 x 1200.

## What the city measures

A building represents one historical path. Height grows with the number of commits touching it, relative to the busiest path in the selected history. Colors group file extensions. Lots stay fixed when you rewind.

Gitburg reads the last 1,000 non-merge commits reachable from HEAD by default. Change the limit with `-n 1` through `-n 10000`. It keeps up to 196 most frequently touched paths. Deletions count as changes and renamed paths are separate buildings. Dates are commit dates in UTC and can go backwards on merged branches. Large histories use memory proportional to the path list returned by Git.

## Sharing

Everything runs locally. A regular report contains the repository name, selected paths, dates and change patterns. The anonymous option removes names but keeps common extensions, dates and activity. Review the report before sharing. Neither mode includes source, messages, author names or email addresses.

## Development

- `gitburg.py` reads NUL-delimited Git output, indexes paths and embeds the viewer in a standalone document.
- `city.js` handles layout, orthographic projection and face picking. `app.js` manages timeline state and browser controls.
- `index.html` and `style.css` are shared by the demo and the standalone viewer.

Run the integration tests with Python and the renderer tests with Node.js 18+.

```sh
python3 -m unittest -v
node --test test-city.js
```
