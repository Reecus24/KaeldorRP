"""Combat tests use an isolated mock DB and a controlled clock, never a live world."""
import asyncio
from copy import deepcopy
from datetime import timedelta
from types import SimpleNamespace
import httpx
import pytest
from test_world import api_fixture, player, NOW
from game_models import DEFAULT_CONFIG
from seed_data import seed_content
from combat_content import COMBAT_CONTENT, COMBAT_CONFIG
import combat_engine as ce
import game_engine as ge


def setup(monkeypatch):
    import core, game_models, realm_engine
    import routes.combat as route
    db,core,app=api_fixture(monkeypatch)
    monkeypatch.setattr(route,"db",db)
    clock=[NOW]
    for module in (core,game_models,realm_engine,route,ce,ge):monkeypatch.setattr(module,"now_utc",lambda:clock[0])
    monkeypatch.setattr(ce,"RNG",SimpleNamespace(random=lambda:0.0))
    return db,core,app,clock


async def actors(db,core):
    result=[]
    for name,role in (("A","admin"),("B","player"),("C","player")):
        uid=(await db.users.insert_one({"email":name+"@test.local","role":role})).inserted_id
        p=player(str(uid));p.update(name=name,cash=100,bank=0,health=100,energy=100,hunger=0,last_resolved_at=NOW.isoformat(),housing=None)
        await db.players.insert_one(p)
        result.append((p,{"Authorization":"Bearer "+core.create_access_token(str(uid),name+"@test.local")}))
    return result


async def ready(db,core):
    await seed_content(db)
    await db.config.update_one({"id":"global"},{"$set":{"world_start_real":NOW.isoformat(),"world_start_game":NOW.isoformat(),"combat.turn_timeout_seconds":0,"tuning.police_event_per_hour":0}})
    return await actors(db,core)


async def post(c,path,auth,body=None,status=200):
    r=await c.post("/api"+path,headers=auth,json=body or {})
    assert r.status_code==status,r.text
    return r.json()


def test_seed_validation_zero_empty_and_extension_persistence(monkeypatch):
    db,core,app,clock=setup(monkeypatch)
    for kind,(_,rows) in COMBAT_CONTENT.items():
        for row in rows:ce.validate_definition(kind,row)
    ce.validate_settings(COMBAT_CONFIG)
    async def run():
        await seed_content(db)
        await db.combat_outcomes.update_one({"id":"strike"},{"$set":{"weight":0,"future":{"story":"kept"}}})
        await db.army_units.delete_many({})
        await seed_content(db)
        assert await db.army_units.count_documents({})==0
        o=await db.combat_outcomes.find_one({"id":"strike"})
        assert o["weight"]==0 and o["future"]["story"]=="kept"
    asyncio.run(run())


@pytest.mark.parametrize("kind,patch",[("combat_enemies",{"health":float("inf")}), ("combat_actions",{"energy_cost":-1}), ("combat_encounters",{"max_rounds":1.5}), ("combat_encounters",{"rewards":None}), ("combat_outcomes",{"effects":{"escape":1}})])
def test_invalid_templates_fail_closed(kind,patch):
    row=deepcopy(COMBAT_CONTENT[kind][1][0]);row.update(patch)
    with pytest.raises(ValueError):ce.validate_definition(kind,row)


