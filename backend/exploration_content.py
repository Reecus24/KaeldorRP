"""Owner-editable generation templates. All distances use one map field."""
EXPLORATION_CONFIG = {
    "enabled": True, "width": 32, "height": 24, "landscape_scale": 5,
    "site_chance": 0.09, "minutes_per_field": 1.5, "energy_per_field": 0.4,
    "vision_radius": 1, "discovery_xp": 5,
}
BIOMES = [
    {"id":"meadow","name":"Wiesenland","description":"Gras und Wildblumen säumen offene Pfade.","color":"#58744a","weight":4,"travel_multiplier":1,"actions":["field_work"],"encounters":[],"active":True},
    {"id":"forest","name":"Wald","description":"Zwischen alten Stämmen verliert sich der Weg im Unterholz.","color":"#244d38","weight":4,"travel_multiplier":1.4,"actions":["gather_herbs","track_game"],"encounters":["wolves","wild_boar"],"active":True},
    {"id":"hills","name":"Hügelland","description":"Grüne Rücken und felsige Senken bieten weite Ausblicke.","color":"#88835a","weight":2,"travel_multiplier":1.3,"actions":["track_game"],"encounters":["wild_boar"],"active":True},
    {"id":"mountains","name":"Gebirge","description":"Geröll und schmale Pässe verlangen einen sicheren Tritt.","color":"#858d88","weight":1.5,"travel_multiplier":2,"actions":["track_game"],"encounters":["wolves"],"active":True},
    {"id":"marsh","name":"Moor","description":"Dunst liegt über nassem Boden und silbernen Kräutern.","color":"#4b6960","weight":1,"travel_multiplier":1.8,"actions":["gather_herbs"],"encounters":["wild_boar"],"active":True},
    {"id":"shore","name":"Auen und Ufer","description":"Kleine Wasserläufe ziehen durch begehbare Auen.","color":"#538482","weight":1.5,"travel_multiplier":1.2,"actions":["gather_herbs"],"encounters":[],"active":True},
]
SITES = [
    {"id":"hamlet","name":"Weiler","description":"Rauch steigt aus wenigen Hütten. Reisende finden Arbeit und Gesellschaft.","weight":3,"biomes":["meadow","hills","shore"],"prefixes":["Birken","Linden","Falken","Sonnen"],"suffixes":["hain","furt","au","weiler"],"actions":["field_work","market_trade"],"encounters":["road_bandits"],"daily_events":True,"active":True},
    {"id":"ruins","name":"Ruine","description":"Zwischen überwachsenen Mauern liegen Spuren einer vergessenen Zeit.","weight":2,"biomes":[],"prefixes":["Die alte","Die versunkene","Die vergessene"],"suffixes":[" Wacht"," Kapelle"," Feste"],"actions":["gather_herbs","track_game"],"encounters":["wolves","road_bandits"],"daily_events":False,"active":True},
    {"id":"camp","name":"Lager","description":"Feuerstellen und ausgetretene Pfade verraten ein Lager abseits der Straße.","weight":2,"biomes":["forest","hills","mountains"],"prefixes":["Lager am","Zuflucht am"],"suffixes":[" Eichenhang"," Rabenfels"," Nebelgrund"],"actions":["track_game","practice_sleight"],"encounters":["road_bandits"],"daily_events":False,"active":True},
    {"id":"grove","name":"Kräuterhain","description":"An diesem geschützten Ort wachsen seltene Heilkräuter.","weight":2,"biomes":["forest","marsh","shore"],"prefixes":["Silber","Mond","Tau"],"suffixes":["grund","hain","lichtung"],"actions":["gather_herbs"],"encounters":["wild_boar"],"daily_events":False,"active":True},
    {"id":"crossroads","name":"Handelsrast","description":"Händler ruhen am Feuer. Kleine Geschäfte lassen sich auch fern der Städte schließen.","weight":1,"biomes":["meadow","hills","shore"],"prefixes":["Rast am","Herberge am"],"suffixes":[" Silberbach"," Wanderstein"," Erlenweg"],"actions":["market_trade","trade_contract"],"encounters":["road_bandits"],"daily_events":True,"active":True},
]
EXPLORATION_CONTENT={"atlas_biomes":("atlas_biomes",BIOMES),"atlas_sites":("atlas_sites",SITES)}
