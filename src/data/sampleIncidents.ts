import { parseRawLogs } from '../lib/logEngine.ts';
import type { IncidentAnalysis } from '../types/incident.ts';

export const SAMPLE_CHECKOUT_LOGS = `2026-12-11T14:00:12.104Z INFO  [edge-gateway] Routed POST /api/v2/checkout trace_id=tr-88120a latency=34ms
2026-12-11T14:00:44.219Z INFO  [order-engine] Acquired db connection pool_used=18/50 trace_id=tr-88121b latency=22ms
2026-12-11T14:02:05.812Z WARN  [postgres-primary] Long-running lock detected on table=inventory_reservations wait_ms=940ms pid=44812
2026-12-11T14:02:18.004Z WARN  [order-engine] Connection pool saturation crossing 82% threshold pool_used=41/50 latency=410ms
2026-12-11T14:04:01.331Z ERROR [order-engine] Timeout waiting for available connection from hikari-pool-1 after 3000ms trace_id=tr-88401c latency=3004ms
  at com.traceon.orders.PoolManager.borrowConnection(PoolManager.java:142)
  at com.traceon.orders.CheckoutHandler.reserveInventory(CheckoutHandler.java:88)
2026-12-11T14:04:04.510Z ERROR [order-engine] Timeout waiting for available connection from hikari-pool-1 after 3000ms trace_id=tr-88402d latency=3009ms
2026-12-11T14:04:19.120Z WARN  [payment-ledger] Upstream order-engine slow response latency=2840ms trace_id=tr-88411f
2026-12-11T14:06:03.742Z ERROR [payment-ledger] Idempotency lock expired while waiting on order reservation trace_id=tr-88501a latency=4120ms
2026-12-11T14:06:14.991Z FATAL [order-engine] HikariPool-1 connection starvation — 50/50 connections active, 184 threads waiting latency=5200ms
2026-12-11T14:06:22.118Z ERROR [edge-gateway] Upstream 504 Gateway Timeout on POST /api/v2/checkout service=order-engine latency=5002ms trace_id=tr-88512c
2026-12-11T14:06:29.402Z ERROR [edge-gateway] Upstream 504 Gateway Timeout on POST /api/v2/checkout service=order-engine latency=5005ms trace_id=tr-88519d
2026-12-11T14:08:08.554Z ERROR [notification-worker] Failed dispatching receipt webhook: upstream order state UNKNOWN trace_id=tr-88601e latency=1920ms
2026-12-11T14:08:19.772Z WARN  [redis-cache] Cache stampede fallback triggered for key=cart:hot-skus miss_rate=64% latency=140ms
2026-12-11T14:08:44.011Z ERROR [order-engine] Timeout waiting for available connection from hikari-pool-1 after 3000ms trace_id=tr-88645a latency=3012ms
2026-12-11T14:10:02.180Z INFO  [postgres-primary] Terminated blocking batch analytics query pid=44812 duration=478200ms
2026-12-11T14:10:25.442Z INFO  [order-engine] Pool usage normalizing pool_used=19/50 latency=48ms
2026-12-11T14:10:48.902Z INFO  [edge-gateway] POST /api/v2/checkout 200 OK latency=41ms trace_id=tr-88901z`;

export const SAMPLE_AUTH_LOGS = `2026-12-11T09:10:01.100Z INFO  [auth-service] Scheduled JWKS key rotation started key_id=kid-2026-12b latency=18ms
2026-12-11T09:10:15.402Z WARN  [redis-cache] Pub/Sub invalidation packet dropped on shard-02 retry=1 latency=112ms
2026-12-11T09:12:03.880Z ERROR [edge-gateway] JWT signature verification failed: unknown kid=kid-2026-12b trace_id=tr-51029a latency=14ms
2026-12-11T09:12:04.112Z ERROR [edge-gateway] JWT signature verification failed: unknown kid=kid-2026-12b trace_id=tr-51030b latency=12ms
2026-12-11T09:12:19.540Z ERROR [billing-api] Rejected internal service token 401 Unauthorized issuer=auth-service trace_id=tr-51044c latency=25ms
2026-12-11T09:14:02.210Z FATAL [edge-gateway] Auth rejection spike > 42% of edge traffic; circuit-breaker half-open latency=190ms
2026-12-11T09:14:18.600Z WARN  [auth-service] JWKS cache TTL still serving stale kid-2026-11a across 6 edge pods latency=42ms
2026-12-11T09:14:40.912Z ERROR [user-profile] Session hydration failed due to upstream 401 on /oauth/userinfo trace_id=tr-51120e latency=68ms
2026-12-11T09:16:10.305Z INFO  [auth-service] Force-flushed edge JWKS cache and restored dual-key grace window latency=31ms
2026-12-11T09:16:45.100Z INFO  [edge-gateway] JWT verification success rate recovered to 99.94% latency=16ms`;

