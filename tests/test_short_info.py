import json,sys,tempfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import manage,build
settings=json.loads((manage.ROOT/'settings.json').read_text(encoding='utf-8'))
field=next(f for f in build.make_config(settings)['collections'][0]['fields'] if f['name']=='short_info')
assert field['widget']=='text' and field['required'] is False
with tempfile.TemporaryDirectory(dir=manage.ROOT/'.local') as tmp:
 root=Path(tmp);(root/'content/dogs').mkdir(parents=True);(root/'static/media').mkdir(parents=True)
 (root/'static/media/test.webp').write_bytes(b'test photo')
 legacy=dict(id='S01',name='Тест',photos=['/media/test.webp'],description='Внешность',character_description='Характер',special_features='Особенности',search_coat_colors=['чёрный'])
 (root/'content/dogs/S01.json').write_text(json.dumps(legacy,ensure_ascii=False),encoding='utf-8')
 old_root,old_commit=manage.ROOT,manage.commit
 manage.ROOT=root;manage.commit=lambda *args: {'committed':True}
 try:
  card=manage.find_card('S01');assert 'short_info' not in card
  manage.save_card({**card,'short_info':'  Короткий текст.\nВторая строка.  '})
  card=manage.find_card('S01');assert card['short_info']=='Короткий текст.\nВторая строка.'
  # Older clients omit the new field: preserve it.
  manage.save_card({k:v for k,v in card.items() if k!='short_info'})
  card=manage.find_card('S01');assert card['short_info']=='Короткий текст.\nВторая строка.'
  manage.save_card({**card,'short_info':'Изменённый текст'})
  card=manage.find_card('S01');assert card['short_info']=='Изменённый текст'
  for invalid in [[],{},True,25]:
   before=(root/'content/dogs/S01.json').read_bytes()
   try:manage.save_card({**card,'short_info':invalid})
   except ValueError:pass
   else:raise AssertionError('Invalid short_info accepted')
   assert (root/'content/dogs/S01.json').read_bytes()==before
  for empty in ['', '   \n ', None]:
   manage.save_card({**card,'short_info':empty});card=manage.find_card('S01');assert card['short_info']==''
  for key in ['description','character_description','special_features','search_coat_colors','photos']:
   assert card[key]==legacy[key]
  result=manage.save_card(dict(name='Новая',photos=['/media/test.webp']))
  assert manage.find_card(result['id'])['short_info']==''
 finally:manage.ROOT=old_root;manage.commit=old_commit
print('PASS: short info create/save/reopen/edit/clear, multiline/whitespace/null, old-client preservation, validation, independent fields and optional admin input')
