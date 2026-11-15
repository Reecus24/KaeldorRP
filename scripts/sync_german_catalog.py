"""Validate the German display catalog and copy it to the Python backend.

Edit frontend/src/locales/de.json, then run this script from any directory.
No network, translation service or model is used by the game.
"""
import json
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
source = root / 'frontend/src/locales/de.json'
catalog = json.loads(source.read_text(encoding='utf8'))
for key, value in catalog.items():
    if not isinstance(value, str):
        raise ValueError(f'Translation is not text: {key}')
    if sorted(re.findall(r'\{[^{}]*\}', key)) != sorted(re.findall(r'\{[^{}]*\}', value)):
        raise ValueError(f'Changed placeholders: {key}')
target = root / 'backend/locales/de.json'
target.parent.mkdir(parents=True, exist_ok=True)
target.write_text(source.read_text(encoding='utf8'), encoding='utf8')
print(f'{len(catalog)} deutsche Texte synchronisiert.')