export const SAMPLE_KAFKA_LOGS = `2026-12-11T19:30:04.100Z INFO  [ingest-collector] Partition batch ingested topic=telemetry-events count=12400 latency=45ms
2026-12-11T19:32:12.400Z WARN  [kafka-bus] Consumer group lag rising on telemetry-workers lag=184000 latency=210ms
2026-12-11T19:32:44.820Z WARN  [telemetry-worker] Heap utilization at 91% during avro schema deserialization latency=890ms
2026-12-11T19:34:02.115Z ERROR [telemetry-worker] java.lang.OutOfMemoryError: Java heap space in BatchAggregator.flush trace_id=tr-99102a latency=4200ms
  at io.traceon.ingest.BatchAggregator.flush(BatchAggregator.java:214)
  at io.traceon.ingest.KafkaLoop.poll(KafkaLoop.java:93)
2026-12-11T19:34:18.550Z FATAL [telemetry-worker] Pod telemetry-worker-7 OOMKilled (exit code 137), rebalancing consumer group latency=6100ms
2026-12-11T19:36:05.104Z ERROR [kafka-bus] Consumer rebalance storm: 12 partitions unassigned for 38000ms latency=3800ms
2026-12-11T19:36:33.902Z ERROR [search-index] Bulk index write stalled waiting on upstream telemetry-worker stream trace_id=tr-99210c latency=2400ms
2026-12-11T19:38:15.220Z INFO  [telemetry-worker] Reduced max.poll.records from 5000 to 500 and bumped heap limit to 4Gi latency=95ms
2026-12-11T19:38:55.002Z INFO  [kafka-bus] Consumer group stabilized lag=1200 latency=62ms`;

export const SAMPLE_DATASETS = [
  {
    id: 'checkout-db-pool',
    label: 'Checkout DB Connection Pool Exhaustion',
    category: 'Database & Pool Cascade',
    severity: 'P1' as const,
    rawLogs: SAMPLE_CHECKOUT_LOGS,
  },
  {
    id: 'auth-jwks-cascade',
    label: 'Auth JWKS Key Rotation Cache Drift',
    category: 'Identity & Edge Auth',
    severity: 'P1' as const,
    rawLogs: SAMPLE_AUTH_LOGS,
  },
  {
    id: 'kafka-oom-rebalance',
    label: 'Kafka Consumer OOM & Rebalance Storm',
    category: 'Streaming & Memory',
    severity: 'P2' as const,
    rawLogs: SAMPLE_KAFKA_LOGS,
  },
];

