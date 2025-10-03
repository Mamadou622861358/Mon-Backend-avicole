/**
 * Configuration principale de l'application
 * Charge les variables d'environnement et exporte la configuration
 */

require("dotenv").config();

const config = {
  // Base de données
  mongodb: {
    uri: process.env.MONGODB_URI || null,
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    },
  },

  // JWT
  jwt: {
    secret: process.env.JWT_SECRET || "secret_jwt_par_defaut",
    refreshSecret:
      process.env.JWT_REFRESH_SECRET || "secret_refresh_par_defaut",
    expiresIn: process.env.JWT_EXPIRES_IN || "15m",
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  },

  // Serveur
  server: {
    port: process.env.PORT || 5000,
    nodeEnv: process.env.NODE_ENV || "development",
  },

  // Sécurité
  security: {
    bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS) || 12,
    rateLimit: {
      windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000, // 15 minutes
      maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    },
  },

  // Email configuration
  email: {
    from: {
      name: process.env.EMAIL_FROM_NAME || 'Guinée Avicole',
      address: process.env.EMAIL_FROM_ADDRESS || 'no-reply@guineeavicole.com'
    },
    smtp: {
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER || '',
        pass: process.env.SMTP_PASS || ''
      },
      // Désactiver la vérification du certificat en développement
      tls: {
        rejectUnauthorized: process.env.NODE_ENV === 'production'
      }
    },
    templatesDir: process.env.EMAIL_TEMPLATES_DIR || './src/views/emails',
    defaultLocale: process.env.EMAIL_DEFAULT_LOCALE || 'fr',
    // Désactiver l'envoi d'emails en développement
    sendEmails: process.env.NODE_ENV === 'production' && process.env.SEND_EMAILS !== 'false',
    testEmail: process.env.TEST_EMAIL || ''
  },

  // Application settings
  app: {
    name: process.env.APP_NAME || 'Guinée Avicole',
    url: process.env.APP_URL || 'http://localhost:3000',
    supportEmail: process.env.SUPPORT_EMAIL || 'support@guineeavicole.com',
    companyName: process.env.COMPANY_NAME || 'Guinée Avicole',
    companyAddress: process.env.COMPANY_ADDRESS || 'Conakry, République de Guinée'
  },

  // Uploads
  upload: {
    path: process.env.UPLOAD_PATH || "./uploads",
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 5242880, // 5MB
    maxFiles: parseInt(process.env.MAX_FILES) || 5,
    allowedTypes: {
      images: {
        mimeTypes: ['image/jpeg', 'image/png'],
        extensions: ['.jpg', '.jpeg', '.png'],
        maxSize: 5242880, // 5MB
      },
      documents: {
        mimeTypes: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
        extensions: ['.pdf', '.doc', '.docx'],
        maxSize: 10485760, // 10MB
      }
    },
    products: {
      path: "uploads/products",
      maxFiles: 5,
      minFiles: 1,
      allowedTypes: ['images'],
      thumbnailSize: {
        width: 300,
        height: 300
      }
    },
    farms: {
      path: "uploads/farms",
      maxFiles: 10,
      minFiles: 1,
      allowedTypes: ['images'],
      thumbnailSize: {
        width: 800,
        height: 600
      }
    },
    profiles: {
      path: "uploads/profiles",
      maxFiles: 1,
      allowedTypes: ['images'],
      thumbnailSize: {
        width: 200,
        height: 200
      }
    },
    documents: {
      path: "uploads/documents",
      maxFiles: 3,
      allowedTypes: ['documents'],
    }
  },

  // CORS
  cors: {
    origin: process.env.CORS_ORIGIN || [
      "http://localhost:3000",
      "http://localhost:3001",
      "http://localhost:3002",
      "http://localhost:3003",
      "http://localhost:3004",
      "http://localhost:3005",
      "http://localhost:3006",
      "http://localhost:3007",
      "http://localhost:3008",
      "http://localhost:3009",
      "http://localhost:3010",
    ],
  },
};

module.exports = config;
