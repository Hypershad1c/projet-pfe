# ⚽ Botola Secure Analytics

> Plateforme d'analyse football intelligente et sécurisée dédiée à la Botola Pro marocaine

![Tech Stack](https://img.shields.io/badge/Stack-Flask+React+sklearn-emerald)
![Security](https://img.shields.io/badge/Security-bcrypt+AES256+JWT+2FA-blue)
![League](https://img.shields.io/badge/League-Botola%20Pro%20🇲🇦-red)

---

## 🏗️ Architecture

```
botola-secure-analytics/
├── backend/                    # Flask REST API
│   ├── app.py                  # Application factory
│   ├── database.py             # SQLite / PostgreSQL layer
│   ├── routes/
│   │   ├── auth_routes.py      # Register, Login, JWT, 2FA
│   │   ├── team_routes.py      # Teams, Standings
│   │   ├── fixture_routes.py   # Fixtures, Results
│   │   ├── prediction_routes.py# ML Predictions
│   │   ├── security_routes.py  # Audit logs, Security stats
│   │   └── admin_routes.py     # Admin panel
│   ├── ml/
│   │   └── prediction_engine.py # Poisson + RF + Ensemble
│   ├── scraping/
│   │   └── scraper.py          # Soccerway / Transfermarkt / API-Football
│   ├── security/
│   │   └── security_service.py  # bcrypt, AES-256, TOTP, brute-force
│   ├── requirements.txt
│   └── .env.example
├── frontend/                   # React + Tailwind
│   └── src/
│       ├── pages/              # 10 pages complètes
│       ├── components/         # Layout, Sidebar, Navbar
│       └── services/           # API client, Zustand store
└── database/
    └── schema.sql              # PostgreSQL / SQLite schema
```

---

## 🚀 Installation rapide

### Backend (Python 3.10+)

```bash
cd backend

# Créer environnement virtuel
python -m venv venv
source venv/bin/activate        # Linux/Mac
# venv\Scripts\activate         # Windows

# Installer dépendances
pip install -r requirements.txt

# Configurer l'environnement
cp .env.example .env
# Éditer .env avec vos valeurs

# Lancer le serveur
python app.py
# API disponible sur http://localhost:5000
```

### Frontend (Node 18+)

```bash
cd frontend

# Installer dépendances
npm install

# Lancer en développement
npm start
# App disponible sur http://localhost:3000
```

---

## 🔌 API Documentation

### Authentification

| Méthode | Endpoint | Description | Auth |
|---------|----------|-------------|------|
| POST | `/api/auth/register` | Créer un compte | ❌ |
| POST | `/api/auth/login` | Connexion + JWT | ❌ |
| POST | `/api/auth/refresh` | Renouveler token | 🔄 |
| GET  | `/api/auth/me` | Profil utilisateur | ✅ |
| POST | `/api/auth/logout` | Déconnexion | ✅ |
| POST | `/api/auth/2fa/setup` | Générer QR 2FA | ✅ |
| POST | `/api/auth/2fa/confirm` | Activer 2FA | ✅ |
| POST | `/api/auth/2fa/disable` | Désactiver 2FA | ✅ |

### Teams & Fixtures

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/api/teams/` | Liste des équipes |
| GET | `/api/teams/:id` | Détail équipe + stats |
| GET | `/api/teams/standings` | Classement Botola Pro |
| GET | `/api/fixtures/` | Liste matchs (filtrables) |
| GET | `/api/fixtures/:id` | Détail match |
| GET | `/api/fixtures/upcoming` | Prochains matchs |

### Prédictions ML

| Méthode | Endpoint | Description | Auth |
|---------|----------|-------------|------|
| POST | `/api/predictions/predict` | Prédire un match | ✅ |
| POST | `/api/predictions/train` | Entraîner modèles | 👑 Admin |
| GET  | `/api/predictions/history` | Historique prédictions | ✅ |
| GET  | `/api/predictions/accuracy` | Précision des modèles | ❌ |

#### Exemple — Prédire un match

```bash
curl -X POST http://localhost:5000/api/predictions/predict \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"home_team_id": 1, "away_team_id": 2}'
```

**Réponse:**
```json
{
  "home_team": "Wydad AC",
  "away_team": "Raja CA",
  "ensemble": {
    "home_win_prob": 0.4821,
    "draw_prob": 0.2634,
    "away_win_prob": 0.2545,
    "predicted_winner": "home",
    "confidence_score": 0.73
  },
  "most_likely_score": { "home": 1, "away": 0 },
  "predicted_home_goals": 1.43,
  "predicted_away_goals": 0.98,
  "poisson": { ... },
  "ml": { ... }
}
```

### Sécurité & Admin

| Méthode | Endpoint | Description | Auth |
|---------|----------|-------------|------|
| GET | `/api/security/logs` | Journal d'événements | 👑 |
| GET | `/api/security/stats` | Statistiques sécurité | 👑 |
| GET | `/api/admin/dashboard` | Dashboard admin | 👑 |
| POST | `/api/admin/scrape` | Déclencher scraping | 👑 |
| GET | `/api/admin/users` | Liste utilisateurs | 👑 |

---

## 🧠 Modèles ML

### Modèle Poisson (Dixon-Coles)
- Estimation des paramètres attaque/défense par équipe
- Correction de corrélation pour les faibles scores
- Matrice de probabilité de score 8×8
- Expected Goals (xG) individuels

### Ensemble Machine Learning
- **Random Forest** (200 arbres, poids 50%)
- **Logistic Regression** (poids 25%)
- **Gradient Boosting** (poids 25%)

### Features utilisées
- Forme sur les 5 derniers matchs (pts/match)
- Moyenne buts marqués/encaissés
- Position au classement
- Taux de victoire domicile/extérieur
- Head-to-Head (10 dernières confrontations)
- Avantage domicile

---

## 🔒 Sécurité

| Mesure | Implémentation |
|--------|----------------|
| Hachage mots de passe | bcrypt (12 rounds) |
| Chiffrement données sensibles | AES-256-GCM |
| Authentification | JWT (access 1h + refresh 30j) |
| Double authentification | TOTP (RFC 6238) |
| Protection brute-force | Verrouillage après 5 échecs (15 min) |
| Détection IPs suspectes | Analyse taux d'échec par IP |
| Rate limiting | flask-limiter (200/h, 30/min) |
| Protection XSS | Sanitisation inputs + CSP headers |
| Protection SQL Injection | Requêtes paramétrées uniquement |
| Headers sécurité | HSTS, X-Frame-Options, X-XSS-Protection |
| Audit logging | Tous les événements auth journalisés |

---

## 🗄️ Base de données

- **Développement**: SQLite (automatique, aucune config)
- **Production**: PostgreSQL (configurer `DATABASE_URL`)

```bash
# PostgreSQL
DATABASE_URL=postgresql://user:password@localhost:5432/botola
```

---

## 🌐 Variables d'environnement

```env
SECRET_KEY=votre-cle-secrete-flask
JWT_SECRET_KEY=votre-cle-jwt
AES_KEY=cle-aes-exactement-32-caracteres!
BCRYPT_ROUNDS=12
DATABASE_URL=sqlite:///botola.db
MAX_LOGIN_ATTEMPTS=5
LOCKOUT_DURATION=900
CORS_ORIGINS=http://localhost:3000
API_FOOTBALL_KEY=votre-cle-api-football   # optionnel
```

---

## 📦 Stack technique

**Backend:** Python 3.10 · Flask 3 · JWT · bcrypt · pyotp · cryptography · scikit-learn · scipy · pandas · numpy · BeautifulSoup4

**Frontend:** React 18 · React Router 6 · Tailwind CSS 3 · Recharts · Framer Motion · Zustand · Axios · react-hot-toast

**ML:** Poisson (Dixon-Coles) · Random Forest · Logistic Regression · Gradient Boosting · StandardScaler

**Sécurité:** AES-256-GCM · bcrypt · TOTP · JWT RS256 · flask-limiter

---

## 📝 Crédits

Développé pour l'analyse de la **Botola Pro Maroc** 🇲🇦

> *"Football analytics meets cybersecurity"*
