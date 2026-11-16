"""Persisted shared procedural terrain; personal fog is always filtered server-side."""
from copy import deepcopy
from hashlib import sha256
import math
import random
import re
import secrets
from pymongo import ReturnDocument


def validate_settings(v):
    from world_engine import number
    if not isinstance(v.get('enabled'),bool):raise ValueError('Erkundung: enabled muss wahr oder falsch sein.')
    for k,lo,hi in [('width',8,64),('height',8,48),('landscape_scale',1,20),('vision_radius',0,8)]:number(v.get(k),k,lo,hi,True)
    for k,hi in [('site_chance',1),('minutes_per_field',1440),('energy_per_field',100),('discovery_xp',10000)]:number(v.get(k),k,0,hi)


def validate_template(kind,d):
    from world_engine import identifier,number,ids
    identifier(d.get('id'))
    for k in ('name','description'):
        if not isinstance(d.get(k),str) or len(d[k])>2000:raise ValueError(k+': Text erforderlich.')
    if not d['name'].strip() or len(d['name'])>120:raise ValueError('Name: 1–120 Zeichen verwenden.')
    number(d.get('weight'),'Gewicht',0,1e6)
    if not isinstance(d.get('active'),bool):raise ValueError('active muss wahr oder falsch sein.')
    for k in ('actions','encounters'):ids(d.get(k),k)
    if kind=='atlas_biomes':
        number(d.get('travel_multiplier'),'Reisefaktor',0,100)
        if not re.fullmatch(r'#[0-9a-fA-F]{6}',str(d.get('color'))):raise ValueError('Farbe: sechsstelligen Hexwert verwenden.')
    else:
        ids(d.get('biomes'),'Geländearten')
        validate_place_icon(d)
        for k in ('prefixes','suffixes'):
            if not isinstance(d.get(k),list) or not d[k] or len(d[k])>100 or any(not isinstance(s,str) or len(s)>50 for s in d[k]):raise ValueError(k+': 1–100 Namensteile mit höchstens 50 Zeichen verwenden.')
        if not isinstance(d.get('daily_events'),bool):raise ValueError('daily_events muss wahr oder falsch sein.')


def validate_place_icon(site):
    if 'map_icon' in site and site['map_icon'] not in ('hamlet','ruins','camp','grove','crossroads','castle'):
        raise ValueError('Kartensymbol: hamlet, ruins, camp, grove, crossroads oder castle wählen.')


def weighted(rows,rng):
    rows=[r for r in rows if r.get('active',True) and r['weight']>0]
    if not rows:return None
    target=rng.random()*sum(r['weight'] for r in rows)
    for r in rows:
        target-=r['weight']
        if target<0:return r
    return rows[-1]


def noise(seed,x,y,scale):
    def value(a,b):return int.from_bytes(sha256(f'{seed}:{a}:{b}'.encode()).digest()[:8],'big')/2**64
    x/=scale;y/=scale;ix,iy=math.floor(x),math.floor(y);a,b=x-ix,y-iy
    a=a*a*(3-2*a);b=b*b*(3-2*b)
    return (value(ix,iy)*(1-a)+value(ix+1,iy)*a)*(1-b)+(value(ix,iy+1)*(1-a)+value(ix+1,iy+1)*a)*b


def generate(settings,biomes,sites,seed):
    validate_settings(settings)
    for b in biomes:validate_template('atlas_biomes',b)
    for s in sites:validate_template('atlas_sites',s)
    pool=[b for b in biomes if b.get('active',True) and b['weight']>0]
    if not pool:raise ValueError('Mindestens eine Geländeart braucht ein positives Gewicht. Die aktuelle Welt bleibt erhalten.')
    total=sum(b['weight'] for b in pool);tiles=[]
    for y in range(settings['height']):
        for x in range(settings['width']):
            value=noise(seed,x,y,settings['landscape_scale'])*total
            biome=pool[-1]
            for b in pool:
                value-=b['weight']
                if value<0:biome=b;break
            rng=random.Random(f'{seed}:site:{x}:{y}')
            tile={'x':x,'y':y,'biome':biome['id'],'site':None}
            if rng.random()<settings['site_chance']:
                site=weighted([s for s in sites if not s['biomes'] or biome['id'] in s['biomes']],rng)
                if site:
                    tile['site']={k:deepcopy(site[k]) for k in ('id','description','actions','encounters','daily_events')}
                    if 'map_icon' in site:tile['site']['map_icon']=site['map_icon']
                    tile['site']['name']=rng.choice(site['prefixes'])+rng.choice(site['suffixes'])
            tiles.append(tile)
    return {'generation':secrets.token_hex(12),'revision':0,'seed':seed,'width':settings['width'],'height':settings['height'],
            'generation_settings':deepcopy(settings),'biomes':{b['id']:deepcopy(b) for b in pool},'tiles':tiles}


