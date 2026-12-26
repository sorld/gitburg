"""Строит автономный отчет об истории Git. Нужны Python 3.9+ и Git."""

import argparse
import collections
import datetime as dt
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parent
LIMIT = 196


def history(repo, limit):
    """Читаем пути с нулевым разделителем. В именах допустимы даже переводы строк."""
    args = ["git", "-C", str(repo), "log", "--no-merges", "--no-renames",
            "--no-ext-diff", "--no-show-signature", "--format=%x00%ct",
            "--name-only", "-z", f"-n{limit}", "HEAD", "--"]
    raw = subprocess.check_output(args, stderr=subprocess.PIPE)
    # Две нулевые позиции разделяют коммиты. Первый заголовок имеет один ноль.
    records = []
    for record in raw.lstrip(b"\0").split(b"\0\0"):
        stamp, _, names = record.partition(b"\0")
        if not stamp:
            continue
        date = dt.datetime.fromtimestamp(int(stamp), dt.timezone.utc).date()
        if names.startswith(b"\n"):
            names = names[1:]
        paths = [p.decode("utf-8", "replace") for p in names.split(b"\0") if p]
        records.append((date.isoformat(), list(dict.fromkeys(paths))))
    return records[::-1]


def dataset(records, name, anonymous=False):
    """Один индекс соответствует одному пути на всей шкале времени."""
    counts = collections.Counter(p for _, files in records for p in files)
    if not counts:
        raise ValueError("Нет изменений файлов. Проверьте путь и диапазон коммитов.")
    selected = {p: i for i, (p, _) in enumerate(counts.most_common(LIMIT))}
    names = list(selected)
    if anonymous:
        # Не сохраняем неизвестные расширения, которые могут содержать имена.
        known = {".js", ".ts", ".jsx", ".tsx", ".py", ".go", ".rs", ".php", ".java",
                 ".css", ".html", ".json", ".yml", ".md", ".cpp", ".cs", ".sh", ".vue"}
        names = [f"file-{i+1:03}" + (ext if (ext := Path(p).suffix.lower()) in known else "")
                 for p, i in selected.items()]
    return {
        "name": "anonymous" if anonymous else name,
        "files": names,
        "total": len(counts),
        "commits": [[day, *(selected[p] for p in files if p in selected)]
                    for day, files in records],
    }


def render(data):
    """Вставляем данные как JSON, исключая закрытие тега script именем файла."""
    payload = json.dumps(data, ensure_ascii=True).replace("<", "\\u003c")
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    style = (ROOT / "style.css").read_text(encoding="utf-8")
    html = html.replace('<link rel="stylesheet" href="style.css">', f"<style>{style}</style>")
    for script in ("city.js", "app.js"):
        js = (ROOT / script).read_text(encoding="utf-8")
        html = html.replace(f'<script src="{script}"></script>', f"<script>{js}</script>")
    return html.replace('id="dataset">null</script>', 'id="dataset">' + payload + '</script>')


def main():
    parser = argparse.ArgumentParser(description="Build a local 3D city from a Git working tree.")
    parser.add_argument("repo", nargs="?", type=Path, default=Path("."))
    parser.add_argument("-n", "--limit", type=int, default=1000, help="1..10000 non-merge commits")
    parser.add_argument("-o", "--output", type=Path, default=Path("gitburg-report.html"))
    parser.add_argument("--anonymous", action="store_true", help="Replace repository and file names")
    opts = parser.parse_args()
    if not 1 <= opts.limit <= 10000:
        parser.error("--limit must be in 1..10000")
    if opts.output.suffix.lower() != ".html":
        parser.error("Choose an .html file for output")
    try:
        data = dataset(history(opts.repo, opts.limit), opts.repo.resolve().name, opts.anonymous)
        report = render(data)
        with opts.output.open("x", encoding="utf-8") as file:
            file.write(report)
    except subprocess.CalledProcessError as error:
        parser.error(error.stderr.decode("utf-8", "replace").strip())
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print(opts.output.resolve().as_uri())


if __name__ == "__main__":
    main()
