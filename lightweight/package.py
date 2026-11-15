"""Build a self-contained index.html and a downloadable release without dependencies."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "dist"
RELEASE = ROOT / "release"


def build():
    html = (SOURCE / "index.html").read_text(encoding="utf-8")
    css = (SOURCE / "style.css").read_text(encoding="utf-8")
    javascript = (SOURCE / "app.js").read_text(encoding="utf-8")
    html = html.replace('<link rel="stylesheet" href="style.css">', f"<style>\n{css}\n</style>")
    html = html.replace('<script src="app.js"></script>', f"<script>\n{javascript}\n</script>")
    assert 'src="app.js"' not in html and 'href="style.css"' not in html
    assert "<svg" not in html and "<img" not in html and "@import" not in html
    (ROOT / "index.html").write_text(html, encoding="utf-8")
    RELEASE.mkdir(exist_ok=True)
    (RELEASE / "binaa.html").write_text(html, encoding="utf-8")
    with ZipFile(RELEASE / "binaa.zip", "w", ZIP_DEFLATED) as archive:
        archive.write(RELEASE / "binaa.html", "binaa.html")
        archive.write(ROOT / "README.md", "README.md")
    print(f"Built index.html ({len(html.encode('utf-8')):,} bytes) and release/binaa.zip")


if __name__ == "__main__":
    build()
