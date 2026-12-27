# Alex Morgan

Remote, UTC-5 · Austin, TX  
alex.morgan@example.com | [linkedin.com/in/alex-morgan-example](https://linkedin.com/in/alex-morgan-example) | [github.com/alexmorgan-example](https://github.com/alexmorgan-example)

## Summary

Backend and AI systems engineer with six years building high-throughput payment infrastructure, developer tooling, and agentic systems. Combines production reliability work (latency, authentication, observability) with hands-on AI engineering: Model Context Protocol servers, retrieval indexes, evaluation harnesses, and local open-weight model workflows. Focused on systems where deterministic guarantees and model-driven automation meet.

## Experience

### Senior Backend Engineer

**Mar 2023 - Present**

**Northstar Payments - Remote** · 1,100+ commits across 17 repositories

**Scope:** payment authorisation, wallet ledgers, third-party KYC integrations, query performance, and internal agent tooling.

- Reduced worst-case payment-query latency on the highest-traffic service from roughly 58 seconds to under one second by migrating AWS-hosted .NET services from MySql.Data to MySqlConnector and tuning composite indexes on the ledger tables.
- Designed and rolled out JWT, OAuth 2.0 and OpenID Connect authentication with RBAC/ABAC authorization across 12 payment services and admin tooling, keeping every production-bound service free of high or critical Snyk findings for 18 consecutive months.
- Integrated Stripe and PayPal payment and KYC adapters, including provider-specific request/response mapping, idempotency keys, retry policies, and reconciliation reports for the finance team.
- Built an internal Rust MCP server exposing 11 bounded browser and desktop tools with deny-by-default permissions, target-locked actions, and a structured audit trail; adopted by 40+ engineering teams.
- Introduced OpenAPI contract validation and DbUp versioned schema migrations into CI, cutting production migration incidents by 75% over two years.
- Mentored four engineers through design reviews and incident postmortems; authored the service reliability playbook used across the payments group.

### Backend Engineer

**Jul 2020 - Feb 2023**

**Cedar Analytics - Austin, TX**

**Scope:** reporting APIs, data pipelines, and developer productivity.

- Shipped ASP.NET Core reporting endpoints with EF Core, xUnit test coverage and coverlet reporting, serving 2.4 million requests per month at 99.95% availability.
- Eliminated N+1 queries on the three highest-cost reporting endpoints, cutting average response time by 63% and database CPU utilisation by 28% during peak billing runs.
- Built a Dockerised local development stack and GitHub Actions CI pipeline that reduced onboarding time for new engineers from five days to under one day.
- Diagnosed and resolved production incidents through SQL query plans and service logs, documenting root causes in a searchable postmortem index.

### Junior Developer

**Jun 2019 - Jun 2020**

**Harbor Digital - Austin, TX**

- Maintained REST APIs and internal admin tools in C# and TypeScript; wrote integration tests and migrated legacy JSON logging to structured logs.
- Automated deployment steps with PowerShell and Bash, reducing manual release checklists from 22 steps to four.

## Technical Skills

**Languages:** C#, TypeScript, JavaScript, Python, Rust, SQL, PowerShell, Bash

**Backend & Cloud:** ASP.NET Core, .NET 8, REST, OpenAPI, microservices, EF Core, Pomelo, MySQL/MariaDB, SQLite, Redis, RabbitMQ, AWS (S3, CodeDeploy), Docker, GitHub Actions, CI/CD, Nginx, Linux

**AI & Agent Systems:** Model Context Protocol (MCP), retrieval-augmented generation (SQLite FTS5/BM25), prompt and context engineering, eval harnesses, local open-weight models (Qwen, Gemma, DeepSeek) via Ollama, LM Studio and llama.cpp

**Security & Quality:** OAuth 2.0, OIDC, JWT, RBAC/ABAC, OWASP Top 10, Snyk, xUnit, coverlet, property-based testing, Git

## Selected Projects

- **Ledger MCP** - a single Rust binary giving agents read-only, auditable access to local financial reports; 11 published tools, 46 deprecated compatibility aliases, deny-by-default clipboard and focus behaviour.
- **Recall Index** - a SQLite FTS5/BM25 memory index for read-only agent recall with atomic cache rebuild, node:test coverage, and deterministic retrieval benchmarks.
- **Release Doctor** - a pre-flight CI checker that validates schema migrations, OpenAPI diffs and secret scanning before deployment; adopted across 17 repositories.

## Education

**Example State University** - BS Computer Science (2016 - 2020) · Dean's List (2018 - 2020)

## Certifications

[Google IT Automation with Python](https://example.com/certificates/python) - Coursera (EXAMPLE-1234)  
[API Security Fundamentals](https://example.com/certificates/api-security) - APIsec (EXAMPLE-5678)  
[OWASP API Security Top 10](https://example.com/certificates/owasp-api) - APIsec (EXAMPLE-9012)
