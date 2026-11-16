from core import *  # noqa: F401,F403
from copy import deepcopy
import exploration as atlas_engine
import world_engine as world
import secrets
from routes.world import world_player, catalog
from player_lock import player_operation
from config_schema import validate_json


class Destination(BaseModel):
    x: int = Field(strict=True,ge=0,le=63)
    y: int = Field(strict=True,ge=0,le=47)
    generation: str


class GenerationPreview(BaseModel):
    seed: str = Field(default='',max_length=80)


class ActivateWorld(BaseModel):
    draft_id: str
    expected_generation: str
    expected_revision: int


class TileEdit(BaseModel):
    expected_generation: str
    expected_revision: int
    tile: dict


async def journey_context(body,user):
    p,cfg,w=await world_player(user)
    atlas=await atlas_engine.ensure(db,cfg)
    if not atlas:raise HTTPException(409,'Die freie Erkundung ist deaktiviert.')
    if body.generation!=atlas['generation']:raise HTTPException(409,'Die Weltkarte wurde erneuert. Lade sie neu.')
    regions=await catalog('world_regions')
    try:route=atlas_engine.route(p,atlas,cfg,regions,body.x,body.y)
    except ValueError as exc:raise HTTPException(422,str(exc))
    reason=world.busy_reason(p)
    if not reason and w.get('pending_encounter'):reason='Schließe zuerst dein aktuelles Reiseereignis ab.'
    if not reason and len(route['path'])==1:reason='Du befindest dich bereits auf diesem Feld.'
    if not reason and p['energy']<route['energy']:reason=f"Du brauchst {route['energy']:g} Energie für diese Reise."
    if not reason:
        profs={x['id']:x for x in await catalog('world_professions')}
        reason=world.requirements_reason(p,route['target'].get('requirements',{}),profs)
    return p,cfg,atlas,route,reason


@api.post('/world/atlas/route')
async def preview_route(body:Destination,user:dict=Depends(current_user)):
    p,cfg,atlas,route,reason=await journey_context(body,user)
    from world_life import day_state
    _,weather=await day_state(db,p['world']['region'],cfg)
    minutes=route['minutes']*((weather.get('definition') or {}).get('travel_multiplier',1))
    known=body.y*atlas['width']+body.x in p['world']['exploration']['seen']
    await save_player(p)
    return {k:route[k] for k in ('path','distance','energy')}|{'minutes':minutes,'real_seconds':real_seconds(minutes,cfg['time_scale']),
        'name':route['target']['name'] if known else f'Unbekanntes Gelände ({body.x+1}, {body.y+1})',
        'known':known,'reason':reason,'generation':atlas['generation'],'revision':atlas['revision']}


@api.post('/world/atlas/travel')
async def travel_anywhere(body:Destination,user:dict=Depends(current_user)):
    # Same lock as activation: a world cannot be replaced between departure and save.
    async with player_operation(db,'shared_atlas'):
        p,cfg,atlas,route,reason=await journey_context(body,user)
        if reason:raise HTTPException(409,reason)
        from world_life import prepare_travel
        target=deepcopy(route['target'])
        if body.y*atlas['width']+body.x not in p['world']['exploration']['seen']:
            target['name']=f'Unbekanntes Gelände ({body.x+1}, {body.y+1})'
        payload,duration=await prepare_travel(db,p,target,route['minutes'],cfg)
        payload['atlas']={'generation':atlas['generation'],'path':route['path'],
                          'vision_radius':cfg['exploration']['vision_radius'],'discovery_xp':cfg['exploration']['discovery_xp']}
        p['energy']=max(0,p['energy']-route['energy'])
        set_activity(p,'world','Reise: '+target['name'],duration,cfg,payload)
        if duration==0:
            await world.complete(db,p,cfg,payload,now_utc())
            p['current_activity']=None;p['status']='free'
        await save_player(p)
        return {'ok':True,'activity':serialize_activity(p)}


@api.get('/admin/world/atlas')
async def inspect_atlas(admin:dict=Depends(admin_user)):
    cfg=await get_config(db)
    error=None
    try:atlas=await atlas_engine.ensure(db,cfg)
    except ValueError as exc:atlas=None;error=str(exc)
    regions=await catalog('world_regions')
    return {'atlas':atlas_engine.public_map(None,atlas,cfg,regions,True)[0] if atlas else None,
            'seed':atlas['seed'] if atlas else None,'settings':cfg['exploration'],
            'biomes':atlas['biomes'] if atlas else {},'tiles':atlas['tiles'] if atlas else [],'time_scale':cfg['time_scale'],
            'world':{k:v for k,v in atlas.items() if k!='_id'} if atlas else None,'generation_error':error}