function buildSampleIncidents(): IncidentAnalysis[] {
  const checkoutParsed = parseRawLogs(SAMPLE_CHECKOUT_LOGS);
  const authParsed = parseRawLogs(SAMPLE_AUTH_LOGS);
  const kafkaParsed = parseRawLogs(SAMPLE_KAFKA_LOGS);

  const checkoutIncident: IncidentAnalysis = {
    id: 'inc-checkout-pool-01',
    title: 'Checkout API 504 Cascade from PostgreSQL Row Lock & HikariPool Starvation',
    severity: 'P1',
    status: 'Mitigated',
    sourceType: 'sample',
    sourceLabel: 'Simulated Sample · E-Commerce Checkout',
    createdAt: '2026-12-11T14:02:05Z',
    durationLabel: '10m 36s',
    summary:
      'An unindexed analytics batch query (pid=44812) held a long-running lock on inventory_reservations, starving order-engine HikariPool-1 (50/50 active connections, 184 waiting threads) and cascading 504 timeouts across edge-gateway and payment-ledger.',
    confidence: 96,
    aiStatus: 'verified',
    rawLogs: SAMPLE_CHECKOUT_LOGS,
    parsedLogs: checkoutParsed.parsedLogs,
    metrics: checkoutParsed.metrics,
    rootCauseHypotheses: [
      {
        id: 'rc-1',
        title: 'Long-Running Analytics Lock Exhausted Order-Engine Connection Pool',
        probability: 96,
        confidenceLabel: 'High',
        mechanism: 'Table Lock Contention -> Connection Pool Starvation -> Downstream 504 Cascade',
        summary:
          'Batch query pid=44812 acquired a conflicting lock on inventory_reservations at 14:02:05Z for 478.2s. Order-engine threads held HikariPool-1 connections waiting on DB locks, hitting 50/50 saturation at 14:06:14Z.',
        affectedServices: ['postgres-primary', 'order-engine', 'edge-gateway', 'payment-ledger'],
        evidenceLineNumbers: [3, 4, 5, 11, 17],
        evidenceSnippets: [
          'Long-running lock detected on table=inventory_reservations wait_ms=940ms pid=44812',
          'HikariPool-1 connection starvation — 50/50 connections active, 184 threads waiting',
          'Terminated blocking batch analytics query pid=44812 duration=478200ms',
        ],
      },
      {
        id: 'rc-2',
        title: 'Secondary Amplification via Redis Cart Cache Stampede',
        probability: 28,
        confidenceLabel: 'Medium',
        mechanism: 'Cache Miss Surge -> Increased DB Read Pressure',
        summary:
          'At 14:08:19Z redis-cache logged a 64% miss rate on cart:hot-skus, adding extra read queries during pool recovery.',
        affectedServices: ['redis-cache', 'order-engine'],
        evidenceLineNumbers: [15],
        evidenceSnippets: [
          'Cache stampede fallback triggered for key=cart:hot-skus miss_rate=64%',
        ],
        contradictingNotes:
          'Occurred 4 minutes after initial pool timeout Errors (14:04:01Z); acts as an amplifier rather than the primary trigger.',
      },
    ],
    timeline: [
      {
        id: 'tl-1',
        timestamp: '14:02:05.812Z',
        service: 'postgres-primary',
        phase: 'Trigger',
        severity: 'WARN',
        title: 'Inventory table lock contention initiated',
        detail: 'Batch analytics query pid=44812 began holding locks on inventory_reservations (wait_ms=940ms).',
        evidenceLineNumber: 3,
        latencyMs: 940,
      },
      {
        id: 'tl-2',
        timestamp: '14:02:18.004Z',
        service: 'order-engine',
        phase: 'Precursor',
        severity: 'WARN',
        title: 'HikariPool-1 crosses 82% saturation',
        detail: 'Pool utilization jumped from 18/50 to 41/50 active connections with 410ms latency.',
        evidenceLineNumber: 4,
        latencyMs: 410,
      },
      {
        id: 'tl-3',
        timestamp: '14:04:01.331Z',
        service: 'order-engine',
        phase: 'Cascade',
        severity: 'ERROR',
        title: 'Connection borrow timeouts begin (3000ms)',
        detail: 'PoolManager.borrowConnection exhausted 3000ms wait timeout on checkout reserveInventory calls.',
        evidenceLineNumber: 5,
        latencyMs: 3004,
      },
      {
        id: 'tl-4',
        timestamp: '14:06:14.991Z',
        service: 'order-engine',
        phase: 'Impact',
        severity: 'FATAL',
        title: 'Full connection pool starvation & 504 Gateway Timeouts',
        detail: '50/50 connections locked, 184 threads queued; edge-gateway began emitting 504 responses and payment-ledger idempotency locks expired.',
        evidenceLineNumber: 11,
        latencyMs: 5200,
      },
      {
        id: 'tl-5',
        timestamp: '14:10:02.180Z',
        service: 'postgres-primary',
        phase: 'Recovery',
        severity: 'INFO',
        title: 'Blocking query terminated & pool normalized',
        detail: 'Terminated pid=44812 after 478,200ms; order-engine pool recovered to 19/50 and checkout latency dropped to 41ms.',
        evidenceLineNumber: 17,
        latencyMs: 41,
      },
    ],
    anomalies: [
      {
        id: 'anom-1',
        metric: 'DB Connection Pool Utilization',
        service: 'order-engine',
        baseline: '32% (16/50)',
        observed: '100% (50/50 + 184 queued)',
        deviation: '+6.4σ',
        severity: 'critical',
        description: 'Complete exhaustion of HikariPool-1 capacity within 4 minutes of initial lock warning.',
      },
      {
        id: 'anom-2',
        metric: 'Checkout P95 Latency',
        service: 'edge-gateway',
        baseline: '38ms',
        observed: '5,005ms',
        deviation: '131x baseline',
        severity: 'critical',
        description: 'Edge gateway breached 5s upstream timeout SLA while waiting on order-engine.',
      },
      {
        id: 'anom-3',
        metric: 'Hot-SKU Cache Miss Rate',
        service: 'redis-cache',
        baseline: '4.2%',
        observed: '64.0%',
        deviation: '+15.2x',
        severity: 'warning',
        description: 'TTL expiration overlapped with retry storm, compounding database load.',
      },
    ],
    consequences: [
      {
        id: 'cons-1',
        area: 'Checkout Conversion & Revenue Flow',
        blastRadius: '4 core services degraded (edge-gateway, order-engine, payment-ledger, notification-worker)',
        userImpact: 'Customers attempting POST /api/v2/checkout experienced 504 timeouts and delayed receipt emails.',
        slaRisk: '99.95% monthly availability budget burned by 38% during the 10-minute window.',
        affectedServices: ['edge-gateway', 'order-engine', 'payment-ledger', 'notification-worker'],
        estimatedErrorBudgetBurn: '38.4% of monthly SLA budget',
      },
      {
        id: 'cons-2',
        area: 'Payment Idempotency & Reconciliation',
        blastRadius: 'payment-ledger lock queue',
        userImpact: 'Idempotency locks timed out at 4120ms, requiring automatic reconciliation sweep.',
        slaRisk: 'Elevated risk of duplicate retry attempts from mobile clients.',
        affectedServices: ['payment-ledger'],
        estimatedErrorBudgetBurn: '14.2% ledger retry overhead',
      },
    ],
    evidenceGraph: {
      nodes: [
        { id: 'gn-1', label: 'Analytics Query pid=44812', kind: 'trigger', service: 'postgres-primary', detail: 'Held write lock on inventory_reservations for 478.2s', evidenceCount: 2 },
        { id: 'gn-2', label: 'HikariPool-1 Exhaustion', kind: 'mechanism', service: 'order-engine', detail: '50/50 connections active, 184 threads blocked >3000ms', evidenceCount: 5 },
        { id: 'gn-3', label: 'Idempotency Lock Expiry', kind: 'failure', service: 'payment-ledger', detail: 'Order reservation stalls triggered 4120ms lock expiry', evidenceCount: 2 },
        { id: 'gn-4', label: 'Edge 504 Timeout Cascade', kind: 'cascade', service: 'edge-gateway', detail: 'Upstream timeouts on POST /api/v2/checkout', evidenceCount: 2 },
        { id: 'gn-5', label: 'Checkout Failure & Receipt Lag', kind: 'impact', service: 'notification-worker', detail: 'Customer checkout failures and webhook dispatch errors', evidenceCount: 1 },
      ],
      edges: [
        { id: 'ge-1', source: 'gn-1', target: 'gn-2', label: 'Row lock blocks queries' },
        { id: 'ge-2', source: 'gn-2', target: 'gn-3', label: 'Stalls reservation RPC' },
        { id: 'ge-3', source: 'gn-2', target: 'gn-4', label: 'Exceeds 5s gateway timeout' },
        { id: 'ge-4', source: 'gn-4', target: 'gn-5', label: 'Drops downstream receipts' },
      ],
    },
    serviceTopology: {
      nodes: [
        { id: 'edge-gateway', label: 'edge-gateway', role: 'gateway', status: 'degraded', errorRatePct: 40.0, p95LatencyMs: 5005, rps: 1420, dependencies: ['order-engine'] },
        { id: 'order-engine', label: 'order-engine', role: 'service', status: 'failing', errorRatePct: 66.7, p95LatencyMs: 5200, rps: 980, dependencies: ['postgres-primary', 'redis-cache'] },
        { id: 'payment-ledger', label: 'payment-ledger', role: 'service', status: 'degraded', errorRatePct: 50.0, p95LatencyMs: 4120, rps: 620, dependencies: ['order-engine', 'postgres-primary'] },
        { id: 'postgres-primary', label: 'postgres-primary', role: 'database', status: 'failing', errorRatePct: 22.0, p95LatencyMs: 940, rps: 2100, dependencies: [] },
        { id: 'redis-cache', label: 'redis-cache', role: 'cache', status: 'degraded', errorRatePct: 12.0, p95LatencyMs: 140, rps: 4800, dependencies: [] },
        { id: 'notification-worker', label: 'notification-worker', role: 'queue', status: 'degraded', errorRatePct: 35.0, p95LatencyMs: 1920, rps: 310, dependencies: ['order-engine'] },
      ],
      edges: [
        { id: 'te-1', source: 'edge-gateway', target: 'order-engine', protocol: 'gRPC', status: 'failing', latencyMs: 5005 },
        { id: 'te-2', source: 'order-engine', target: 'postgres-primary', protocol: 'TCP/PG', status: 'failing', latencyMs: 3009 },
        { id: 'te-3', source: 'order-engine', target: 'redis-cache', protocol: 'RESP3', status: 'congested', latencyMs: 140 },
        { id: 'te-4', source: 'payment-ledger', target: 'order-engine', protocol: 'gRPC', status: 'failing', latencyMs: 4120 },
        { id: 'te-5', source: 'notification-worker', target: 'order-engine', protocol: 'HTTP', status: 'congested', latencyMs: 1920 },
      ],
    },
    remediations: [
      {
        id: 'rem-1',
        title: 'Enforce Statement Timeout & Isolate Batch Analytics to Read Replica',
        priority: 'Immediate',
        ownerRole: 'Database Reliability',
        estimatedRecovery: '2 minutes',
        description: 'Prevent analytical queries from acquiring locks on transactional primary tables.',
        snippetTitle: 'PostgreSQL Session Guardrail (SQL)',
        snippetCode: `ALTER ROLE analytics_batch SET statement_timeout = '15s';\nALTER ROLE analytics_batch SET default_transaction_read_only = on;\n-- Route reporting pool to postgres-read-replica-02:5432`,
        verificationSteps: [
          'Confirm pg_stat_activity shows zero locks > 5s on inventory_reservations',
          'Verify HikariPool-1 active connections stay below 45% under peak checkout traffic',
        ],
      },
      {
        id: 'rem-2',
        title: 'Add Adaptive Circuit Breaker & Lower Borrow Timeout on HikariPool-1',
        priority: 'Short-Term',
        ownerRole: 'Checkout Platform',
        estimatedRecovery: '15 minutes',
        description: 'Fail fast at 800ms rather than queuing 184 threads up to the 5s gateway limit.',
        snippetTitle: 'Hikari & Resilience4j Config (YAML)',
        snippetCode: `spring:\n  datasource:\n    hikari:\n      connection-timeout: 800\n      maximum-pool-size: 65\n      leak-detection-threshold: 2000`,
        verificationSteps: [
          'Run chaos test with 1.5s simulated DB lock and confirm P95 stays < 950ms',
          'Verify circuit breaker trips cleanly without starving worker threads',
        ],
      },
      {
        id: 'rem-3',
        title: 'Implement Request Coalescing (Singleflight) on Hot-SKU Redis Keys',
        priority: 'Long-Term',
        ownerRole: 'Core Infrastructure',
        estimatedRecovery: '1 sprint',
        description: 'Eliminate cache stampedes during simultaneous TTL expiration across checkout pods.',
        snippetTitle: 'Singleflight Cache Loader (TypeScript)',
        snippetCode: `const inflight = new Map<string, Promise<SkuStock>>();\nexport async function getHotSku(sku: string) {\n  if (inflight.has(sku)) return inflight.get(sku)!;\n  const req = loadFromCacheOrDb(sku).finally(() => inflight.delete(sku));\n  inflight.set(sku, req);\n  return req;\n}`,
        verificationSteps: [
          'Simulate cache flush under 2,000 RPS and confirm DB queries stay bounded to 1 per key',
        ],
      },
    ],
    suggestedInvestigationSteps: [
      'Inspect pg_stat_statements for analytics_batch queries touching inventory_reservations.',
      'Correlate HikariPool-1 wait queue spikes with edge-gateway 504 timestamps.',
      'Audit payment-ledger idempotency records between 14:04Z and 14:10Z for partial commits.',
    ],
    suggestedCopilotQuestions: [
      'Explain the exact causal chain between pid=44812 and the edge-gateway 504s.',
      'Which log lines prove that redis-cache was an amplifier rather than root cause?',
      'Generate an executive postmortem for this checkout outage.',
      'What happens if we cap HikariPool timeout at 800ms?',
    ],
  };

  const authIncident: IncidentAnalysis = {
    id: 'inc-auth-jwks-02',
    title: 'Edge 401 Surge from JWKS Key Rotation Cache Invalidation Drop',
    severity: 'P1',
    status: 'Resolved',
    sourceType: 'sample',
    sourceLabel: 'Simulated Sample · Identity & Edge Auth',
    createdAt: '2026-12-11T09:10:01Z',
    durationLabel: '6m 44s',
    summary:
      'During scheduled JWKS key rotation to kid-2026-12b, a dropped Redis Pub/Sub invalidation packet left 6 edge pods serving stale keys, triggering 42% 401 rejections across edge-gateway, billing-api, and user-profile.',
    confidence: 94,
    aiStatus: 'verified',
    rawLogs: SAMPLE_AUTH_LOGS,
    parsedLogs: authParsed.parsedLogs,
    metrics: authParsed.metrics,
    rootCauseHypotheses: [
      {
        id: 'rc-auth-1',
        title: 'Dropped Redis Pub/Sub Invalidation Caused Stale Edge JWKS Caches',
        probability: 94,
        confidenceLabel: 'High',
        mechanism: 'Pub/Sub Packet Loss -> Asymmetric Key Mismatch -> 401 Auth Cascade',
        summary:
          'auth-service rotated active signing key to kid-2026-12b at 09:10:01Z while redis-cache shard-02 dropped the invalidation broadcast at 09:10:15Z.',
        affectedServices: ['redis-cache', 'auth-service', 'edge-gateway', 'billing-api', 'user-profile'],
        evidenceLineNumbers: [1, 2, 3, 7, 9],
        evidenceSnippets: [
          'Pub/Sub invalidation packet dropped on shard-02 retry=1',
          'JWT signature verification failed: unknown kid=kid-2026-12b',
          'JWKS cache TTL still serving stale kid-2026-11a across 6 edge pods',
        ],
      },
    ],
    timeline: [
      {
        id: 'tl-a1',
        timestamp: '09:10:01.100Z',
        service: 'auth-service',
        phase: 'Trigger',
        severity: 'INFO',
        title: 'JWKS rotation activated kid-2026-12b',
        detail: 'Auth service began signing new tokens with rotated key kid-2026-12b.',
        evidenceLineNumber: 1,
      },
      {
        id: 'tl-a2',
        timestamp: '09:10:15.402Z',
        service: 'redis-cache',
        phase: 'Precursor',
        severity: 'WARN',
        title: 'Cache invalidation packet dropped',
        detail: 'Redis Pub/Sub shard-02 dropped key refresh event.',
        evidenceLineNumber: 2,
      },
      {
        id: 'tl-a3',
        timestamp: '09:12:03.880Z',
        service: 'edge-gateway',
        phase: 'Cascade',
        severity: 'ERROR',
        title: 'Unknown key ID rejections across edge & billing',
        detail: 'Edge pods without refreshed JWKS rejected valid tokens with 401 Unauthorized.',
        evidenceLineNumber: 3,
      },
      {
        id: 'tl-a4',
        timestamp: '09:14:02.210Z',
        service: 'edge-gateway',
        phase: 'Impact',
        severity: 'FATAL',
        title: '42% auth rejection spike',
        detail: 'Circuit breaker entered half-open state; user-profile hydration failed.',
        evidenceLineNumber: 6,
      },
      {
        id: 'tl-a5',
        timestamp: '09:16:10.305Z',
        service: 'auth-service',
        phase: 'Recovery',
        severity: 'INFO',
        title: 'JWKS cache flushed & dual-key grace restored',
        detail: 'Edge verification recovered to 99.94%.',
        evidenceLineNumber: 9,
      },
    ],
    anomalies: [
      {
        id: 'anom-a1',
        metric: '401 Unauthorized Rate',
        service: 'edge-gateway',
        baseline: '0.08%',
        observed: '42.0%',
        deviation: '525x baseline',
        severity: 'critical',
        description: 'Immediate surge in JWT verification errors following key rotation.',
      },
    ],
    consequences: [
      {
        id: 'cons-a1',
        area: 'API Authentication & Session Continuity',
        blastRadius: 'edge-gateway, billing-api, user-profile',
        userImpact: '42% of authenticated requests failed during the 4-minute key mismatch window.',
        slaRisk: 'High-visibility login & checkout token failure.',
        affectedServices: ['edge-gateway', 'billing-api', 'user-profile'],
        estimatedErrorBudgetBurn: '21.5% of monthly auth SLA',
      },
    ],
    evidenceGraph: {
      nodes: [
        { id: 'ga-1', label: 'JWKS Rotation kid-2026-12b', kind: 'trigger', service: 'auth-service', detail: 'New key began signing immediately', evidenceCount: 1 },
        { id: 'ga-2', label: 'Redis Pub/Sub Drop', kind: 'mechanism', service: 'redis-cache', detail: 'Shard-02 dropped cache flush signal', evidenceCount: 1 },
        { id: 'ga-3', label: 'Stale JWKS on 6 Edge Pods', kind: 'failure', service: 'edge-gateway', detail: 'Unknown kid rejections (401)', evidenceCount: 3 },
        { id: 'ga-4', label: 'Downstream Billing & Profile 401', kind: 'impact', service: 'billing-api', detail: '42% traffic rejected at gateway', evidenceCount: 2 },
      ],
      edges: [
        { id: 'gae-1', source: 'ga-1', target: 'ga-3', label: 'Tokens signed with new kid' },
        { id: 'gae-2', source: 'ga-2', target: 'ga-3', label: 'Prevented JWKS cache refresh' },
        { id: 'gae-3', source: 'ga-3', target: 'ga-4', label: 'Propagated 401 errors' },
      ],
    },
    serviceTopology: {
      nodes: [
        { id: 'edge-gateway', label: 'edge-gateway', role: 'gateway', status: 'failing', errorRatePct: 42.0, p95LatencyMs: 190, rps: 2300, dependencies: ['auth-service', 'billing-api', 'user-profile'] },
        { id: 'auth-service', label: 'auth-service', role: 'service', status: 'degraded', errorRatePct: 8.0, p95LatencyMs: 42, rps: 840, dependencies: ['redis-cache'] },
        { id: 'redis-cache', label: 'redis-cache', role: 'cache', status: 'degraded', errorRatePct: 4.5, p95LatencyMs: 112, rps: 3100, dependencies: [] },
        { id: 'billing-api', label: 'billing-api', role: 'service', status: 'failing', errorRatePct: 38.0, p95LatencyMs: 25, rps: 420, dependencies: ['auth-service'] },
        { id: 'user-profile', label: 'user-profile', role: 'service', status: 'degraded', errorRatePct: 34.0, p95LatencyMs: 68, rps: 910, dependencies: ['auth-service'] },
      ],
      edges: [
        { id: 'tae-1', source: 'edge-gateway', target: 'auth-service', protocol: 'HTTPS/JWKS', status: 'failing', latencyMs: 42 },
        { id: 'tae-2', source: 'auth-service', target: 'redis-cache', protocol: 'PubSub', status: 'congested', latencyMs: 112 },
        { id: 'tae-3', source: 'edge-gateway', target: 'billing-api', protocol: 'REST', status: 'failing', latencyMs: 25 },
        { id: 'tae-4', source: 'edge-gateway', target: 'user-profile', protocol: 'REST', status: 'congested', latencyMs: 68 },
      ],
    },
    remediations: [
      {
        id: 'rem-a1',
        title: 'Enforce 24h Dual-Key Publish Grace Window Before Signing',
        priority: 'Immediate',
        ownerRole: 'Identity Security',
        estimatedRecovery: '5 minutes',
        description: 'Publish new public keys to JWKS 24 hours before activating them for JWT signing.',
        snippetTitle: 'Rotation Policy (JSON)',
        snippetCode: `{\n  "publishLeadTimeHours": 24,\n  "fallbackFetchOnUnknownKid": true,\n  "minFetchCooldownSeconds": 10\n}`,
        verificationSteps: [
          'Verify edge-gateway performs on-demand JWKS refresh when encountering an unknown kid',
        ],
      },
    ],
    suggestedInvestigationSteps: [
      'Verify why on-demand JWKS fallback fetch did not trigger on unknown kid.',
      'Inspect Redis Pub/Sub packet drops on shard-02.',
    ],
    suggestedCopilotQuestions: [
      'Why did 6 edge pods miss the JWKS rotation?',
      'Draft a zero-downtime key rotation runbook.',
    ],
  };

  const kafkaIncident: IncidentAnalysis = {
    id: 'inc-kafka-oom-03',
    title: 'Telemetry Worker OOMKilled & Kafka Consumer Rebalance Storm',
    severity: 'P2',
    status: 'Investigating',
    sourceType: 'sample',
    sourceLabel: 'Simulated Sample · Streaming Pipeline',
    createdAt: '2026-12-11T19:30:04Z',
    durationLabel: '8m 51s',
    summary:
      'High-volume Avro batch deserialization (max.poll.records=5000) caused Java heap exhaustion (OOMKilled exit 137) on telemetry-worker-7, triggering a 38-second consumer rebalance storm and stalling search-index ingestion.',
    confidence: 92,
    aiStatus: 'verified',
    rawLogs: SAMPLE_KAFKA_LOGS,
    parsedLogs: kafkaParsed.parsedLogs,
    metrics: kafkaParsed.metrics,
    rootCauseHypotheses: [
      {
        id: 'rc-k1',
        title: 'Oversized Kafka Poll Batch Triggered Worker OOM & Rebalance Loop',
        probability: 92,
        confidenceLabel: 'High',
        mechanism: '5000-Record Poll Batch -> Heap Exhaustion -> OOMKilled -> Rebalance Storm',
        summary:
          'BatchAggregator.flush held 5,000 deserialized Avro payloads concurrently in heap, exhausting JVM memory and forcing continuous Kafka consumer group rebalances.',
        affectedServices: ['telemetry-worker', 'kafka-bus', 'search-index'],
        evidenceLineNumbers: [3, 4, 7, 8],
        evidenceSnippets: [
          'Heap utilization at 91% during avro schema deserialization',
          'OutOfMemoryError: Java heap space in BatchAggregator.flush',
          'Pod telemetry-worker-7 OOMKilled (exit code 137), rebalancing consumer group',
        ],
      },
    ],
    timeline: [
      {
        id: 'tl-k1',
        timestamp: '19:32:12.400Z',
        service: 'kafka-bus',
        phase: 'Precursor',
        severity: 'WARN',
        title: 'Consumer lag crosses 184,000 events',
        detail: 'Ingestion volume spike overloaded worker batch loop.',
        evidenceLineNumber: 2,
      },
      {
        id: 'tl-k2',
        timestamp: '19:34:02.115Z',
        service: 'telemetry-worker',
        phase: 'Trigger',
        severity: 'ERROR',
        title: 'Java heap space exhausted in BatchAggregator.flush',
        detail: 'Avro deserialization exceeded JVM heap ceiling.',
        evidenceLineNumber: 4,
      },
      {
        id: 'tl-k3',
        timestamp: '19:34:18.550Z',
        service: 'telemetry-worker',
        phase: 'Cascade',
        severity: 'FATAL',
        title: 'Pod OOMKilled & 38s partition rebalance storm',
        detail: '12 partitions remained unassigned while remaining pods struggled with backlog.',
        evidenceLineNumber: 7,
      },
      {
        id: 'tl-k4',
        timestamp: '19:38:15.220Z',
        service: 'telemetry-worker',
        phase: 'Recovery',
        severity: 'INFO',
        title: 'Poll batch capped to 500 & heap increased to 4Gi',
        detail: 'Consumer lag dropped from 184,000 to 1,200.',
        evidenceLineNumber: 10,
      },
    ],
    anomalies: [
      {
        id: 'anom-k1',
        metric: 'Consumer Group Lag',
        service: 'kafka-bus',
        baseline: '450 msgs',
        observed: '184,000 msgs',
        deviation: '408x baseline',
        severity: 'critical',
        description: 'Rebalance loop halted partition offset commits for 38 seconds.',
      },
    ],
    consequences: [
      {
        id: 'cons-k1',
        area: 'Observability & Search Freshness',
        blastRadius: 'telemetry-worker, kafka-bus, search-index',
        userImpact: 'Real-time log search indexing delayed by ~9 minutes.',
        slaRisk: 'Ingest freshness SLO breached (target < 30s).',
        affectedServices: ['telemetry-worker', 'kafka-bus', 'search-index'],
        estimatedErrorBudgetBurn: '18.0% ingest freshness SLO',
      },
    ],
    evidenceGraph: {
      nodes: [
        { id: 'gk-1', label: 'Ingest Burst 12.4k/batch', kind: 'trigger', service: 'ingest-collector', detail: 'Sudden Avro payload burst', evidenceCount: 1 },
        { id: 'gk-2', label: 'Heap 91% -> OOMKilled', kind: 'mechanism', service: 'telemetry-worker', detail: 'max.poll.records=5000 exceeded heap', evidenceCount: 3 },
        { id: 'gk-3', label: '38s Partition Rebalance', kind: 'cascade', service: 'kafka-bus', detail: '12 partitions unassigned', evidenceCount: 2 },
        { id: 'gk-4', label: 'Search Index Write Stall', kind: 'impact', service: 'search-index', detail: 'Indexing pipeline stalled 9m', evidenceCount: 1 },
      ],
      edges: [
        { id: 'gke-1', source: 'gk-1', target: 'gk-2', label: 'Oversized poll batch' },
        { id: 'gke-2', source: 'gk-2', target: 'gk-3', label: 'Pod exit code 137' },
        { id: 'gke-3', source: 'gk-3', target: 'gk-4', label: 'Upstream stream halted' },
      ],
    },
    serviceTopology: {
      nodes: [
        { id: 'ingest-collector', label: 'ingest-collector', role: 'gateway', status: 'healthy', errorRatePct: 0, p95LatencyMs: 45, rps: 3400, dependencies: ['kafka-bus'] },
        { id: 'kafka-bus', label: 'kafka-bus', role: 'queue', status: 'degraded', errorRatePct: 18.0, p95LatencyMs: 3800, rps: 3400, dependencies: [] },
        { id: 'telemetry-worker', label: 'telemetry-worker', role: 'service', status: 'failing', errorRatePct: 50.0, p95LatencyMs: 6100, rps: 1200, dependencies: ['kafka-bus', 'search-index'] },
        { id: 'search-index', label: 'search-index', role: 'database', status: 'degraded', errorRatePct: 24.0, p95LatencyMs: 2400, rps: 980, dependencies: [] },
      ],
      edges: [
        { id: 'tke-1', source: 'ingest-collector', target: 'kafka-bus', protocol: 'Kafka', status: 'normal', latencyMs: 45 },
        { id: 'tke-2', source: 'telemetry-worker', target: 'kafka-bus', protocol: 'Kafka Poll', status: 'failing', latencyMs: 3800 },
        { id: 'tke-3', source: 'telemetry-worker', target: 'search-index', protocol: 'HTTP Bulk', status: 'congested', latencyMs: 2400 },
      ],
    },
    remediations: [
      {
        id: 'rem-k1',
        title: 'Bound Kafka max.poll.records and Enable Cooperative Sticky Assignor',
        priority: 'Immediate',
        ownerRole: 'Streaming Platform',
        estimatedRecovery: '5 minutes',
        description: 'Cap in-memory batch size and avoid stop-the-world consumer group rebalances.',
        snippetTitle: 'Kafka Consumer Config (Properties)',
        snippetCode: `max.poll.records=500\nmax.poll.interval.ms=300000\npartition.assignment.strategy=org.apache.kafka.clients.consumer.CooperativeStickyAssignor`,
        verificationSteps: [
          'Monitor JVM old-gen heap < 65% under 2x ingest replay',
        ],
      },
    ],
    suggestedInvestigationSteps: [
      'Inspect Avro payload size distribution for telemetry-events topic.',
      'Switch consumer group to CooperativeStickyAssignor to prevent global stop-the-world pauses.',
    ],
    suggestedCopilotQuestions: [
      'How did max.poll.records=5000 trigger the rebalance storm?',
      'Generate a remediation runbook for Kafka OOM prevention.',
    ],
  };

  return [checkoutIncident, authIncident, kafkaIncident];
}

export const INITIAL_SAMPLE_INCIDENTS: IncidentAnalysis[] = buildSampleIncidents();
