const env = process.env;

export const config = {
  port: Number(env.PORT ?? 4000),
  version: env.APP_VERSION ?? "dev",
  pod: env.POD_NAME ?? "local",
  node: env.NODE_NAME ?? "local",
  region: env.AWS_REGION ?? "ap-southeast-1",
  publicOrigin: env.PUBLIC_ORIGIN ?? "http://localhost:3000",

  db: {
    enabled: env.DB_ENABLED === "true",
    host: env.DB_HOST ?? "",
    port: Number(env.DB_PORT ?? 5432),
    name: env.DB_NAME ?? "app",
    secretArn: env.DB_SECRET_ARN ?? "",
    // Local only, in the cluster the password comes from Secrets Manager
    url: env.DATABASE_URL,
    caFile: env.DB_CA_FILE ?? "/app/certs/rds-global-bundle.pem",
  },

  uploadsBucket: env.UPLOADS_BUCKET ?? "",
  jobsQueueUrl: env.JOBS_QUEUE_URL ?? "",
};

export type Config = typeof config;