def test_two_players_one_round_one_loot_and_private_state(monkeypatch):
    db,core,app,clock=setup(monkeypatch)
    async def run():
        a,b,outsider=await ready(db,core)
        await db.combat_encounters.update_one({"id":"practice"},{"$set":{"rewards":{"coins":20,"xp":10,"renown":0,"items":{"protein_bar":3}}}})
        await db.combat_enemies.update_one({"id":"sparring_partner"},{"$set":{"health":20}})
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url="http://test") as c:
            bid=(await post(c,"/combat/create",a[1],{"encounter_id":"practice"}))["id"]
            await post(c,f"/combat/{bid}/join",b[1]);await post(c,f"/combat/{bid}/join",outsider[1],status=409)
            await post(c,f"/combat/{bid}/begin",b[1],status=403)
            await post(c,f"/combat/{bid}/begin",a[1])
            await post(c,f"/combat/{bid}/act",outsider[1],{"round":1,"action_id":"attack"},status=404)
            await post(c,"/world/travel/greenfields",a[1],status=409)
            first=await post(c,f"/combat/{bid}/act",a[1],{"round":1,"action_id":"attack"})
            battle=await db.combat_battles.find_one({"id":bid});assert len(battle["choices"])==1 and not battle["effects"]
            await post(c,f"/combat/{bid}/act",a[1],{"round":1,"action_id":"attack"},status=409)
            # Concurrent duplicate submits resolve the shared round only once.
            responses=await asyncio.gather(*[c.post(f"/api/combat/{bid}/act",headers=b[1],json={"round":1,"action_id":"attack"}) for _ in range(2)])
            assert sorted(r.status_code for r in responses)==[200,409]
            battle=await db.combat_battles.find_one({"id":bid});assert battle["status"]=="finished" and battle["result"]=="victory"
            assert sum("settlement" in e for e in battle["effects"])==2
            inventories=[]
            for actor in (a,b):
                for _ in range(3):assert (await c.get("/api/combat",headers=actor[1])).status_code==200
                p=await db.players.find_one({"id":actor[0]["id"]})
                assert p["cash"]==110 and p["energy"]==95 and p["combat_id"] is None
                assert len(p["combat_reports"])==1
                inventories.append(p["inventory"].get("protein_bar",0)-actor[0]["inventory"].get("protein_bar",0))
            assert sum(inventories)==3
    asyncio.run(run())


def test_location_rank_skill_and_owner_boundaries(monkeypatch):
    db,core,app,clock=setup(monkeypatch)
    async def run():
        a,b,_=await ready(db,core)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url="http://test") as c:
            await post(c,"/combat/create",a[1],{"encounter_id":"wolves"},409)
            await post(c,"/combat/create",a[1],{"encounter_id":"bridge"},409)
            await post(c,"/admin/combat/preview",b[1],{},403)
            r=await c.put("/api/admin/content/combat_encounters/practice",headers=a[1],json={"rewards":None});assert r.status_code==422
            bid=(await post(c,"/combat/create",a[1],{"encounter_id":"practice"}))["id"]
            await db.players.update_one({"id":b[0]["id"]},{"$set":{"world.region":"ironwood"}})
            await post(c,f"/combat/{bid}/join",b[1],status=409)
            await post(c,f"/combat/{bid}/begin",a[1])
            await post(c,f"/combat/{bid}/act",a[1],{"round":1,"action_id":"heal"},409)
            # Editing content after departure does not alter the running snapshot.
            await db.combat_outcomes.update_one({"id":"strike"},{"$set":{"effects.damage":1000}})
            await post(c,f"/combat/{bid}/act",a[1],{"round":1,"action_id":"attack"})
            battle=await db.combat_battles.find_one({"id":bid});assert battle["enemies"][0]["health"]==33
    asyncio.run(run())


def test_preview_matches_engine_and_zero_weight_has_no_fallback(monkeypatch):
    db,core,app,clock=setup(monkeypatch)
    async def run():
        a,_,_=await ready(db,core)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url="http://test") as c:
            body={"encounter_id":"practice","action_id":"attack","skill_level":1,"health":100,"energy":100,"equipment_power":0}
            lo=await post(c,"/admin/combat/preview",a[1],body)
            hi=await post(c,"/admin/combat/preview",a[1],{**body,"skill_level":8})
            assert hi["success"]>lo["success"]
            assert sum(r["chance"] for r in lo["outcomes"])==pytest.approx(1)
            await db.combat_outcomes.update_many({},{"$set":{"weight":0}})
            empty=await post(c,"/admin/combat/preview",a[1],body);assert empty["outcomes"]==[]
            bid=(await post(c,"/combat/create",a[1],{"encounter_id":"practice"}))["id"]
            await post(c,f"/combat/{bid}/begin",a[1]);await post(c,f"/combat/{bid}/act",a[1],{"round":1,"action_id":"attack"},409)
    asyncio.run(run())


