"""Procedural world invariants, isolated APIs and chronological arrival checks."""
import asyncio
from copy import deepcopy
from datetime import timedelta
import httpx
import pytest
import exploration as ex
import game_engine as ge
import world_engine as world
from exploration_content import EXPLORATION_CONFIG, BIOMES, SITES
from game_models import DEFAULT_CONFIG
from seed_data import seed_content
from test_world import api_fixture, player, NOW


def setup(monkeypatch):
    db,core,app=api_fixture(monkeypatch)
    import routes.exploration as routes
    import routes.combat as combat
    monkeypatch.setattr(routes,'db',db);monkeypatch.setattr(combat,'db',db)
    return db,core,app,routes


async def users(db,core):
    result=[]
    for name,role in [('owner','admin'),('friend','player')]:
        uid=(await db.users.insert_one({'email':name+'@test.local','role':role})).inserted_id
        p=player(str(uid));await db.players.insert_one(p)
        result.append((p,{'Authorization':'Bearer '+core.create_access_token(str(uid),name+'@test.local')}))
    return result


def test_seed_reproducibility_zero_weights_and_template_references():
    a=ex.generate(EXPLORATION_CONFIG,BIOMES,SITES,'same-seed')
    b=ex.generate(EXPLORATION_CONFIG,BIOMES,SITES,'same-seed')
    c=ex.generate(EXPLORATION_CONFIG,BIOMES,SITES,'different-seed')
    assert a['tiles']==b['tiles'] and a['tiles']!=c['tiles']
    from world_content import WORLD_ACTIONS
    from combat_content import COMBAT_CONTENT
    actions={v['id'] for v in WORLD_ACTIONS};encounters={v['id'] for v in COMBAT_CONTENT['combat_encounters'][1]}
    for t in BIOMES+SITES:
        assert set(t['actions'])<=actions and set(t['encounters'])<=encounters
    biomes=deepcopy(BIOMES)
    for b in biomes:b['weight']=0
    with pytest.raises(ValueError):ex.generate(EXPLORATION_CONFIG,biomes,SITES,'zero')
    biomes[0]['weight']=1
    a=ex.generate({**EXPLORATION_CONFIG,'site_chance':0},biomes,SITES,'zero')
    assert all(t['biome']==biomes[0]['id'] and t['site'] is None for t in a['tiles'])
    a=ex.generate({**EXPLORATION_CONFIG,'site_chance':1},biomes,[],'empty')
    assert all(t['site'] is None for t in a['tiles'])


def test_owner_place_symbol_survives_generation_and_is_public_only_when_seen():
    site={**deepcopy(SITES[1]),'map_icon':'castle'}
    settings={**EXPLORATION_CONFIG,'site_chance':1,'vision_radius':0}
    a=ex.generate(settings,[BIOMES[0]],[site],'symbols')
    assert a['tiles'][0]['site']['map_icon']=='castle'
    p=player();p['world']['region']='wild_0_0'
    cfg={**DEFAULT_CONFIG,'exploration':settings};ex.sync(p,a,cfg,[])
    public=ex.public_map(p,a,cfg,[])[0]
    assert len(public['tiles'])==1 and public['tiles'][0]['place_kind']=='castle'
    with pytest.raises(ValueError):ex.validate_template('atlas_sites',{**site,'map_icon':'bad'})


@pytest.mark.parametrize('patch',[{'width':0},{'width':12.5},{'height':49},{'vision_radius':True},{'site_chance':1.1},{'energy_per_field':float('nan')},{'enabled':1}])
def test_invalid_settings_rejected(patch):
    with pytest.raises(ValueError):ex.validate_settings({**EXPLORATION_CONFIG,**patch})


@pytest.mark.parametrize('patch',[{'color':'red'},{'travel_multiplier':-1},{'weight':float('inf')},{'actions':['$bad']},{'active':0}])
def test_invalid_templates_rejected(patch):
    with pytest.raises(ValueError):ex.validate_template('atlas_biomes',{**BIOMES[0],**patch})


