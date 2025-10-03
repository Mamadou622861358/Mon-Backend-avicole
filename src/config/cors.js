/**
 * Configuration CORS pour l'API
 */

const whitelist = [
  'http://localhost:3000', // Frontend local
  'http://127.0.0.1:3000', // Alternative localhost
  // Ajoutez d'autres origines autorisées si nécessaire
];

const corsOptions = {
  origin: function (origin, callback) {
    // Autoriser les requêtes sans origine (comme les applications mobiles, Postman, etc.)
    if (!origin) return callback(null, true);
    
    // Vérifier si l'origine est dans la whitelist
    if (whitelist.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      console.warn('Tentative d\'accès non autorisée depuis l\'origine:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true, // Autoriser les cookies et les en-têtes d'authentification
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'Accept',
    'Origin',
    'Access-Control-Allow-Origin'
  ],
  exposedHeaders: ['Authorization', 'Content-Length', 'X-Foo', 'X-Bar'],
  optionsSuccessStatus: 200 // Pour les navigateurs qui ne supportent pas 204
};

module.exports = corsOptions;
