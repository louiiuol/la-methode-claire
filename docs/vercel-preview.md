# Déploiements preview Netlify / Vercel et API staging

Le dépôt reçoit actuellement des Deploy Previews Netlify. Les deux fournisseurs
sont supportés (Netlify CONTEXT et Vercel VERCEL_ENV), sans modifier les domaines
ou paramètres des déploiements réels.

- Local : npm start utilise localhost:3333/api, inchangé.
- Netlify Deploy Preview et Branch Deploy : définir
  la variable publique de build LMC_PREVIEW_API_URL uniquement dans les contextes
  Deploy Previews / Branch deploys concernés. Le fichier netlify.toml utilise
  npm run build, sans modifier le dossier de publication. Vérifier les réglages
  existants de déploiement dans Netlify.
- Preview Server / Agent Runners : Netlify Preview Server utilise Netlify Dev et
  le serveur de développement du framework. Notre `npm start` conserve l'API
  localhost ; ce parcours n'est pas configuré ni validé pour le staging. La
  sélection staging ci-dessus ne s'applique que si `npm run build` est exécuté.
- Vercel Preview si utilisé : même variable uniquement dans Preview. vercel.json
  fournit npm run build comme commande par défaut. Activer les variables système.
- Utiliser l'URL HTTPS staging réelle (exemple fictif :
  https://vps.example.ts.net:8443/api). Le navigateur doit être connecté au VPN.
  URL absente, invalide ou contexte inconnu : le build échoue, sans fallback prod.
- Production (les deux fournisseurs) : https://lmc.louiiuol.dev/api, inchangé.
  La variable preview ne peut pas remplacer cette URL.
- Netlify Dev / Vercel Development : configuration Angular development.

Aucune clé ni secret n'est intégré au front. Le fichier Angular preview généré
est nettoyé après le build ; optimisation et hash routing préservés.
Les options Angular additionnelles sont transmises (`npm run build -- --base-href=/x/`),
mais `--configuration` / `-c` sont refusés : l'environnement choisit la configuration.
La CI construit de vrais bundles preview Vercel et Netlify avec une URL fictive,
vérifie l'absence de prod, puis valide la configuration de production Netlify.
Ne pas utiliser les anciennes previews déjà déployées avant la correction.
Une nouvelle preview réelle ne doit être testée qu'après la configuration de
l'URL HTTPS du VPS. La promotion de version prod est un chantier distinct.

Docs : https://docs.netlify.com/build/configure-builds/environment-variables/
Preview Server : https://docs.netlify.com/start/core-concepts/primitives/#preview-servers
