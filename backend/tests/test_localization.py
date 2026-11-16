"""German prose may change; saved rules, references and player writing may not."""
import asyncio
from copy import deepcopy
import json
from pathlib import Path
import re

from mongomock_motor import AsyncMongoMockClient
from localization import CATALOG, de, german_content, translate_defaults, migrate_german
from game_models import DEFAULT_CONFIG
from seed_data import CONTENT_MAP


def test_catalogs_match_and_placeholders_are_lossless():
    frontend = Path(__file__).resolve().parents[2] / 'frontend/src/locales/de.json'
    assert json.loads(frontend.read_text(encoding='utf8')) == CATALOG
    for source, translated in CATALOG.items():
        assert sorted(re.findall(r'\{[^{}]*\}', source)) == sorted(re.findall(r'\{[^{}]*\}', translated)), source
    assert de('Next milestone: My own title') == 'Nächster Meilenstein: My own title'
    assert de('Next milestone: Save') == 'Nächster Meilenstein: Save'
    assert de('Requires Heilkunde level 4.') == 'Benötigt Heilkunde auf Stufe 4.'
    assert de('My own title') == 'My own title'


def test_translation_preserves_rule_values_and_nested_owner_edits():
    original = {'id':'training', 'name':'Training', 'description':'Your own workshop', 'weight':1,
                'outcomes':[{'id':'win','name':'Victory','weight':10}, {'id':'lose','name':'Defeat','weight':5}],
                'requirements':{'skill':'crafting'}, 'future':{'enabled':True}}
    current = deepcopy(original)
    current.update(name='My English Workshop', weight=0, requirements={})
    current['outcomes'] = [{'id':'win','name':'Victory','weight':0}]
    current['future']['custom_note']='Start'
    result = translate_defaults(current, original)
    assert result['id']=='training' and result['name']=='My English Workshop'
    assert result['weight']==0 and result['requirements']=={}
    assert result['outcomes']==[{'id':'win','name':'Sieg','weight':0}]
    assert result['future']=={'enabled':True,'custom_note':'Start'}
    assert translate_defaults({**current,'outcomes':[]},original)['outcomes']==[]
    assert current['outcomes'][0]['name']=='Victory'


def test_every_seed_keeps_its_ids_numbers_and_structural_fields():
    def invariant(a,b,field=''):
        if isinstance(a,dict):
            assert a.keys()==b.keys()
            for k in a:invariant(a[k],b[k],k)
        elif isinstance(a,list):
            assert len(a)==len(b)
            for x,y in zip(a,b):invariant(x,y,field)
        elif not isinstance(a,str) or field in {'id','to','skill','profession','npc_id','action_id','kind','biome','type','faction'}:
            assert a==b,(field,a,b)
    for _,defaults in CONTENT_MAP.values():
        for doc in defaults:invariant(doc,german_content(doc))
    invariant(DEFAULT_CONFIG,german_content(DEFAULT_CONFIG))


def test_npc_keeps_owner_prose_even_when_it_matches_a_system_label():
    from world_engine import scripted_reply
    player={'name':'Save','world':{'memories':{},'quests':{}}}
    npc={'id':'n','greeting':'Save','goal':'Continue'}
    assert scripted_reply(player,npc,'Hello',[]).startswith('Save Continue ')
    reply=scripted_reply(player,npc,'Arbeit',[{'name':'Victory','description':'Start'}])
    assert 'Victory. Start' in reply


def test_migration_is_once_only_archives_original_and_preserves_removed_content():
    async def run():
        db=AsyncMongoMockClient().localization_test
        defaults=[{'id':'a','name':'Victory','weight':10,'outcomes':[]},{'id':'deleted','name':'Defeat'}]
        await db.example.insert_one({'id':'a','name':'Victory','weight':0,'outcomes':[]})
        await db.players.insert_one({'id':'p','name':'Start','world':{'memories':{'n':{'turns':[{'player':'Hello','npc':'Start'}]}}}})
        await db.world_days.insert_one({'_id':'weather_2026-11-15','definition':{'id':'clear','name':'Clear skies','weight':0},'roll':0.25})
        before=await db.players.find_one({'id':'p'})
        await migrate_german(db,{'example':(None,defaults),'world_weather':(None,[{'id':'clear','name':'Clear skies','weight':2}])})
        doc=await db.example.find_one({'id':'a'})
        assert doc['name']=='Sieg' and doc['weight']==0 and doc['outcomes']==[]
        assert await db.example.find_one({'id':'deleted'}) is None
        assert (await db.language_archive.find_one({'_id':'example:a'}))['document']['name']=='Victory'
        await db.example.update_one({'id':'a'},{'$set':{'name':'Victory'}})
        await migrate_german(db,{'example':(None,defaults)})
        assert (await db.example.find_one({'id':'a'}))['name']=='Victory'
        assert await db.players.find_one({'id':'p'})==before
        day=await db.world_days.find_one({'_id':'weather_2026-11-15'})
        assert day['definition']=={'id':'clear','name':'Klarer Himmel','weight':0}
        assert day['roll']==0.25
    asyncio.run(run())
