# **Project Architectural & Implementation Documentation**

## **Part 1: Architectural Design**

The system is designed following a microservices-inspired architecture using **NestJS** as the core framework. The primary objective is to ensure high availability, scalability, and fault tolerance through a decoupled, worker-based system.

### **Core Components**

* **NestJS Framework:** Provides the modular structure for the application.
* **BullMQ + Redis:** Acts as the messaging backbone, facilitating communication between the scheduler and various workers via distributed queues.
* **MongoDB:** Serves as the primary data store, utilizing its flexible schema to handle diverse advertising data formats and its native time-series capabilities for efficient metric storage.
* **Worker Separation:** The logic is split into dedicated workers (Pollers and Processors) to ensure that heavy I/O operations or data transformations do not block the main application or scheduling logic.

---

## **Part 2: Data Polling and Data Processing**

This phase focuses on the Data Polling and Data Processing, implemented in NestJS with **In-Memory MongoDB** database.

### **Key Features**

* **Multi-Platform Extensibility:** While the current implementation includes a dedicated service for calling **Facebook Ads APIs**, the architecture is designed to be easily extended to **Google Ads** and **TikTok Ads**.
* **Flexible Parameters:** The polling mechanism supports dynamic configurations, including different date ranges.
* **Testing Suite:** Testing strategies have been implemented, including:
* **Unit Tests:** Validating the logic of the service and data transformations.
* **E2E (End-to-End) Tests:** Ensuring the entire flow, from calling api to database persistence, works correctly.

---

## **Part 3: Query API Layer**

The final part of the project involves exposing the stored data through a public-facing API, expanding upon the codebase developed in Part 2.

### **Implemented Endpoints**

* **`GET /api/performance`**: This endpoint was fully implemented. It retrieves aggregated metrics from MongoDB, allowing users to query performance data processed in the previous stage.

* **`GET /api/top-performing`**: Due to time constraints, this endpoint has not been implemented in the current codebase. However, a detailed implementation strategy is provided in the **README.md**, outlining the necessary aggregation pipelines and logic.
* **Proposed Testing:** The documentation includes a description of the tests required for the endpoints.

---

## **Use of LLMs (Large Language Models)**

In the development of this project, Large Language Models were leveraged to optimize productivity in the following areas:

* **Documentation:** Ensuring professional formatting, clear English prose, and structured technical explanations.
* **DTO Generation:** Rapidly generating dtos to avoid manual, repetitive field mapping.
* **Test Snippets:** Writing boilerplate code and simpler test cases for unit testing.

<details>
<summary> In depth design explanation </summary>

# **Architectural Design Documentation**

## **1. Overview**

The system is built using **NestJS** as the core framework, with **BullMQ + Redis** for distributed job queues, **MongoDB** for flexible time-series and document storage, and **Kubernetes** for orchestration and autoscaling.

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

queues:

* **ingest-jobs** → for API poller workers
* **to-process-jobs** → data waiting for processing
* **dead-letter-jobs** → failed jobs after N retries

This queue-based decoupling is the foundation of system reliability.

### **Decoupling Advantages**

* Worker failures *never* cause data loss as long as Redis persists the job state.
* If external APIs are temporarily down, ingestion jobs can accumulate without blocking the system.
* Each worker type can scale independently based on load.
* Different workers can be added later (e.g., enrichment workers, anomaly detection) with zero impact on existing components.

---

# **4. API Poller (Worker)**

The API Poller is a dedicated NestJS worker that consumes jobs from the **ingest-jobs queue**. It is responsible for calling external advertising APIs using Axios and grouping multiple pages before pushing data in the queue.

### **Failure Handling**

* If an API call fails, the job is reinserted in the queue with an **exponential backoff delay**.
* After N failed attempts (configurable, typically 5), the job is moved to the **dead-letter queue**.
* Dead jobs can be inspected using a dashboard such as **BullBoard**.

---

# **5. Data Processor (Worker)**

The Data Processor consumes jobs from the **to-process queue**.
It performs:

* metric computation (CTR, CPC, ROAS)
* persistence into the database (deduplication)

### **Deduplication Strategy**

A **unique compound index** on *(api_source, ad_id, [group_id], timestamp)* ensures that duplicate entries are automatically rejected or handled via upserts, this simplifies logic and guarantees consistency.

### **Why this is modular and extensible**

* Additional processing pipelines can be added as separate queues and workers.
* Heavy computations can be moved to specialized worker pools.
* The ingestion pipeline supports future transformations (predictive modeling, AI-based optimization).

---

# **6. Storage Layer – MongoDB**

The system uses **MongoDB** to efficiently store and query multi-dimensional advertising data, leveraging its **Time Series collections** for optimized performance.
MongoDb offers: schema flexibility, horizontal scalability, built-in operators for calculating metrics.

# **7. API Layer (NestJS + Redis Cache)**

The Query API Layer is a separate NestJS application exposing public endpoints:

* `GET /api/performance`
* `GET /api/top-performing`

To ensure low-latency responses, the API uses **Redis as a cache layer**, controlled via NestJS cache manager.

### **Behavior**

* Frequently-accessed queries (e.g., daily performance summaries) are cached.
* Cache keys expire automatically based on TTL.
* Heavy aggregates are served from MongoDB *only when necessary*.

### **Scalability**

* Redis Cache + MongoDB Aggregation Pipeline → extremely fast responses even under heavy load.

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
* MongoDB → **MongoDB Atlas** (Managed Service)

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

* **Full decoupling** between ingestion, processing, and serving layers.
* Queue-based architecture prevents cascading failures.
* Workers can restart or scale with no data loss.
* Backoff & dead-letter logic prevents system overload.
* MongoDB ensures high availability through **Replica Sets**.

### **Why the system scales horizontally**

* Every component is independently deployable.
* Worker pools can scale by queue pressure, not just CPU usage.
* API layer scales independently from processors and pollers.
* Redis simplifies caching and message passing at scale.
* MongoDB Sharding allows the storage layer to grow alongside the compute layer.

### **Why it's future-proof**

* Extremely modular: adding new data pipelines or ML workloads requires creating a new worker and a new queue.
* Supports multiple platforms with different rates and data formats.
* The document model adapts to any new fields introduced by external APIs without downtime.

</details>