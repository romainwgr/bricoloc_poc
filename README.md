# Bricoloc POC

POC réalisé dans le cadre du projet Bricoloc

---

## Architecture

<img width="953" height="784" alt="image" src="https://github.com/user-attachments/assets/d2e9277a-d18f-42d0-a9bc-c473c57270c2" />

---

## Stack technique

| Composant | Technologie |
|-----------|------------|
| Services catalogue et location | Node.js + Express |
| Base de données | PostgreSQL 16 (une par service) |
| Message broker | RabbitMQ (communication asynchrone entre les services) |
| Orchestration | Minikube (K8s en local) |
| Monitoring | Prometheus + Grafana |

---

## Workflow

1. Le client consulte le catalogue → `GET /api/tools`
2. Le client réserve un outil → `POST /api/reservations`
3. Le service Location publie un évènement (réservation) dans RabbitMQ
4. Le service Catalogue consomme l'évènement et met à jour son stock

---

## Orchestration

Chaque service est déployé avec deux réplicas, si un pod tombe Kubernetes le détecte grâce à la route `/api/health` et le recrée automatiquement.

Capture d'écran des différents pods :

<img width="918" height="321" alt="image" src="https://github.com/user-attachments/assets/8fcbadcf-3e3f-422d-ba02-18c2ee9b6db7" />

Capture d'écran de l'interface obtenue avec la commande `minikube dashboard` :

<img width="1664" height="838" alt="image" src="https://github.com/user-attachments/assets/7673d3e7-8e8b-4ff0-8a6e-d539d8e3f196" />

---

## Monitoring

Chaque service contient une route `/metrics` pour permettre à Prometheus de récupérer ces données toutes les 15 secondes, avec Grafana on peut afficher un dashboard en temps réel sur les informations des requêtes.

<img width="1537" height="1026" alt="image" src="https://github.com/user-attachments/assets/5f22554c-3e0e-4692-a2e7-f736a7352b2d" />

---

## Setup

### Strucutre

<img width="542" height="847" alt="image" src="https://github.com/user-attachments/assets/e9573c1a-3488-46f2-8e58-8218a11f5ef8" />

### Prérequis

- Docker
- Minikube
- kubectl
- Node.js 24

### 1. Démarrer Minikube

```bash
minikube start
```

### 2. Build les images dans Minikube

```bash
eval $(minikube docker-env)
cd catalogue-service
docker build -t bricoloc/catalogue-service:latest .
cd ../location-service
docker build -t bricoloc/location-service:latest .
cd ..
```

### 3. Déployer avec kubectl (l'api pour communiquer avec k8s)

```bash
kubectl apply -f k8s/namespace.yml
kubectl apply -f k8s/catalogue/
kubectl apply -f k8s/location/
kubectl apply -f k8s/rabbitmq/
kubectl apply -f k8s/prometheus/
kubectl apply -f k8s/grafana/
```

### 4. Vérifier les pods

```bash
kubectl -n bricoloc get pods
```

### 5. Accéder aux services

```bash
minikube -n bricoloc service catalogue-service --url
minikube -n bricoloc service location-service --url
```

### 6. Tester le scénario

```bash
# Vérifier le stock de l'outil 1
curl <URL_CATALOGUE>/api/tools/1

# Créer une réservation
curl -X POST <URL_LOCATION>/api/reservations \
  -H "Content-Type: application/json" \
  -d '{"client_name":"Romain","tool_id":1,"date_start":"2026-04-01","date_end":"2026-04-05"}'

# Re-vérifier le stock (il a baissé de 1)
curl <URL_CATALOGUE>/api/tools/1
```
