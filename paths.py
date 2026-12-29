from pathlib import Path
import sys, os

frozen = getattr(sys, 'frozen', False)
root = Path(sys.executable if frozen else __file__).resolve().parent
data = Path(os.environ['LOCALAPPDATA'])/'Hexian'/'Data' if frozen else root
data.mkdir(parents=True, exist_ok=True)
