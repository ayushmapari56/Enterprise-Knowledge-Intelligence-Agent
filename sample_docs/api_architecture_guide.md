# DOC-ARCH-202: Payment Gateway & Core API Architecture

## 1. Service Overview and Ownership
The Payment Gateway Service (`payment-core-api`) processes UPI, card, and net-banking settlements across India. It is owned by the Payments Platform Squad and deployed on Kubernetes in the `ap-south-1` (Mumbai) region with a target availability SLA of 99.95%.

## 2. Deployment Pipeline and Rollback Execution
All production releases to `payment-core-api` use blue-green deployments managed by Harness CI/CD. If automated canary checks detect an HTTP 5xx error rate exceeding 5% for more than 2 consecutive minutes, engineers must execute the instant rollback command `harness pipeline rollback --service payment-core-api --env prod` and freeze further deployments until an RCA is signed off.

## 3. Database and Rate-Limiting Constraints
Transaction state is persisted in PostgreSQL 16 with synchronous multi-AZ replication, while idempotency keys are cached in Redis Cluster with a 24-hour TTL. Public checkout endpoints enforce a strict rate limit of 120 requests per minute per API key, returning `HTTP 429 Too Many Requests` with a `Retry-After` header when exceeded.

## 4. Security and Audit Logging
All internal service-to-service traffic requires mutual TLS (mTLS) certificates rotated every 30 days. Every payment state transition emits an immutable audit event containing `trace_id`, `merchant_id`, and `latency_ms` to the central observability cluster.