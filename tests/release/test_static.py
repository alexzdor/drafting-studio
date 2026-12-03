"""Production entry point and assets, served by the same preview used by the team."""
import json
import os
from pathlib import Path
import re
import subprocess
from urllib.request import urlopen

import pytest

ROOT = Path(__file__).resolve().parents[2]

@pytest.fixture(scope="module")
def server():
    env = {**os.environ, "PORT": "0"}
    proc = subprocess.Popen(
        ["node", "scripts/serve.mjs"], cwd=ROOT, env=env,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
    )
    try:
        line = proc.stdout.readline()
        assert line.startswith("CHM: http://127.0.0.1:"), line
        yield line.split(" ", 1)[1].strip()
    finally:
        proc.terminate()
        proc.wait(timeout=10)

def test_production_assets(server):
    with urlopen(server, timeout=5) as response:
        html = response.read().decode()
    assert 'id="root"' in html
    assets = re.findall(r'(?:src|href)="(/assets/[^"]+)"', html)
    assert {Path(path).suffix for path in assets} >= {".css", ".js"}
    for path in assets:
        with urlopen(server + path, timeout=5) as response:
            assert response.status == 200
            assert len(response.read()) > 100

@pytest.mark.parametrize("count", [99, 100, 101])
def test_boundary_fixture_count(count):
    file = ROOT / "tests" / "fixtures" / f"limit-{count}.chm.json"
    elements = json.loads(file.read_text(encoding="utf-8"))["elements"]
    assert len({e["id"] for e in elements}) == len(elements) == count