def test_army_objective_and_army_defeat_are_separate(monkeypatch):
    db,core,app,clock=setup(monkeypatch)
    async def run():
        a,b,_=await ready(db,core)
        for actor in (a,b):await db.players.update_one({"id":actor[0]["id"]},{"$set":{"faction":{"id":"crown","renown":0,"service_hours":0,"joined_at":NOW.isoformat()}}})
        await db.combat_encounters.update_one({"id":"bridge"},{"$set":{"max_rounds":1,"army.phases":[{"name":"Withdrawal","rounds":1,"pressure":0}],"army.objective_target":20}})
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url="http://test") as c:
            bid=(await post(c,"/combat/create",a[1],{"encounter_id":"bridge"}))["id"]
            await post(c,f"/combat/{bid}/join",b[1]);await post(c,f"/combat/{bid}/begin",a[1])
            await post(c,f"/combat/{bid}/act",a[1],{"round":1,"action_id":"hold_line"});await post(c,f"/combat/{bid}/act",b[1],{"round":1,"action_id":"scout"})
            battle=await db.combat_battles.find_one({"id":bid})
            assert battle["result"]=="victory" and battle["army"]["objective_won"] and battle["army"]["result"]=="withdrawal"
            await c.get("/api/combat",headers=a[1])
            p=await db.players.find_one({"id":a[0]["id"]});assert p["faction"]["renown"]==20 and p["faction"]["service_hours"]==1
    asyncio.run(run())


def test_timed_auto_defence_offline_matches_polling_with_recovery(monkeypatch):
    db,core,app,clock=setup(monkeypatch)
    async def run():
        a,_,_=await ready(db,core)
        await db.config.update_one({"id":"global"},{"$set":{"combat.turn_timeout_seconds":10,"hospital.duration_minutes":1}})
        await db.combat_enemies.update_one({"id":"sparring_partner"},{"$set":{"damage":200}})
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url="http://test") as c:
            bid=(await post(c,"/combat/create",a[1],{"encounter_id":"practice"}))["id"]
            await post(c,f"/combat/{bid}/begin",a[1])
        original=await db.players.find_one({"id":a[0]["id"]},{"_id":0});cfg=await ge.get_config(db)
        offline=deepcopy(original);online=deepcopy(original)
        end=NOW+timedelta(minutes=3)
        await ge.advance_player_time(db,offline,cfg,NOW,end)
        last=NOW
        for seconds in range(5,181,5):
            at=NOW+timedelta(seconds=seconds);await ge.advance_player_time(db,online,cfg,last,at);last=at
        for key in ("health","energy","fatigue","hunger","status","hospital_until","cash"):
            if isinstance(offline.get(key),(float,int)):assert offline[key]==pytest.approx(online[key]),key
            else:assert offline.get(key)==online.get(key),key
        assert offline["combat_id"] is None and len(offline["combat_reports"])==1
        assert offline["status"]!="hospital" and offline["health"]>0
    asyncio.run(run())


def test_surrender_cannot_take_victory_spoils_and_no_timer_eventually_releases(monkeypatch):
    db,core,app,clock=setup(monkeypatch)
    async def run():
        a,b,_=await ready(db,core)
        await db.combat_encounters.update_one({"id":"practice"},{"$set":{"rewards.coins":20,"defeat.coins_fraction":0.1}})
        await db.combat_enemies.update_one({"id":"sparring_partner"},{"$set":{"health":10}})
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url="http://test") as c:
            bid=(await post(c,"/combat/create",a[1],{"encounter_id":"practice"}))["id"]
            await post(c,f"/combat/{bid}/join",b[1]);await post(c,f"/combat/{bid}/begin",a[1])
            await post(c,f"/combat/{bid}/leave",a[1]);await post(c,f"/combat/{bid}/act",b[1],{"round":1,"action_id":"attack"})
            await c.get("/api/combat",headers=a[1])
            p=await db.players.find_one({"id":a[0]["id"]});assert p["cash"]==90
            p=await db.players.find_one({"id":b[0]["id"]});assert p["cash"]==120
            bid=(await post(c,"/combat/create",a[1],{"encounter_id":"road_bandits"}))["id"]
            clock[0]=NOW+timedelta(minutes=61)
            state=(await c.get("/api/combat",headers=a[1])).json()
            assert state["battle"] is None and state["reports"][0]["result"]=="cancelled"
    asyncio.run(run())


