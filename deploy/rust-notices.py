"""Linux ARM64 빌드에 쓰는 Cargo 패키지의 라이선스와 고지 원문을 모은다."""

import json
import re
import sys
from pathlib import Path


NOTICE = re.compile(r"(?:licen[cs]e|copying|notice|copyright|unlicense)(?:[-._].*)?", re.I)


def notice_files(package):
    root = Path(package["manifest_path"]).parent
    # 크레이트에 내장된 외부 코드의 고지와 LICENSES/*.txt도 포함한다.
    files = {
        path.relative_to(root)
        for path in root.rglob("*")
        if path.is_file()
        and (NOTICE.fullmatch(path.name) or path.parent.name.upper() == "LICENSES")
    }
    if package["license_file"]:
        files.add((root / package["license_file"]).resolve().relative_to(root.resolve()))
    if not files:
        raise SystemExit(f"Missing license for {package['name']} {package['version']}")

    for path in sorted(files):
        text = (root / path).read_text(encoding="utf-8")
        if not text.strip():
            raise SystemExit(f"Empty license for {package['name']}: {path}")
        yield path, text


def main():
    metadata = json.load(sys.stdin)
    dependencies = [p for p in metadata["packages"] if p["id"] != metadata["resolve"]["root"]]
    for package in sorted(dependencies, key=lambda p: (p["name"], p["version"])):
        print(f"## {package['name']} {package['version']}")
        if package["license"]:
            print(package["license"])
        for path, text in notice_files(package):
            print(f"\n--- {path} ---\n\n{text}\n")


if __name__ == "__main__":
    main()