def test_shared_map_persists_restart_empty_templates_and_private_fog(monkeypatch):
    db,_,_,_=setup(monkeypatch)
    async def run():
        await seed_content(db);cfg=await ge.get_config(db)
        worlds=await asyncio.gather(*[ex.ensure(db,cfg) for _ in range(4)])
        assert len({w['generation'] for w in worlds})==1
        a=worlds[0]
        await db.atlas_sites.delete_many({});await db.atlas_biomes.update_many({},{'$set':{'weight':0,'future':{'magic':0}}})
        await seed_content(db)
        assert await db.atlas_sites.count_documents({})==0
        assert (await db.atlas_biomes.find_one({}))['weight']==0
        assert (await ex.ensure(db,cfg))==a
        regions=await db.world_regions.find({'active':True},{'_id':0}).to_list(500)
        p,q=player(),player('friend');ex.sync(p,a,cfg,regions);ex.sync(q,a,cfg,regions)
        before=ex.public_map(q,a,cfg,regions)[0]
        ex.reveal(p,a,[[0,0],[1,0]],1,regions)
        assert ex.public_map(q,a,cfg,regions)[0]==before
        public=ex.public_map(p,a,cfg,regions)[0]
        assert 'seed' not in public and 'biomes' not in public
        assert len(public['tiles'])==public['explored']<a['width']*a['height']
        assert all(t['y']*a['width']+t['x'] in p['world']['exploration']['seen'] for t in public['tiles'])
    asyncio.run(run())


def test_any_coordinate_travel_instant_discoveries_actions_combat_and_owner_cas(monkeypatch):
    db,core,app,_=setup(monkeypatch)
    async def run():
        await seed_content(db);actors=await users(db,core);owner,friend=actors
        await db.config.update_one({'id':'global'},{'$set':{'exploration.minutes_per_field':0,'exploration.energy_per_field':0,'exploration.vision_radius':0,'world_life.travel_event_chance':0}})
        cfg=await ge.get_config(db)
        a=ex.generate({**cfg['exploration'],'site_chance':1},[BIOMES[1]],[SITES[1]],'test')
        await db.world_atlases.insert_one({**a,'_id':'active'})
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url='http://test',headers=friend[1]) as c:
            initial=(await c.get('/api/world')).json();assert initial['atlas']['explored']==1
            target={'x':0,'y':0,'generation':a['generation']}
            assert (await c.get('/api/admin/world/atlas')).status_code==403
            assert (await c.post('/api/admin/world/atlas/preview',json={})).status_code==403
            quote=(await c.post('/api/world/atlas/route',json=target)).json()
            assert quote['energy']==0 and quote['minutes']==0 and quote['known'] is False
            assert quote['name'].startswith('Unbekanntes Gelände')
            assert (await c.post('/api/world/atlas/travel',json={**target,'x':-1})).status_code==422
            assert (await c.post('/api/world/atlas/travel',json={**target,'x':True})).status_code==422
            assert (await c.post('/api/world/atlas/travel',json={**target,'generation':'old'})).status_code==409
            travel=await c.post('/api/world/atlas/travel',json=target);assert travel.status_code==200,travel.text
            assert travel.json()['activity'] is None
            p=await db.players.find_one({'id':friend[0]['id']})
            assert p['world']['region']=='wild_0_0' and p['xp']>0
            xp=p['xp'];assert (await c.post('/api/world/atlas/travel',json=target)).status_code==409
            assert (await db.players.find_one({'id':p['id']}))['xp']==xp
            state=(await c.get('/api/game/state')).json();assert state['world_location']['current']['name']==a['tiles'][0]['site']['name']
            view=(await c.get('/api/world')).json();assert any(v['id']=='gather_herbs' for v in view['actions'])
            from routes.combat import eligibility
            encounter=await db.combat_encounters.find_one({'id':'wolves'})
            assert not await eligibility(p,encounter,cfg)
            mine=(await c.get('/api/world',headers=owner[1])).json()
            assert mine['atlas']['generation']==view['atlas']['generation'] and mine['atlas']['explored']==1
            c.headers.update(owner[1]);full=(await c.get('/api/admin/world/atlas')).json()
            change={'expected_generation':a['generation'],'expected_revision':0,'tile':{'travel_multiplier':0,'site':None,'future':{'magic':0}}}
            path='/api/admin/world/atlas/tiles/0/0'
            assert (await c.put(path,json={**change,'tile':{'travel_multiplier':-1}})).status_code==422
            assert (await c.put(path,json=change,headers=friend[1])).status_code==403
            results=await asyncio.gather(c.put(path,json=change),c.put(path,json=change))
            assert sorted(r.status_code for r in results)==[200,409]
            full=(await c.get('/api/admin/world/atlas')).json()
            assert full['tiles'][0]['site'] is None and full['tiles'][0]['travel_multiplier']==0 and full['tiles'][0]['future']['magic']==0
            # Generation preview is isolated; only the explicit activation changes the world.
            draft=(await c.post('/api/admin/world/atlas/preview',json={'seed':'owner-seed'})).json()
            assert (await ex.ensure(db,cfg))['generation']==a['generation']
            activation={'draft_id':draft['draft_id'],'expected_generation':a['generation'],'expected_revision':1}
            assert (await c.post('/api/admin/world/atlas/activate',json={**activation,'expected_revision':0})).status_code==409
            assert (await c.post('/api/admin/world/atlas/activate',json=activation)).status_code==200
            assert await db.world_atlas_archives.count_documents({})==1
            updated=(await c.get('/api/world',headers=friend[1])).json()
            assert updated['atlas']['generation']==draft['atlas']['generation'] and updated['atlas']['explored']==1
            assert (await db.players.find_one({'id':p['id']}))['cash']==p['cash']
    asyncio.run(run())


