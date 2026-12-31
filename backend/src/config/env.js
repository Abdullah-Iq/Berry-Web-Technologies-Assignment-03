import "dotenv/config";

const list = (value) => (value || "").split(",").map((s) => s.trim()).filter(Boolean);

export const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction: process.env.NODE_ENV === "production",
  port: Number(process.env.PORT) || 5000,
  publicUrl: process.env.PUBLIC_API_URL || `http://localhost:${process.env.PORT || 5000}`,
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
  corsOrigins: list(process.env.CORS_ORIGINS || "http://localhost:5173"),
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID,
    serviceAccountPath: process.env.FIREBASE_SERVICE_ACCOUNT_PATH,
    serviceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY,
    model: process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001",
    dimensions: 768,
    minSimilarity: Number(process.env.SEMANTIC_MIN_SIMILARITY) || 0.6,
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY,
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
    currency: process.env.STRIPE_CURRENCY || "pkr",
  },
  googleMapsServerKey: process.env.GOOGLE_MAPS_SERVER_KEY,
};
