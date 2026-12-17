import json,sys,tempfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import coat_colors,manage,build

for empty in [None,'',[]]:assert coat_colors.normalize(empty)==[]
assert coat_colors.normalize([' БЕЛЫЙ ','черный','чёрный'])==['чёрный','белый']
for bad in ['чёрный',{},['синий'],[None],[1]]:
 try:coat_colors.normalize(bad)
 except ValueError:pass
 else:raise AssertionError(bad)
settings=json.loads((manage.ROOT/'settings.json').read_text(encoding='utf-8'))
field=next(f for f in build.make_config(settings)['collections'][0]['fields'] if f['name']=='search_coat_colors')
assert field['multiple'] and not field['required'] and field['options']==coat_colors.VALUES
with tempfile.TemporaryDirectory(dir=manage.ROOT/'.local') as tmp:
 root=Path(tmp);(root/'content/dogs').mkdir(parents=True);(root/'static/media').mkdir(parents=True)
 (root/'static/media/test.webp').write_bytes(b'test photo')
 old_root=manage.ROOT;old_commit=manage.commit
 manage.ROOT=root;manage.commit=lambda *args: {'committed':True}
 try:
  payload=dict(name='Тест',photos=['/media/test.webp'],description='Служебное',character_description='Публичное',special_features='Особенность')
  result=manage.save_card(payload);identifier=result['id']
  card=manage.find_card(identifier);assert card['search_coat_colors']==[]
  manage.save_card({**card,'search_coat_colors':['белый','черный']})
  card=manage.find_card(identifier);assert card['search_coat_colors']==['чёрный','белый']
  # Old clients omitting the new property must not clear it.
  legacy={k:v for k,v in card.items() if k!='search_coat_colors'}
  manage.save_card(legacy);card=manage.find_card(identifier);assert card['search_coat_colors']==['чёрный','белый']
  manage.save_card({**card,'search_coat_colors':['рыжий']})
  card=manage.find_card(identifier);assert card['search_coat_colors']==['рыжий']
  manage.save_card({**card,'search_coat_colors':[]})
  card=manage.find_card(identifier);assert card['search_coat_colors']==[]
  assert card['description']=='Служебное' and card['character_description']=='Публичное' and card['special_features']=='Особенность'
  before=(root/'content/dogs'/f'{identifier}.json').read_bytes()
  try:manage.save_card({**card,'search_coat_colors':['неизвестный']})
  except ValueError:pass
  else:raise AssertionError('Invalid coat accepted')
  assert (root/'content/dogs'/f'{identifier}.json').read_bytes()==before
 finally:manage.ROOT=old_root;manage.commit=old_commit
print('PASS: canonical validation, legacy/new/empty cards, save/reopen/edit/clear, omitted field preservation, admin dictionary')
