import argparse
import sys
import glob, os

sys.stdout.reconfigure(encoding="utf-8")
from pathlib import Path
from PIL import Image

src = r"C:\Users\yurek\AppData\Roaming\Qoder\SharedClientCache\cache\images\54faf3eb"
destination = Path(__file__).resolve().parents[1] / "assets"
destination.mkdir(exist_ok=True)

def export(suffix, name, crop=None, width=1600):
    matches = glob.glob(os.path.join(src, "*" + suffix + ".jpg"))
    if len(matches) != 1:
        raise ValueError(f"Expected one source image for {suffix}")
    with Image.open(matches[0]) as original:
        image = original.convert("RGB")
        if crop:
            image = image.crop(crop)
        if image.width > width:
            image = image.resize((width, round(image.height * width / image.width)), Image.Resampling.LANCZOS)
        image.save(destination / (name + ".webp"), "WEBP", quality=88, method=6)
        print(name, image.size)

parser = argparse.ArgumentParser()
parser.add_argument("--generated-dir", type=Path, help="Export only the five named concept PNGs from this directory")
args = parser.parse_args()
if args.generated_dir:
    concepts = {
        "mini-market-planner-concept": "mini-market-planner",
        "idea-to-shop-toolkit-concept": "idea-to-shop-toolkit",
        "my-first-little-business-book-concept": "my-first-little-business",
        "money-made-simple-book-concept": "money-made-simple",
        "little-founders-academy-illustration": "academy-concept",
    }
    for prefix, name in concepts.items():
        matches = sorted(args.generated_dir.glob(prefix + "_*.png"))
        if len(matches) != 1:
            raise ValueError(f"Expected one generated image for {prefix}")
        with Image.open(matches[0]) as original:
            image = original.convert("RGB")
            width = 1200 if name == "academy-concept" else 900
            image.thumbnail((width, width), Image.Resampling.LANCZOS)
            output = destination / (name + ".webp")
            image.save(output, "WEBP", quality=84, method=6)
            print(name, image.size, output.stat().st_size, "bytes — conceptual artwork")
else:
    # Only approved illustration and product images are exported. The real portrait is excluded.
    export("f812b0f5", "founders-front", (0, 0, 690, 431), 1000)
    export("5d2aacf9", "founders-kit", width=1400)
    export("3ec04a76", "ayaan-illustration", width=880)
    export("070864a7", "bookmark-kit", (0, 0, 775, 720), 900)
    export("070864a7", "bracelet-kit", (775, 0, 1600, 720), 900)
    export("340e5411", "bookmark-detail", width=1200)
    export("f5ff09e9", "bracelet-detail", width=1200)
    export("787353d5", "kit-contents", (0, 600, 1600, 1200), 1400)
    export("7f3389cd", "kit-duo", width=1400)
