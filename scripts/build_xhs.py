"""V1.0.2 entry point. Reuse the existing temporary, isolated engine adaptation."""
from pathlib import Path
import sys
import tempfile

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import build_xhs as builder

if __name__ == '__main__':
    builder.DIST.mkdir(exist_ok=True)
    builder.ZIP = builder.DIST / 'one-life-xhs-1.0.2.zip'
    with tempfile.TemporaryDirectory(dir=builder.DIST) as directory:
        builder.build(Path(directory))
