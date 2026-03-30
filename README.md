# Bricoloc POC

POC réalisé dans le cadre du projet Bricoloc

# Architecture

<img width="953" height="784" alt="image" src="https://github.com/user-attachments/assets/d2e9277a-d18f-42d0-a9bc-c473c57270c2" />

# Stack technique
Services catalogue et location : Nodejs +express
Base de données: postgresql 16 pour chaque service
Message broker: RabbitMQ pour la communication asynchrone entre les services
Orchestration: minikube(k8s en local) 
Monitoring: Prometheus + Grafana

# Workflow
Le client consulte le catalogue -> GET /api/tools
Le client réserve un outil -> POST /api/reservations
Le service Location publie un évènement (réservation) dans RabbitMQ
Le service Catalogue consomme l'évènement et met à jour son stock

# Orchestration
Chaque service est déployé avec deux réplicas, si un pod tombe Kubernetes le détecte grâce à la route /api/health et le récréer automatiquement
<img width="918" height="321" alt="image" src="https://github.com/user-attachments/assets/8fcbadcf-3e3f-422d-ba02-18c2ee9b6db7" />
<img width="1664" height="838" alt="image" src="https://github.com/user-attachments/assets/7673d3e7-8e8b-4ff0-8a6e-d539d8e3f196" />

# Monitoring
Chaque service contient une route /metrics pour permettre à Prometheus de récupérer ces données toutes les 15 secondes, avec Grafana on peut afficher un dashboard en temps réel sur les informations des requêtes.
<img width="1537" height="1026" alt="image" src="https://github.com/user-attachments/assets/5f22554c-3e0e-4692-a2e7-f736a7352b2d" />

# Setup
prérequis:
- Docker
- Minikube
- kubectl
- node.js 24

1. Démarrer minikube

   minikube start

2. Build les images dans minikube
   
   eval $(minikube docker-env)
   cd catalogue-service
   docker build -t bricoloc/catalogue-service:latest .
   cd ../location-service
   docker build -t bricoloc/location-service:latest .
   cd ..
   

   
3. Déployer avec kubectl (l'api pour communiquer avec k8s)

   kubectl apply -f k8s/namespace.yml
   kubectl apply -f k8s/catalogue/
   kubectl apply -f k8s/location/
   kubectl apply -f k8s/rabbitmq/
   kubectl apply -f k8s/prometheus/
   kubectl apply -f k8s/grafana/


4. Vérifier les pods

   kubectl -n bricoloc get pods
   
6. Accéder aux services

   minikube -n bricoloc service catalogue-service --url
   minikube -n bricoloc service location-service --url
   
