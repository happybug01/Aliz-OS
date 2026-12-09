# 🌐 Domaine personnalisé (alizos.jo3.org)

Aliz-OS est servi par **GitHub Pages** et marche à deux adresses en même temps :

- `https://happybug01.github.io/Aliz-OS/` (sous-dossier projet)
- `https://alizos.jo3.org/` (domaine perso, racine — grâce au fichier `CNAME` à la racine du dépôt et à des chemins 100 % relatifs)

## Étapes (faites une fois)

1. **Dépôt GitHub** → Settings → Pages → **Custom domain** = `alizos.jo3.org` → Save → cocher **Enforce HTTPS** (certificat Let’s Encrypt auto, quelques minutes à quelques heures)
2. **DNS** chez le fournisseur du domaine (ici DNSExit / freedomain.one, NS `ns10-13.dnsexit.com`) : 4 enregistrements **A** à la racine de `alizos.jo3.org` pointant vers les IPs GitHub Pages :
   - `185.199.108.153` · `185.199.109.153` · `185.199.110.153` · `185.199.111.153` (TTL 300 s conseillé)
3. Vérifier : `nslookup alizos.jo3.org` puis ouvrir `https://alizos.jo3.org/`

## Via l’API DNS (DNSExit)

Clé « DNS API Key » créée dans le panneau (Settings → DNS API Key), puis :

```bash
curl -H 'Content-Type: application/json' -d '{
  "apikey": "<CLE>",
  "domain": "jo3.org",
  "add": [
    {"type":"A","name":"alizos","content":"185.199.108.153","ttl":5},
    {"type":"A","name":"alizos","content":"185.199.109.153","ttl":5},
    {"type":"A","name":"alizos","content":"185.199.110.153","ttl":5},
    {"type":"A","name":"alizos","content":"185.199.111.153","ttl":5}
  ]
}' https://api.dnsexit.com/dns/
# → {"code":0,"message":"Success"}   (code 2 = clé invalide)
```

⚠️ Révoquer la clé API juste après (elle a des droits d’écriture sur la zone).

## Notes

- Le workflow Pages déploie `path: .` : le fichier `CNAME` est donc aussi servi (utile pour les projets sans domaine configuré dans les Settings).
- Le cache CDN de GitHub Pages peut retenir l’ancien `index.html` ~10 min → bump de version (`node scripts/bust.mjs`) + **Ctrl+F5** côté utilisateur.
