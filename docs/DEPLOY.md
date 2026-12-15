# Déploiement envisagé sous Linux

Aucune publication effectuée. Cette configuration est à valider sur une machine Docker de test. Utiliser une VM Linux sur Proxmox avec Docker Engine et le plugin Compose. Depuis la racine du jeu, exécuter les commandes suivantes.

```sh
docker compose config
docker compose up -d --build
docker compose ps
curl -f http://127.0.0.1:8080/health
docker compose logs -f --tail=80
```

Le service web écoute sur la boucle locale de la VM, port 8080 ou IRONFALL_PORT dans .env. Le service arena reste sur le réseau interne Compose. Nginx sert les fichiers locaux et relaie les routes /health et /play. Conserver l’en-tête Host sur toute la chaîne de proxy.

## HTTPS et WSS

Exemple de configuration Caddy sur la même VM, à utiliser seulement après accord de publication, configuration DNS et ouverture maîtrisée des ports publics 80 et 443.

```caddyfile
medieval.galaup.tech {
    reverse_proxy 127.0.0.1:8080
}
```

En HTTPS, le client utilise wss sur le même domaine. Vérifier la négociation HTTP 101 dans deux navigateurs et le certificat. Références [Caddy reverse_proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy) et [proxy WebSocket Nginx](https://nginx.org/en/docs/http/websocket.html).

Pour un test sans Docker, installer Node 24, exécuter npm install --ignore-scripts puis npm run build et npm start. Le serveur combiné répond sur 127.0.0.1:5173 par défaut. Ne pas exposer le serveur de développement.

## Exploitation

Prévenir les joueurs avant une mise à jour. La commande docker compose down envoie un signal d’arrêt. Le processus Node ferme les connexions avec le code 1001 et libère les simulations. Les parties sont en mémoire et ne survivent pas au redémarrage. La reprise fonctionne sur la même instance pendant 45 secondes de coupure. Prévoir des limites de connexions au proxy, une politique d’accès et des essais de charge avant toute ouverture publique. Les journaux n’incluent ni code de salon ni jeton de reprise. Le redémarrage automatique concerne les sorties de processus. Les contrôles de santé n’effectuent pas eux-mêmes de redémarrage.