async def ensure(db,cfg):
    if not cfg.get('exploration',{}).get('enabled'):return None
    doc=await db.world_atlases.find_one({'_id':'active'})
    if doc:return doc
    from exploration_content import EXPLORATION_CONTENT
    rows={kind:await db[kind].find({},{'_id':0}).to_list(500) for kind in EXPLORATION_CONTENT}
    generated=generate(cfg['exploration'],rows['atlas_biomes'],rows['atlas_sites'],secrets.token_hex(8))
    return await db.world_atlases.find_one_and_update({'_id':'active'},{'$setOnInsert':generated},upsert=True,return_document=ReturnDocument.AFTER)


def cell_id(x,y):return f'wild_{x}_{y}'


def coordinates(identifier,atlas,regions):
    match=re.fullmatch(r'wild_(\d+)_(\d+)',str(identifier))
    if match:
        x,y=map(int,match.groups())
        if 0<=x<atlas['width'] and 0<=y<atlas['height']:return [x,y]
        return None
    r=next((r for r in regions if r['id']==identifier and r.get('active',True)),None)
    if r:return [min(atlas['width']-1,int(r['x']/100*atlas['width'])),min(atlas['height']-1,int(r['y']/100*atlas['height']))]
    return None


def tile_at(atlas,x,y):return atlas['tiles'][y*atlas['width']+x]


def region_at(atlas,x,y,regions):
    anchor=next((r for r in regions if coordinates(r['id'],atlas,[r])==[x,y]),None)
    if anchor:return deepcopy(anchor)
    t=tile_at(atlas,x,y);b=atlas['biomes'][t['biome']];site=t.get('site')
    return {'id':cell_id(x,y),'name':site['name'] if site else f"{b['name']} ({x+1}, {y+1})",
            'description':site['description'] if site else b['description'],'biome':t['biome'],
            'x':(x+.5)/atlas['width']*100,'y':(y+.5)/atlas['height']*100,'connections':[],
            'active':True,'wilderness':True,'site':bool(site),'daily_events':bool(site and site.get('daily_events'))}


async def resolve_region(db,cfg,identifier,atlas=None,regions=None):
    if not str(identifier).startswith('wild_'):return await db.world_regions.find_one({'id':identifier,'active':{'$ne':False}},{'_id':0})
    atlas=atlas or await ensure(db,cfg)
    if not atlas:return None
    point=coordinates(identifier,atlas,[])
    return region_at(atlas,*point,[]) if point else None


def reveal(p,atlas,path,radius,regions):
    w=p['world'];saved=w.get('exploration',{})
    if saved.get('generation')!=atlas['generation']:saved={'generation':atlas['generation'],'seen':[],'visited':[],'discoveries':[]}
    seen=set(saved['seen']);visited=set(saved['visited']);old=set(saved['discoveries']);discoveries=set(old)
    for x,y in path:
        visited.add(y*atlas['width']+x)
        for yy in range(max(0,y-radius),min(atlas['height'],y+radius+1)):
            for xx in range(max(0,x-radius),min(atlas['width'],x+radius+1)):
                index=yy*atlas['width']+xx;seen.add(index)
                if tile_at(atlas,xx,yy).get('site') or any(coordinates(r['id'],atlas,[r])==[xx,yy] for r in regions):discoveries.add(index)
    w['exploration']={**saved,'seen':sorted(seen),'visited':sorted(visited),'discoveries':sorted(discoveries)}
    return sorted(discoveries-old)


