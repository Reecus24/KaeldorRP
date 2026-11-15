"""German system prose. Stable IDs, user conversations and rule values are untouched."""
from copy import deepcopy
from functools import lru_cache
import json,re
from pathlib import Path

CATALOG=json.loads((Path(__file__).parent/'locales/de.json').read_text(encoding='utf8'))
TEXT_FIELDS={"name","title","label","desc","description","message","result_text","success_response","failure_response","text","outcome","summary","motto","greeting","farewell","intro_text","success_text","failure_text","flavor","narrative","goal_name","goal","terrain","personality","greetings","responses","rumours","gossip","detail","hint"}
PATTERNS=[]
for source,target in CATALOG.items():
    ids=re.findall(r'\{(\d+)\}',source)
    if ids and len(re.sub(r'\{\d+\}','',source).strip())>3:
        pieces=re.split(r'\{\d+\}',source)
        PATTERNS.append((pieces[0],re.compile('^'+'(.*?)'.join(map(re.escape,pieces))+'$'),ids,target))
PATTERNS.sort(key=lambda p:(len(p[0]),len(p[1].pattern)-len(p[2])*5),reverse=True)


@lru_cache(maxsize=5000)
def de(value):
    if not isinstance(value,str) or not value.strip():return value
    key=' '.join(value.split());translated=CATALOG.get(key)
    if translated is None:
        for prefix,pattern,ids,target in PATTERNS:
            if prefix and not key.startswith(prefix):continue
            match=pattern.fullmatch(key)
            if match:
                args=dict(zip(ids,match.groups()))
                translated=re.sub(r'\{(\d+)\}',lambda m:args.get(m[1],m[0]),target)
                break
    if translated is None:return value
    return re.match(r'^\s*',value)[0]+translated+re.search(r'\s*$',value)[0]


def german_content(value,field=None):
    if isinstance(value,dict):return {k:german_content(v,k) for k,v in value.items()}
    if isinstance(value,list):return [german_content(v,field) for v in value]
    display_role=field=="role" and isinstance(value,str) and (" " in value or value[:1].isupper())
    return de(value) if isinstance(value,str) and (field in TEXT_FIELDS or display_role) else deepcopy(value)


def translate_defaults(current,original,field=None):
    if isinstance(current,dict) and isinstance(original,dict):
        return {k:translate_defaults(v,original[k],k) if k in original else deepcopy(v) for k,v in current.items()}
    if isinstance(current,list) and isinstance(original,list):
        result=[]
        for index,item in enumerate(current):
            match=None
            if isinstance(item,dict):
                for key in ("id","name"):
                    candidates=[old for old in original if isinstance(old,dict) and key in item and old.get(key)==item[key]]
                    if len(candidates)==1:match=candidates[0];break
            elif index<len(original):match=original[index]
            result.append(translate_defaults(item,match,field) if match is not None else deepcopy(item))
        return result
    return german_content(current,field) if current==original else deepcopy(current)


async def migrate_german(db,content_map):
    """Translate only unchanged authored defaults; preserve every Owner override.

    This is deliberately re-entrant: nested custom values and numbers are retained,
    removed rows stay removed, and deployments can recover interrupted migrations.
    """
    if await db.migrations.find_one({"id":"german_text_v1"}):return
    for kind,(_,defaults) in content_map.items():
        for original in defaults:
            current=await db[kind].find_one({"id":original["id"]},{"_id":0})
            if current:
                converted=translate_defaults(current,original)
                if converted!=current:
                    await db.language_archive.update_one({"_id":kind+":"+original["id"]},{"$setOnInsert":{"document":deepcopy(current)}},upsert=True)
                    await db[kind].replace_one({"id":original["id"]},converted)
    from game_models import DEFAULT_CONFIG
    config=await db.config.find_one({"id":"global"},{"_id":0})
    if config:
        converted=translate_defaults(config,DEFAULT_CONFIG)
        if converted!=config:
            await db.language_archive.update_one({'_id':'config:global'},{'$setOnInsert':{'document':deepcopy(config)}},upsert=True)
            await db.config.replace_one({"id":"global"},converted)
    # Shared days retain their actual roll, choices, costs and edited prose.
    # Only text still equal to the authored definition is eligible for translation.
    by_kind={kind:{d['id']:d for d in defaults} for kind,(_,defaults) in content_map.items()}
    def definition(value, kind):
        original=by_kind.get(kind,{}).get((value or {}).get('id'))
        return translate_defaults(value,original) if original else deepcopy(value)
    async for day in db.world_days.find({}):
        kind='world_weather' if str(day.get('id',day['_id'])).startswith('weather_') else 'world_day_events'
        if day.get('definition'):
            translated=definition(day['definition'],kind)
            if translated!=day['definition']:
                await db.world_days.update_one({'_id':day['_id']},{'$set':{'definition':translated}})
    # Journal definitions are snapshots too. Player writing and NPC memories are
    # explicitly outside this traversal, including text equal to a catalog key.
    async for player in db.players.find({}):
        patch={}
        journal=deepcopy(player.get('journal',{}))
        for key,kind in (('stories','story_arcs'),('goals','journey_goals')):
            for run in journal.get(key,{}).values():
                if run.get('definition'):run['definition']=definition(run['definition'],kind)
        if journal!=player.get('journal',{}):patch['journal']=journal
        world=deepcopy(player.get('world',{}))
        for quest in world.get('quests',{}).values():
            if quest.get('definition'):quest['definition']=definition(quest['definition'],'world_quests')
        pending=world.get('pending_encounter')
        if pending and pending.get('definition'):
            pending['definition']=definition(pending['definition'],'world_travel_events')
        if world!=player.get('world',{}):patch['world']=world
        if patch:await db.players.update_one({'_id':player['_id']},{'$set':patch})
    await db.migrations.update_one({"id":"german_text_v1"},{"$set":{"complete":True}},upsert=True)
