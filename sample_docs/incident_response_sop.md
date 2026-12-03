# SOP-ENG-014: Production Incident Response & Escalation

## 1. Purpose and Scope
This Standard Operating Procedure defines the mandatory response workflow for production service degradations, API outages, and database incidents across all backend services. It applies to all on-call engineers, SREs, and engineering managers.

## 2. Incident Severity Classification
- **SEV-1 (Critical):** Complete production outage, payment failure, or confirmed data breach affecting more than 10% of active users. Initial response SLA is 10 minutes.
- **SEV-2 (Major):** Core feature degradation or elevated API error rate (>5% HTTP 5xx responses) with no immediate workaround. Initial response SLA is 30 minutes.
- **SEV-3 (Minor):** Non-critical bug or isolated background job delay with minimal user impact. Initial response SLA is 4 business hours.

## 3. Escalation Matrix and Rollback Policy
If a SEV-1 incident is not mitigated within 20 minutes, the primary on-call engineer must page the Secondary SRE Lead and the Engineering Director. Any incident caused by a recent deployment must trigger an immediate automated rollback via the CI/CD pipeline before root-cause debugging begins.

## 4. Post-Incident Review (RCA)
All SEV-1 and SEV-2 incidents require a blameless Root Cause Analysis (RCA) document submitted within 48 hours of resolution. The RCA must include an exact UTC timeline, affected API endpoints, and preventive action items.