def test_departure_is_not_discovery_cancellation_and_inflight_replacement(monkeypatch):
    db,core,app,_=setup(monkeypatch)
    async def run():
        await seed_content(db);owner,friend=await users(db,core)
        await db.config.update_one({'id':'global'},{'$set':{'world_life.travel_event_chance':0,'exploration.vision_radius':0}})
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url='http://test',headers=friend[1]) as c:
            initial=(await c.get('/api/world')).json();a=initial['atlas'];target={'x':0,'y':0,'generation':a['generation']}
            preview=await c.post('/api/world/atlas/route',json=target);assert preview.status_code==200,preview.text
            quote=preview.json();assert quote['minutes']>0 and quote['energy']>0
            started=await c.post('/api/world/atlas/travel',json=target);assert started.status_code==200,started.text
            state=(await c.get('/api/game/state')).json();assert state['world_location']['destination']['name'].startswith('Unbekanntes Gelände')
            assert state['player']['current_activity']['payload']=={}
            p=await db.players.find_one({'id':friend[0]['id']})
            assert p['world']['exploration']==initial['world']['exploration']
            assert p['energy']==pytest.approx(friend[0]['energy']-quote['energy'])
            draft=(await c.post('/api/admin/world/atlas/preview',json={},headers=owner[1])).json()
            body={'draft_id':draft['draft_id'],'expected_generation':a['generation'],'expected_revision':a['revision']}
            assert (await c.post('/api/admin/world/atlas/activate',json=body,headers=owner[1])).status_code==409
            assert (await c.post('/api/game/cancel-activity')).status_code==200
            p=await db.players.find_one({'id':p['id']})
            assert p['world']['region']==initial['world']['region'] and p['world']['exploration']==initial['world']['exploration'] and p['xp']==0
            assert (await c.post('/api/admin/world/atlas/activate',json=body,headers=owner[1])).status_code==200
    asyncio.run(run())


@pytest.mark.parametrize('scale',[1,12])
def test_arrival_offline_equals_polling_and_departure_rules_stay_snapshotted(monkeypatch,scale):
    db,_,_,_=setup(monkeypatch)
    async def run():
        await seed_content(db);cfg=deepcopy(DEFAULT_CONFIG);cfg['time_scale']=scale
        cfg['exploration'].update(vision_radius=0,discovery_xp=7,minutes_per_field=2)
        a=ex.generate({**cfg['exploration'],'site_chance':1},[BIOMES[1]],[SITES[1]],'timeline')
        await db.world_atlases.insert_one({**a,'_id':'active'})
        regions=await db.world_regions.find({},{'_id':0}).to_list(500)
        p=player();ex.sync(p,a,cfg,regions);route=ex.route(p,a,cfg,regions,0,0)
        assert route['minutes']>route['distance']*2
        payload={'id':'trip','travel_from':p['world']['region'],'travel_to':'wild_0_0','name':'Unbekanntes Gelände','travel_minutes':10,
                 'atlas':{'generation':a['generation'],'path':route['path'],'vision_radius':0,'discovery_xp':7}}
        end=NOW+timedelta(seconds=ge.real_seconds(10,scale));p.update(current_activity={'kind':'world','started_at':NOW.isoformat(),'ends_at':end.isoformat(),'payload':payload},status='busy')
        online,offline=deepcopy(p),deepcopy(p)
        cfg['exploration'].update(discovery_xp=0,vision_radius=8)
        await ge.advance_player_time(db,offline,cfg,NOW,end)
        cursor=NOW
        for n in range(1,11):
            at=NOW+timedelta(seconds=ge.real_seconds(n,scale));await ge.advance_player_time(db,online,cfg,cursor,at);cursor=at
        assert online['world']['exploration']==offline['world']['exploration']
        assert online['world']['travel_log']==offline['world']['travel_log']
        assert len(online['world']['exploration']['seen'])==len(route['path'])
        assert online['xp']==offline['xp']==(len(route['path'])-1)*7
        for key in ('energy','hunger','fatigue','health'):assert online[key]==pytest.approx(offline[key])
        ex.sync(online,a,cfg,regions)
        assert len(online['world']['exploration']['seen'])==len(route['path'])
        xp=online['xp'];await world.complete(db,online,cfg,payload,end)
        assert online['xp']==xp and len(online['world']['travel_log'])==1
    asyncio.run(run())
