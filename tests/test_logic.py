"""Runs the JavaScript logic tests (programme, check-in, sync merge) with Node."""
import shutil
import subprocess
from pathlib import Path

import pytest

HERE = Path(__file__).parent


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js not installed (sudo apt install nodejs)")
def test_js_logic():
    r = subprocess.run(["node", "--test", str(HERE / "plan.test.js")], capture_output=True, text=True)
    assert r.returncode == 0, r.stdout + r.stderr
