"""Shared battle operations. Lock order: caller's player, then encounter; never a peer."""
from core import *  # noqa: F401,F403
from copy import deepcopy
import combat_engine as combat
import realm_engine as realm
import world_engine as world
from player_lock import player_operation
from combat_content import COMBAT_CONTENT
from localization import german_content


class CombatStart(BaseModel):
    encounter_id: str


class CombatChoice(BaseModel):
    round: int = Field(ge=1,le=30)
    action_id: str
    enemy_id: Optional[str] = None
    ally_id: Optional[str] = None


async def context(user):
    p=await get_state(user);cfg=await get_config(db);world.state(p,cfg)
    return p,cfg


async def eligibility(p,d,cfg):
    if not cfg["combat"]["enabled"]:return "The Owner has paused new encounters."
    if p.get("combat_id"):return "Finish your current encounter first."
    reason=activity_block_reason(p)
    if reason:return reason
    if p.get("registered_shift"):return "Cancel your reserved work shift before fighting."
    if p["health"]<cfg["combat"]["min_health"]:return "Recover your health before fighting."
    if d["regions"] and p["world"]["region"] not in d["regions"]:
        from exploration import local_ids
        if d['id'] not in await local_ids(db,p,cfg,'encounters'):return "Travel to one of this encounter's locations."
    until=parse_dt(p.get("cooldowns",{}).get("combat_"+d["id"]))
    if until and until>now_utc():return "Available again at "+until.isoformat()+" (real time)."
    if d.get("faction_id"):
        faction=await db.factions.find_one({"id":d["faction_id"],"active":{"$ne":False}},{"_id":0})
        if not faction or (p.get("faction") or {}).get("id")!=d["faction_id"]:return "Swear this army's oath before joining its battle."
        if realm.service(p,faction)["rank_index"]<d["min_rank"]:return "Earn the required faction rank first."
    return ""


async def member(p,cfg):
    stats=await realm.combat_stats(db,p,cfg)
    # Proficiency and equipped arms matter; general character level does not add damage.
    weapon_power=0
    for slot,iid in (p.get("equipment") or {}).items():
        if p.get("inventory",{}).get(iid,0)>0:
            item=await db.items.find_one({"id":iid,"slot":slot})
            if item:weapon_power+=item.get("combat_power",0)
    housing=await db.housing.find_one({"id":(p.get("housing") or {}).get("id")})
    return {"id":p["id"],"name":p["name"],"health":p["health"],"energy":p["energy"],
            "skills":deepcopy(p["skills"]),"power":weapon_power,"weapon_power":weapon_power,
            "armor":stats["armor"],"status":"active","guard":0,"support":0,"actions_taken":0,
            "needs":{**{k:p[k] for k in ("health","energy","fatigue","hunger","mood","stress")},"equip_bonus":deepcopy(p.get("equip_bonus",{}))},
            "needs_at":now_utc().isoformat(),"housing_mood":(housing or {}).get("mood_bonus",0)}


async def attach(p,b,cfg):
    p.update(combat_id=b["id"],combat_cursor=0)
    p.setdefault("cooldowns",{})["combat_"+b["definition"]["id"]]=(now_utc()+timedelta(seconds=real_seconds(b["definition"]["cooldown_minutes"],b["time_scale"]))).isoformat()
    await save_player(p)


def view(b,p):
    b=deepcopy(b)
    combat.advance_needs(b,now_utc())
    result={k:deepcopy(b[k]) for k in ("id","host_id","region","status","round","deadline","expires_at","enemies","log","result") if k in b}
    result.update(definition=deepcopy(b["definition"]),members=[{k:v for k,v in m.items() if k not in ("needs","housing_mood","needs_at")} for m in b["members"].values()],ready=list(b["choices"]),
                  max_players=b["settings"]["max_players"],army=deepcopy(b.get("army")),phase=combat.phase(b) if "army" in b else None,actions=[])
    actor=b["members"].get(p["id"])
    if actor and b["status"]=="active":
        for a in b["actions"].values():
            forecasts={};reasons={}
            for enemy in combat.active_enemies(b) or b["enemies"][:1]:
                forecasts[enemy["key"]]=combat.distribution(b,actor,a,enemy)
                reasons[enemy["key"]]=combat.action_reason(b,actor,a,enemy,actor)
            result["actions"].append({**deepcopy(a),"forecasts":forecasts,"reasons":reasons})
    return result


