"""Run comprehensive SwiftF0 acceptance and parity. Known sine-220 coverage may fail."""
from pathlib import Path
import runpy
runpy.run_path(str(Path(__file__).with_name('swift-browser-diagnostic.py')),run_name='__main__')
