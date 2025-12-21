# Architecture design

The system adopts a **modular, queue-driven architecture** designed for reliability, scalability, and maintainability. The core application is built with **NestJS**, chosen for its modularity and flexibility and native support for both HTTP services and worker processes.

## **Job Scheduling and Queue Layer**

Job scheduling is handled using **NestJS CronJobs**, which only generate ingestion that are pushed into **BullMQ** queues backed by **Redis**, creating decoupling between triggering and executing jobs.
This improves fault tolerance, because worker failures do not interrupt scheduling, and Redis retains all job states.

Multiple queues—such as `ingest-jobs`, `to-process-jobs`, and a dedicated **dead-letter queue**—allow each stage of the pipeline to scale independently and isolate failures.

## **Worker Architecture**

API ingestion is managed by a NestJS-based **API Poller Worker**, which uses Axios to call external advertising APIs. Failed jobs use **exponential backoff** and move to the dead-letter queue after a configurable number of retries, ensuring robustness against temporary API instability.

A separate **Data Processor Worker** handles normalization, deduplication, metric calculation, and database writes. A composite primary key enforces deduplication at the persistence level, simplifying logic and guaranteeing consistency.

This separation of responsibilities enables horizontal scaling for both ingestion and processing based on queue pressure.

## **Storage Layer**

The system uses **PostgreSQL with TimescaleDB** extensions. TimescaleDB provides hypertable partitioning, compression, and retention policies, enabling fast ingestion and efficient analytical queries.
PostgreSQL ensures ACID consistency and rich SQL filtering capabilities, making it a better fit than NoSQL alternatives for complex, aggregated analytics.

## **Query API Layer**

A dedicated **NestJS API service** exposes endpoints for retrieving aggregated campaign performance. To ensure low latency, frequently accessed queries use **Redis** as a caching layer. More complex time-series aggregations rely on TimescaleDB continuous aggregates to keep query performance high even under load.

## **Deployment Model**

All components are packaged into a unified **Docker** image and deployed as separate containers running different commands (API, scheduler, poller, processor).
**Kubernetes** orchestrates these containers, providing autoscaling based on CPU usage for API pods and queue depth for worker pods. Managed services such as **AWS ElastiCache** (Redis) and **AWS RDS** (PostgreSQL + TimescaleDB) can be ued for deployment of the queue and the Database.

## **Observability, Logging, and Monitoring**

The system can integrate the following observability tools:

### **Logging**

* **Winston + Morgan** for structured logs.
* Logs can be shipped to **AWS CloudWatch**.

### **Error Tracking**

* **Bugsnag** is used to monitor worker crashes, API failures, unhandled promise rejections, and ingestion anomalies.
* This provides real-time visibility into both application-level and queue-level issues.

### **Queue Monitoring**

* **BullBoard** (or **Arena**) offers a dashboard to inspect queue health, throughput, retries, and dead-letter jobs.

### **Metrics & System Monitoring**

* **Prometheus** collects metrics from NestJS services and workers.
* **Grafana** visualizes performance trends, ingestion throughput, API latency, and resource usage.