@api.get("/combat")
async def combat_home(user:dict=Depends(current_user)):
    p,cfg=await context(user)
    current=await combat.load_battle(db,p["combat_id"]) if p.get("combat_id") else None
    entries=[]
    for d in await db.combat_encounters.find({"active":{"$ne":False}},{"_id":0}).to_list(500):
        reason=await eligibility(p,d,cfg)
        if not reason:
            try:await combat.snapshot(db,d,cfg)
            except (ValueError,KeyError,TypeError) as exc:reason="Owner setup needs attention: "+str(exc)
        entries.append({**d,"reason":reason})
    # Only names and lobby metadata are public; active battle details require membership.
    lobbies=await db.combat_battles.find({"status":"lobby","region":p["world"]["region"],"expires_at":{"$gt":now_utc().isoformat()}},{"_id":0}).to_list(50)
    return {"player_id":p["id"],"region":p["world"]["region"],"encounters":entries,"battle":view(current,p) if current else None,
            "lobbies":[{"id":b["id"],"name":b["definition"]["name"],"host":b["members"][b["host_id"]]["name"],"players":len(b["members"]),"max_players":b["settings"]["max_players"]} for b in lobbies],
            "reports":p.get("combat_reports",[]),"turn_timeout_seconds":cfg["combat"]["turn_timeout_seconds"]}


@api.post("/combat/create")
async def create_battle(body:CombatStart,user:dict=Depends(current_user)):
    p,cfg=await context(user)
    d=await db.combat_encounters.find_one({"id":body.encounter_id,"active":{"$ne":False}},{"_id":0})
    if not d:raise HTTPException(404,"Encounter unavailable.")
    reason=await eligibility(p,d,cfg)
    if reason:raise HTTPException(409,reason)
    # Recover an interrupted attachment without creating another reward-bearing battle.
    existing=await db.combat_battles.find_one({"member_ids":p["id"],"status":{"$ne":"finished"}},{"_id":0})
    if existing:
        await attach(p,existing,cfg);return {"id":existing["id"]}
    try:b=await combat.snapshot(db,d,cfg)
    except (ValueError,KeyError,TypeError) as exc:raise HTTPException(422,"Owner setup needs attention: "+str(exc))
    at=now_utc();bid=uuid.uuid4().hex
    b.update(id=bid,host_id=p["id"],region=p["world"]["region"],status="lobby",round=1,members={p["id"]:await member(p,cfg)},member_ids=[p["id"]],choices={},effects=[],log=[],deadline=None,created_at=at.isoformat(),expires_at=(at+timedelta(minutes=b["settings"]["session_minutes"])).isoformat())
    await db.combat_battles.insert_one(deepcopy(b));await attach(p,b,cfg)
    return {"id":bid}


async def battle_for(bid,p):
    b=await db.combat_battles.find_one({"id":bid},{"_id":0})
    if not b or p["id"] not in b["members"]:raise HTTPException(404,"Encounter not found for this character.")
    combat.expire(b,now_utc())
    return b


@api.post("/combat/{bid}/join")
async def join_battle(bid:str,user:dict=Depends(current_user)):
    p,cfg=await context(user)
    async with player_operation(db,"combat:"+bid):
        b=await db.combat_battles.find_one({"id":bid},{"_id":0})
        if not b:raise HTTPException(404,"Encounter not found.")
        combat.expire(b,now_utc())
        if b["status"]!="lobby" or len(b["members"])>=b["settings"]["max_players"]:raise HTTPException(409,"This party is full or has already departed.")
        if p["world"]["region"]!=b["region"]:raise HTTPException(409,"Travel to your companion's location first.")
        reason=await eligibility(p,b["definition"],cfg)
        if reason:raise HTTPException(409,reason)
        b["members"][p["id"]]=await member(p,cfg);b["member_ids"].append(p["id"])
        await db.combat_battles.replace_one({"id":bid},deepcopy(b));await attach(p,b,cfg)
    return {"ok":True}


@api.post("/combat/{bid}/begin")
async def begin_battle(bid:str,user:dict=Depends(current_user)):
    p,cfg=await context(user)
    async with player_operation(db,"combat:"+bid):
        b=await battle_for(bid,p)
        if b["host_id"]!=p["id"]:raise HTTPException(403,"The host begins the encounter.")
        if b["status"]!="lobby":raise HTTPException(409,"This encounter has already begun or expired.")
        b["status"]="active";seconds=b["settings"]["turn_timeout_seconds"]
        b["deadline"]=(now_utc()+timedelta(seconds=seconds)).isoformat() if seconds else None
        combat.log(b,now_utc(),"The encounter begins. Choose your actions together.")
        await db.combat_battles.replace_one({"id":bid},deepcopy(b))
    return {"ok":True}


