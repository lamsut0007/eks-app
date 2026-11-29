# eks-app

Notes app running on EKS at https://eks.viutils.com. pnpm + Turborepo monorepo.

- `apps/web`: Next.js 16, standalone build. Server components call the api over cluster DNS.
- `apps/api`: Fastify 5 on Node 24. Notes in RDS PostgreSQL, uploads to S3 with presigned URLs, jobs to SQS.
- `apps/api/src/worker.ts`: SQS consumer, same image as the api, different ServiceAccount and IAM role. Failed jobs retry up to 5 times, then the note is marked `failed` and the message lands in the DLQ.
- `packages/shared`: zod schemas and types used by both.

Infra in [eks-infra](https://github.com/lamsut0007/eks-infra), manifests in [eks-gitops](https://github.com/lamsut0007/eks-gitops).

### Request path
Browser to Cloudflare, Cloudflare to the NLB, then Traefik (Gateway API). `/api/*` goes to the api Service, everything else to web. Uploads skip the cluster and go straight to S3.

### AWS access
No keys in the code or the manifests. Each ServiceAccount has a Pod Identity association, the SDK picks the credentials up on its own.

| ServiceAccount | Allowed |
|---|---|
| `api` | DB secret read, `s3:PutObject`/`GetObject` on `uploads/*`, `sqs:SendMessage` |
| `worker` | DB secret read, `s3:GetObject` on `uploads/*`, receive/delete on the queue |

The DB password is read from Secrets Manager at runtime and re-read every 5 minutes, so RDS rotation does not need a redeploy.

### API
| Method | Path | |
|---|---|---|
| GET | `/api/healthz` | Liveness |
| GET | `/api/readyz` | Readiness, checks the DB |
| GET | `/api/info` | Pod, node, version |
| GET | `/api/notes` | Last 50 notes |
| POST | `/api/notes` | Create, enqueues `note.created` |
| POST | `/api/uploads` | Presigned PUT URL |
| GET | `/api/notes/:id/attachment` | Redirect to a presigned GET URL |

### Local
```bash
pnpm install
pnpm --filter @eks-app/api dev     # :4000, in-memory store
pnpm --filter @eks-app/web dev     # :3000, proxies /api to :4000
```
With a local Postgres: `DATABASE_URL=postgres://... pnpm --filter @eks-app/api dev`.

### CI/CD
`.github/workflows/ci.yml`
- Every PR and push: lint, typecheck, test, build.
- Push to `main`: builds only the images whose code changed (`packages/` or the lockfile rebuilds both), pushes to ECR tagged with the commit SHA, then commits the new tag to `eks-gitops/apps/*.yaml`. Argo CD rolls it out.
- Manual run rebuilds both.

| Name | Type | |
|---|---|---|
| `AWS_REGION` | variable | |
| `AWS_ROLE_ARN` | variable | `eks-github-app` role, ECR push only |
| `GITOPS_DEPLOY_KEY` | secret | Write deploy key on `eks-gitops` |
| `DEPLOY_ENABLED` | variable | `true` once the cluster is up, gates image push and deploy |

Rollback: revert the tag commit in `eks-gitops`.

Dependabot opens weekly PRs for npm (minor and patch grouped), the Node base image and GitHub Actions.
