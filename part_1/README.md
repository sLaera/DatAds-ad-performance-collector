# Architecture design

The system adopts a **modular, queue-driven architecture** designed for reliability, scalability, and maintainability. The core application is built with **NestJS**, chosen for its modularity and flexibility and native support for both HTTP services and worker processes.

## **Job Scheduling and Queue Layer**

Job scheduling is handled using **NestJS CronJobs**, which only generate ingestion that are pushed into **BullMQ** queues backed by **Redis**, creating decoupling between triggering and executing jobs.
This improves fault tolerance, because worker failures do not interrupt scheduling, and Redis retains all job states.

Multiple queues such as `ingest-jobs`, `to-process-jobs`, and a dedicated **dead-letter queue** allow each stage of the pipeline to scale independently and isolate failures.

## **Worker Architecture**

API calls are managed by a NestJS **API Poller Worker**, which uses Axios to call external advertising APIs and Bottleneck to handle rate limiting. Failed jobs are put back in the queue with **exponential backoff** and move to the dead-letter queue after a configurable number of retries, ensuring robustness against temporary API instability.

A separate **Data Processor Worker** handles, deduplication, metric calculation, and database writes. Upsert with filtering and compound unique indexes enforces deduplication at the persistence level, simplifying logic and guaranteeing consistency.

This separation of responsibilities enables horizontal scaling for both ingestion and processing based on queue pressure.

## **Storage Layer**

The system uses **MongoDB** as the primary data store, chosen for its flexibility, horizontal scalability, and suitability for high-throughput ingestion pipelines.
Data ingested from external APIs is stored as **time-series documents**, leveraging MongoDB’s Time Series Collections, which provide automatic bucketing, efficient storage, and optimized query performance for temporal workloads. This structure is well-suited for campaign metrics and periodically collected advertising data.

Frequently accessed aggregations can be precomputed with aggregation pipeline and stored in dedicated collections to optimize query latency.

## **Query API Layer**

A dedicated **NestJS API service** exposes endpoints for retrieving aggregated campaign performance. To ensure low latency, frequently accessed queries use **Redis** as a caching layer. MongoDB aggregation pipelines handle more complex filtering, grouping, and time-based analytics directly at the database level.

## **Deployment Model**

All components are packaged into a unified **Docker** image and deployed as separate containers running different commands (API, scheduler, poller, processor).
**Kubernetes** orchestrates these containers, providing autoscaling based on CPU usage for API pods and queue depth for worker pods. Managed services such as **AWS ElastiCache** for Redis and **Atlas Database** for MongoDb can be ued for deployment of the queue and the Database.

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
