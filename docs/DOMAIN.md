# 🌐 Domaine personnalisé (alizos.linkpc.net)

Aliz-OS est servi par **GitHub Pages** et marche à deux adresses en même temps :

- `https://happybug01.github.io/Aliz-OS/` (sous-dossier projet)
- `https://alizos.linkpc.net/` (domaine perso, racine — grâce au fichier `CNAME` à la racine du dépôt et à des chemins 100 % relatifs)

## Étapes (faites une fois)

1. **Dépôt GitHub** → Settings → Pages → **Custom domain** = `alizos.linkpc.net` → Save → cocher **Enforce HTTPS** (certificat Let’s Encrypt auto, quelques minutes à quelques heures)
2. **DNS** chez le fournisseur du domaine (ici DNSExit / freedomain.one, NS `ns10-13.dnsexit.com`) — panneau web : dnsexit.com → My Domains → `alizos.linkpc.net` → DNS :
   - **supprimer** l'ancien enregistrement A (`alizos.linkpc.net → <IP perso>`) sinon le site répondra en round-robin entre chez toi et GitHub
   - ajouter 4 enregistrements **A**, hôte `@` (ou `alizos.linkpc.net.`), vers les IPs GitHub Pages, TTL `00:05` :
     `185.199.108.153` · `185.199.109.153` · `185.199.110.153` · `185.199.111.153`
   - (optionnel) 4 **AAAA** : `2606:50c0:8000::153` · `2606:50c0:8001::153` · `2606:50c0:8002::153` · `2606:50c0:8003::153`
   - **garder** le CNAME `www.alizos.linkpc.net → alizos.linkpc.net` tel quel
3. Vérifier : `nslookup alizos.linkpc.net` puis ouvrir `https://alizos.linkpc.net/`

## Via l’API DNS (DNSExit)

Clé « DNS API Key » créée dans le panneau (Settings → DNS API Key), puis :

```bash
curl -H 'Content-Type: application/json' -d '{
  "apikey": "<CLE>",
  "domain": "alizos.linkpc.net",
  "add": [
    {"type":"A","name":"@","content":"185.199.108.153","ttl":5},
    {"type":"A","name":"@","content":"185.199.109.153","ttl":5},
    {"type":"A","name":"@","content":"185.199.110.153","ttl":5},
    {"type":"A","name":"@","content":"185.199.111.153","ttl":5}
  ]
}' https://api.dnsexit.com/dns/
# → {"code":0,"message":"Success"}   (code 2 = clé invalide, code 6 = domaine pas à toi
#   → dans ce cas essaie "domain":"linkpc.net" avec "name":"alizos")
```

⚠️ Révoquer la clé API juste après (elle a des droits d’écriture sur la zone).

## Notes

- Le workflow Pages déploie `path: .` : le fichier `CNAME` est donc aussi servi (utile pour les projets sans domaine configuré dans les Settings).
- Le cache CDN de GitHub Pages peut retenir l’ancien `index.html` ~10 min → bump de version (`node scripts/bust.mjs`) + **Ctrl+F5** côté utilisateur.