@api.post('/admin/world/atlas/preview')
async def preview_generation(body:GenerationPreview,admin:dict=Depends(admin_user)):
    cfg=await get_config(db)
    biomes=await db.atlas_biomes.find({},{'_id':0}).to_list(500)
    sites=await db.atlas_sites.find({},{'_id':0}).to_list(500)
    try:generated=atlas_engine.generate(cfg['exploration'],biomes,sites,body.seed.strip() or secrets.token_hex(8))
    except ValueError as exc:raise HTTPException(422,str(exc))
    draft_id=uuid.uuid4().hex
    await db.world_atlas_drafts.insert_one({'_id':draft_id,'owner':admin['id'],'atlas':generated})
    return {'draft_id':draft_id,'seed':generated['seed'],'atlas':atlas_engine.public_map(None,generated,cfg,await catalog('world_regions'),True)[0]}


@api.post('/admin/world/atlas/activate')
async def activate_generation(body:ActivateWorld,admin:dict=Depends(admin_user)):
    async with player_operation(db,'shared_atlas'):
        cfg=await get_config(db);current=await atlas_engine.ensure(db,cfg)
        if not current:raise HTTPException(409,'Aktiviere zuerst die Erkundung in den Spielregeln.')
        if current['generation']!=body.expected_generation or current['revision']!=body.expected_revision:
            raise HTTPException(409,'Ein anderer Editor hat die Karte geändert. Lade den aktuellen Stand neu.')
        if await db.players.find_one({'current_activity.payload.atlas':{'$exists':True}}):
            raise HTTPException(409,'Es ist noch eine Erkundungsreise unterwegs. Warte auf die Ankunft oder brich die Reise ab.')
        if await db.players.find_one({'combat_id':{'$nin':[None,''],'$exists':True}}):
            raise HTTPException(409,'Beendet zuerst alle laufenden Kämpfe, bevor ihr die Welt ersetzt.')
        draft=await db.world_atlas_drafts.find_one({'_id':body.draft_id,'owner':admin['id']})
        if not draft:raise HTTPException(404,'Diese Weltvorschau ist nicht verfügbar.')
        archive={**deepcopy(current),'_id':current['generation']+'_'+str(current['revision'])}
        await db.world_atlas_archives.update_one({'_id':archive['_id']},{'$setOnInsert':archive},upsert=True)
        result=await db.world_atlases.replace_one({'_id':'active','generation':current['generation'],'revision':current['revision']},{**deepcopy(draft['atlas']),'_id':'active'})
        if not result.matched_count:raise HTTPException(409,'Die Karte wurde zwischenzeitlich geändert.')
        return {'ok':True}


@api.put('/admin/world/atlas/tiles/{x}/{y}')
async def edit_tile(x:int,y:int,body:TileEdit,admin:dict=Depends(admin_user)):
    cfg=await get_config(db);atlas=await atlas_engine.ensure(db,cfg)
    if not atlas or atlas['generation']!=body.expected_generation or atlas['revision']!=body.expected_revision:
        raise HTTPException(409,'Die Karte wurde geändert. Lade sie vor dem Speichern neu.')
    if not 0<=x<atlas['width'] or not 0<=y<atlas['height']:raise HTTPException(422,'Dieses Feld liegt außerhalb der Welt.')
    tile={**atlas_engine.tile_at(atlas,x,y),**deepcopy(body.tile),'x':x,'y':y}
    try:
        validate_json(tile)
        if tile['biome'] not in atlas['biomes']:raise ValueError('Wähle eine Geländeart dieser Welt.')
        world.number(tile.get('travel_multiplier',1),'Reisefaktor',0,100)
        if tile.get('site') is not None:
            site=tile['site'];world.mapping(site,'Ort');world.identifier(site.get('id'))
            atlas_engine.validate_place_icon(site)
            if not isinstance(site.get('name'),str) or not 1<=len(site['name'])<=120:raise ValueError('Ort braucht einen Namen mit 1–120 Zeichen.')
            if not isinstance(site.get('description'),str) or len(site['description'])>2000:raise ValueError('Beschreibung: höchstens 2000 Zeichen.')
            for kind in ('actions','encounters'):world.ids(site.get(kind),kind)
            if not isinstance(site.get('daily_events'),bool):raise ValueError('daily_events muss wahr oder falsch sein.')
    except ValueError as exc:raise HTTPException(422,str(exc))
    result=await db.world_atlases.update_one({'_id':'active','generation':body.expected_generation,'revision':body.expected_revision},
        {'$set':{f"tiles.{y*atlas['width']+x}":tile},'$inc':{'revision':1}})
    if not result.matched_count:raise HTTPException(409,'Ein anderer Editor hat zuerst gespeichert.')
    return {'ok':True}
