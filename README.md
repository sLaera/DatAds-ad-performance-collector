# **Architectural Design Documentation**

## **1. Overview**

The system is built using **NestJS** as the core framework, with **BullMQ + Redis** for distributed job queues, **TimescaleDB (PostgreSQL)** for time-series optimized storage, and **Kubernetes** for orchestration and autoscaling.

---

# **2. Job Scheduling Layer**

The scheduling layer is implemented using **NestJS CronJobs**.
Each advertising platform has its own polling frequency (e.g., every 5 minutes, 15 minutes, etc.). When a scheduler triggers, it **does not execute API calls directly**. Instead, it creates an **ingestion job** and pushes it into the BullMQ queue.

### **Benefits**

* Offloading actual API calls to workers ensures that scheduler failures do not block ingestion.
* The scheduling component is stateless and horizontally scalable.
* Clear separation between “when to run” and “what to run”.

---

# **3. Queue Layer (BullMQ + Redis)**

BullMQ (backed by Redis) acts as the central buffer between the scheduler, the API Poller, and the Data Processor.

We define multiple queues:

* **ingest-jobs** → for API poller workers
* **to-process-jobs** → raw data waiting for processing
* **dead-letter-jobs** → failed jobs after N retries

This queue-based decoupling is the foundation of system reliability.

### **Decoupling Advantages**

* Worker failures *never* cause data loss as long as Redis persists the job state.
* If external APIs are temporarily down, ingestion jobs can accumulate without blocking the system.
* Each worker type can scale independently based on load.
* Different workers can be added later (e.g., enrichment workers, anomaly detection) with zero impact on existing components.

---

# **4. API Poller (Worker)**

The API Poller is a dedicated NestJS worker that consumes jobs from the **ingest-jobs queue**. It is responsible for calling external advertising APIs using Axios.

### **Failure Handling**

* If an API call fails, the job is reinserted in the queue with an **exponential backoff delay**.
* After N failed attempts (configurable, typically 5), the job is moved to the **dead-letter queue**.
* Dead jobs can be inspected using a dashboard such as **BullBoard**.

### **Why this increases reliability**

* External API instability does not propagate to the rest of the system.
* Backoff prevents rate-limit storms and protects the downstream API.
* Workers can crash, restart, or scale without affecting job integrity.

---

# **5. Data Processor (Worker)**

The Data Processor consumes jobs from the **to-process queue**.
It performs:

* data normalization
* metric computation (CTR, CPC, ROAS)
* deduplication
* persistence into the database

### **Deduplication Strategy**

A **composite primary key** on *(api_source, ad_id, timestamp)* ensures that duplicate entries are automatically rejected during insertion—this simplifies logic and guarantees consistency.

### **Why this is modular and extensible**

* Additional processing pipelines can be added as separate queues and workers.
* Heavy computations can be moved to specialized worker pools.
* The ingestion pipeline supports future transformations (predictive modeling, AI-based optimization).

---

# **6. Storage Layer – PostgreSQL + TimescaleDB**

The system uses **PostgreSQL with TimescaleDB extension** to efficiently store and query time-series advertising data.

### **Why TimescaleDB**

* Automatic **hypertable partitioning** by time → fast inserts and queries
* **Compression policies** reduce storage and improve I/O
* **Retention policies** automatically clean old data
* **Continuous aggregates** offer materialized metric views for fast real-time queries

### **Why PostgreSQL (instead of NoSQL)**

* Strong consistency guarantees (ACID)
* Excellent support for aggregate queries used in API analytics
* Native constraints for deduplication
* Flexible SQL for multi-dimensional filtering (campaign, platform, date range)

Overall, Timescale optimizes the system for high ingestion rates and fast queries.

---

# **7. API Layer (NestJS + Redis Cache)**

The Query API Layer is a separate NestJS application exposing public endpoints:

* `GET /api/performance`
* `GET /api/top-performing`

To ensure low-latency responses, the API uses **Redis as a cache layer**, controlled via NestJS cache manager.

### **Behavior**

* Frequently-accessed queries (e.g., daily performance summaries) are cached.
* Cache keys expire automatically based on TTL.
* Heavy aggregates are served from TimescaleDB *only when necessary*.

### **Scalability**

* Redis Cache + Timescale continuous aggregates → extremely fast responses even under heavy load.

---

# **8. Deployment Strategy**

### **Docker**

A single Docker image is created for the entire codebase.
Different containers run different commands:

* `npm run start:api`
* `npm run start:poller`
* `npm run start:processor`
* `npm run start:scheduler`

This ensures consistent environment and simplicity in CI/CD.

### **Kubernetes Deployment**

K8s offers full control over scaling, monitoring, and fault isolation.

#### **Autoscaling**

* **API Pods** scale based on CPU (>70%)
* **Worker Pods** scale based on queue depth (e.g., ingest-jobs > 1000)

### **Managed Services**

* Redis Cluster → Elasticache
* PostgreSQL + Timescale → AWS RDS

---

# **9. Observability & Monitoring**

### **Logging**

* Winston + Morgan for structured logs
* Logs shipped to ELK or CloudWatch

### **Error Tracking**

* Bugsnag for capturing:

  * worker crashes
  * failed jobs
  * API failures
  * unhandled promise rejections

### **Queue Monitoring**

* BullBoard or Arena dashboard to inspect:

  * job throughput
  * failures
  * dead-letter queue
  * worker performance

### **Metrics Monitoring**

* Prometheus + Grafana (standard de facto)

---

# **10. Reliability and Scalability Summary**

### **Why the system is highly reliable**

* **Full decoupling** between ingestion, processing, and serving layers
* Queue-based architecture prevents cascading failures
* Workers can restart or scale with no data loss
* Backoff & dead-letter logic prevents system overload
* PostgreSQL/Timescale ensures data consistency and long-term stability

### **Why the system scales horizontally**

* Every component is independently deployable
* Worker pools can scale by queue pressure, not CPU usage
* API layer scales independently from processors and pollers
* Redis simplifies caching and message passing at scale
* Kubernetes HPA dynamically adds or removes pods according to real-time load

### **Why it's future-proof**

* Extremely modular: adding new data pipelines or ML workloads requires creating a new worker and a new queue
* Supports multiple platforms with different rates and data formats
* Can evolve into a distributed microservice architecture without code rewrite