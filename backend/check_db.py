import sqlite3

conn = sqlite3.connect('botola.db')
cur = conn.cursor()

cur.execute("SELECT name FROM sqlite_master WHERE type='table'")
print('Tables:', [r[0] for r in cur.fetchall()])

try:
    cur.execute('SELECT COUNT(*) FROM standings')
    print('Standings rows:', cur.fetchone()[0])
except Exception as e:
    print('Standings error:', e)

try:
    cur.execute('SELECT COUNT(*) FROM teams')
    print('Teams rows:', cur.fetchone()[0])
except Exception as e:
    print('Teams error:', e)

try:
    cur.execute('SELECT * FROM seasons')
    print('Seasons:', cur.fetchall())
except Exception as e:
    print('Seasons error:', e)

conn.close()