@api.post("/combat/{bid}/act")
async def combat_act(bid:str,body:CombatChoice,user:dict=Depends(current_user)):
    p,cfg=await context(user)
    async with player_operation(db,"combat:"+bid):
        b=await battle_for(bid,p)
        if b["status"]!="active" or b["round"]!=body.round:raise HTTPException(409,"The round has changed. Refresh before choosing.")
        if p["id"] in b["choices"]:raise HTTPException(409,"Your action is already committed for this round.")
        combat.advance_needs(b,now_utc())
        actor=b["members"][p["id"]]
        actor["health"]=min(actor["health"],p["health"]);actor["energy"]=min(actor["energy"],p["energy"])
        if p.get("status") in ("hospital","jail") or actor["health"]<=0:
            actor["status"]="downed"
            if not combat.active_members(b):combat.finish(b,"defeat",now_utc())
            await db.combat_battles.replace_one({"id":bid},deepcopy(b))
            raise HTTPException(409,"You can no longer fight. Recover before returning.")
        action=b["actions"].get(body.action_id)
        enemies=combat.active_enemies(b) or (b["enemies"][:1] if "army" in b else [])
        enemy=next((e for e in enemies if e["key"]==body.enemy_id),None)
        if not enemy and body.enemy_id is None:enemy=enemies[0] if enemies else None
        if not action or not enemy:raise HTTPException(422,"Choose an available action and opponent.")
        target=b["members"].get(body.ally_id or p["id"])
        reason=combat.action_reason(b,actor,action,enemy,target)
        if reason:raise HTTPException(409,reason)
        b["choices"][p["id"]]={"action_id":action["id"],"enemy_id":enemy["key"],"ally_id":target["id"] if target else None}
        if all(m["id"] in b["choices"] for m in combat.active_members(b)):combat.resolve_round(b,now_utc())
        await db.combat_battles.replace_one({"id":bid},deepcopy(b))
    # Apply only our own effects, through the same clock as offline simulation.
    await get_state(user)
    return {"ok":True}


@api.post("/combat/{bid}/leave")
async def leave_battle(bid:str,user:dict=Depends(current_user)):
    p,cfg=await context(user)
    async with player_operation(db,"combat:"+bid):
        b=await battle_for(bid,p)
        if b["status"]=="finished":raise HTTPException(409,"Encounter already finished.")
        if b["status"]=="lobby":combat.finish(b,"cancelled",now_utc())
        else:
            # Emergency exit is surrender, not a free escape that bypasses the picker.
            if b["members"][p["id"]]["status"]!="active":raise HTTPException(409,"You have already left the fighting.")
            b["members"][p["id"]]["status"]="surrendered";b["choices"].pop(p["id"],None)
            combat.log(b,now_utc(),p["name"]+" surrenders. Their companion may continue.")
            if not combat.active_members(b):combat.finish(b,"defeat",now_utc())
            elif all(m["id"] in b["choices"] for m in combat.active_members(b)):combat.resolve_round(b,now_utc())
        await db.combat_battles.replace_one({"id":bid},deepcopy(b))
    await get_state(user)
    return {"ok":True}


@api.get("/admin/combat/templates")
async def combat_templates(admin:dict=Depends(admin_user)):
    return {kind:german_content(value[1][0]) for kind,value in COMBAT_CONTENT.items()}


@api.post("/admin/combat/preview")
async def combat_preview(body:dict,admin:dict=Depends(admin_user)):
    cfg=await get_config(db)
    d=await db.combat_encounters.find_one({"id":body.get("encounter_id")},{"_id":0})
    if not d:raise HTTPException(404,"Choose an encounter template.")
    try:
        b=await combat.snapshot(db,d,cfg)
        level=combat.number(body,"skill_level",1,10000,True)
        actor={"skills":{a["skill"]:{"level":level} for a in b["actions"].values()},"energy":combat.number(body,"energy",0,100),"health":combat.number(body,"health",0,100),"power":combat.number(body,"equipment_power"),"support":0}
        a=b["actions"].get(body.get("action_id"))
        if not a:raise ValueError("Choose an action included in the encounter")
        forecast=combat.distribution(b,actor,a,b["enemies"][0])
        return forecast
    except (ValueError,KeyError,TypeError) as exc:raise HTTPException(422,str(exc))
