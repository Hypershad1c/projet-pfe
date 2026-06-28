import requests

KEY = "1b195f5076msh7bccd66ad76edf1p1d8a6cjsn47f086bfac5a"

# Plan A — direct api-sports.io (uses x-apisports-key)
r = requests.get(
    "https://v3.football.api-sports.io/leagues",
    headers={"x-apisports-key": KEY},
    params={"name": "Botola Pro"}
)
print("Direct:", r.status_code, r.json())

# Plan B — via RapidAPI (uses x-rapidapi-key + different host)
r2 = requests.get(
    "https://flashscore4.p.rapidapi.com",
    headers={
        "x-rapidapi-key": KEY,
        "x-rapidapi-host": "flashscore4.p.rapidapi.com"
    },
    params={"name": "Botola Pro"}
)
print("RapidAPI:", r2.status_code, r2.json())