def sync(p,atlas,cfg,regions):
    point=coordinates(p['world']['region'],atlas,regions)
    if point is None:
        start=next((r for r in regions if r['id']==cfg['world']['start_region']),regions[0] if regions else None)
        p['world']['region']=start['id'] if start else cell_id(atlas['width']//2,atlas['height']//2)
        point=coordinates(p['world']['region'],atlas,regions)
    saved=p['world'].get('exploration',{})
    if saved.get('generation')!=atlas['generation'] or point[1]*atlas['width']+point[0] not in saved.get('visited',[]):
        reveal(p,atlas,[point],cfg['exploration']['vision_radius'],regions)
    return point


def public_map(p,atlas,cfg,regions,owner=False):
    point=coordinates(p['world']['region'],atlas,regions) if p else None
    exploration=p.get('world',{}).get('exploration',{}) if p else {}
    seen=set(range(len(atlas['tiles']))) if owner else set(exploration.get('seen',[]))
    visited=set(exploration.get('visited',[]));tiles=[];known=[]
    for index in sorted(seen):
        t=atlas['tiles'][index];r=region_at(atlas,t['x'],t['y'],regions);b=atlas['biomes'][t['biome']]
        tiles.append({'x':t['x'],'y':t['y'],'biome':t['biome'],'color':b['color'],'terrain_name':b['name'],
                      'region_id':r['id'],'name':r['name'],'description':r['description'],'place':not r.get('wilderness') or bool(t.get('site')),
                      'place_kind':(t.get('site') or {}).get('map_icon',(t.get('site') or {}).get('id','hamlet')) if r.get('wilderness') else r.get('map_icon',r.get('biome','hamlet')),'visited':index in visited})
        known.append(r)
    return {'generation':atlas['generation'],'revision':atlas['revision'],'width':atlas['width'],'height':atlas['height'],
            'position':point,'tiles':tiles,'explored':len(seen),'total':len(atlas['tiles']),'discoveries':len(exploration.get('discoveries',[])),
            'vision_radius':cfg['exploration']['vision_radius']},known


def line(start,end):
    x,y=start;xx,yy=end;dx=abs(xx-x);dy=-abs(yy-y);sx=1 if x<xx else -1;sy=1 if y<yy else -1;error=dx+dy;points=[]
    while True:
        points.append([x,y])
        if x==xx and y==yy:return points
        twice=2*error
        if twice>=dy:error+=dy;x+=sx
        if twice<=dx:error+=dx;y+=sy


def route(p,atlas,cfg,regions,x,y):
    from world_engine import number
    number(x,'X',0,atlas['width']-1,True);number(y,'Y',0,atlas['height']-1,True)
    start=coordinates(p['world']['region'],atlas,regions)
    if start is None:raise ValueError('Dein Standort muss zuerst aktualisiert werden.')
    points=line(start,[x,y]);cost=0;distance=0
    for a,b in zip(points,points[1:]):
        step=math.dist(a,b);distance+=step;t=tile_at(atlas,*b)
        cost+=step*atlas['biomes'][t['biome']]['travel_multiplier']*t.get('travel_multiplier',1)
    return {'path':points,'minutes':round(cost*cfg['exploration']['minutes_per_field'],6),
            'energy':round(distance*cfg['exploration']['energy_per_field'],6),'distance':round(distance,2),'target':region_at(atlas,x,y,regions)}


async def local_ids(db,p,cfg,kind):
    if not cfg.get('exploration',{}).get('enabled') or not str(p.get('world',{}).get('region')).startswith('wild_'):return []
    atlas=await ensure(db,cfg);point=coordinates(p['world']['region'],atlas,[])
    if point is None:return []
    t=tile_at(atlas,*point);biome=atlas['biomes'][t['biome']]
    return list(dict.fromkeys(biome.get(kind,[])+(t.get('site') or {}).get(kind,[])))
