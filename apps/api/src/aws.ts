import { S3Client } from "@aws-sdk/client-s3";
import { SQSClient } from "@aws-sdk/client-sqs";
import { SecretsManagerClient } from "@aws-sdk/client-secrets-manager";
import { config } from "./config.js";

// No keys here: the SDK picks up Pod Identity credentials from the agent on the node
export const s3 = new S3Client({ region: config.region });
export const sqs = new SQSClient({ region: config.region });
export const secrets = new SecretsManagerClient({ region: config.region });