def test_animal_flight_and_custom_zero_cost_outcome(monkeypatch):
    db,core,app,clock=setup(monkeypatch)
    async def run():
        a,_,_=await ready(db,core)
        await db.combat_encounters.update_one({"id":"practice"},{"$set":{"opponents":[{"enemy_id":"wolf","count":1}]}})
        await db.combat_actions.update_one({"id":"intimidate"},{"$set":{"energy_cost":0,"outcomes":["intimidated"]}})
        await db.combat_outcomes.update_one({"id":"intimidated"},{"$set":{"effects.enemy_morale":-100}})
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url="http://test") as c:
            bid=(await post(c,"/combat/create",a[1],{"encounter_id":"practice"}))["id"]
            await post(c,f"/combat/{bid}/begin",a[1])
            await post(c,f"/combat/{bid}/act",a[1],{"round":1,"action_id":"surrender"},409)
            await post(c,f"/combat/{bid}/act",a[1],{"round":1,"action_id":"intimidate"})
            b=await db.combat_battles.find_one({"id":bid})
            assert b["enemies"][0]["status"]=="fled" and b["enemies"][0]["health"]==38
            p=await db.players.find_one({"id":a[0]["id"]});assert p["energy"]==100 and p["health"]==100
    asyncio.run(run())


def test_hungry_offline_member_does_not_keep_fighting(monkeypatch):
    db,core,app,clock=setup(monkeypatch)
    async def run():
        a,_,_=await ready(db,core)
        await db.config.update_one({"id":"global"},{"$set":{"combat.turn_timeout_seconds":60,"needs.hunger_health_loss_per_hour":6000,"needs.health_regen_per_hour":0}})
        await db.players.update_one({"id":a[0]["id"]},{"$set":{"hunger":100}})
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url="http://test") as c:
            bid=(await post(c,"/combat/create",a[1],{"encounter_id":"practice"}))["id"]
            await post(c,f"/combat/{bid}/begin",a[1])
            clock[0]=NOW+timedelta(seconds=61)
            state=(await c.get("/api/combat",headers=a[1])).json()
            assert state["battle"] is None
            battle=await db.combat_battles.find_one({"id":bid})
            assert battle["members"][a[0]["id"]]["status"]=="downed"
            assert battle["members"][a[0]["id"]]["actions_taken"]==0
            p=await db.players.find_one({"id":a[0]["id"]});assert p["status"]=="hospital"
    asyncio.run(run())


def test_support_resolves_first_and_capture_uses_game_minutes(monkeypatch):
    db,core,app,clock=setup(monkeypatch)
    async def run():
        a,b,_=await ready(db,core)
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app),base_url="http://test") as c:
            bid=(await post(c,"/combat/create",a[1],{"encounter_id":"practice"}))["id"]
            await post(c,f"/combat/{bid}/join",b[1]);await post(c,f"/combat/{bid}/begin",a[1])
            await post(c,f"/combat/{bid}/act",a[1],{"round":1,"action_id":"attack"})
            await post(c,f"/combat/{bid}/act",b[1],{"round":1,"action_id":"support","ally_id":a[0]["id"]})
            battle=await db.combat_battles.find_one({"id":bid})
            outcomes=[e for e in battle["log"] if e.get("outcome")]
            assert outcomes[0]["outcome"]=="rallied" and outcomes[1]["success_chance"]==pytest.approx(0.8)
            await post(c,f"/combat/{bid}/leave",a[1]);await post(c,f"/combat/{bid}/leave",b[1]);await c.get("/api/combat",headers=a[1])
            await db.config.update_one({"id":"global"},{"$set":{"time_scale":12}})
            bid=(await post(c,"/combat/create",a[1],{"encounter_id":"watch_arrest"}))["id"]
            await post(c,f"/combat/{bid}/begin",a[1]);await post(c,f"/combat/{bid}/leave",a[1])
            p=await db.players.find_one({"id":a[0]["id"]})
            assert p["status"]=="jail" and ge.parse_dt(p["jail_until"])==NOW+timedelta(minutes=5)
            assert p["cash"]==90
    asyncio.run(run())
