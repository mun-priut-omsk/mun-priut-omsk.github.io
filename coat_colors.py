"""Shared search-coat vocabulary; visible marks are chosen from photos, not inferred here."""
import json
from pathlib import Path
DICTIONARY=json.loads((Path(__file__).resolve().parent/'static/coat-colors.json').read_text(encoding='utf-8'))
VALUES=[entry['value'] for entry in DICTIONARY]
_CANONICAL={value.lower().replace('ё','е'):value for value in VALUES}
def normalize(value):
 if value is None or value=='':return []
 if not isinstance(value,list):raise ValueError('Окрас для поиска: выберите несколько значений из справочника.')
 selected=set()
 for item in value:
  if not isinstance(item,str) or item.strip().lower().replace('ё','е') not in _CANONICAL:raise ValueError('Неизвестный окрас для поиска: '+str(item))
  selected.add(_CANONICAL[item.strip().lower().replace('ё','е')])
 return [item for item in VALUES if item in selected]
