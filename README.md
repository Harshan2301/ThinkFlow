<div align="center">

# ThinkFlow

### Your Thoughts. Structured by AI. Ready for Action.

An intelligent voice-first productivity platform that transforms unstructured thoughts and conversations into organized information, actionable tasks, and meaningful insights using Generative AI.

<br/>

**React · TypeScript · Java · Spring Boot · PostgreSQL · OpenAI**

<br/>

</div>

---

## Overview

ThinkFlow is a full-stack AI productivity application designed to bridge the gap between capturing ideas and executing them.

Traditional productivity tools require users to manually document, organize, and prioritize information. ThinkFlow explores a more intuitive approach: allowing users to express their thoughts naturally and leveraging AI to transform that input into structured, actionable information.

The platform combines speech recognition, AI-powered content processing, and a secure backend architecture to create a streamlined productivity experience.

## Core Capabilities

| Capability | Description |
|---|---|
| Voice Intelligence | Capture spoken thoughts and convert audio into text. |
| AI Processing | Process unstructured input using Generative AI. |
| Intelligent Summarization | Condense information into meaningful summaries. |
| Task Extraction | Identify actionable items from captured information. |
| Secure Authentication | JWT-based authentication and protected resources. |
| Data Management | Persistent storage using PostgreSQL. |

*AI capabilities are under active integration and testing.*

## Technology Stack

**Frontend**
- React
- TypeScript
- Vite
- Modern component-based architecture

**Backend**
- Java 21
- Spring Boot
- Spring Security
- Spring Data JPA
- RESTful API architecture
- Maven

**Data Layer**
- PostgreSQL 16
- Hibernate ORM

**AI & Speech**
- OpenAI API
- Whisper Speech Recognition
- Large Language Models (LLMs)

## System Architecture

ThinkFlow uses a decoupled frontend and backend architecture.

```text
             CLIENT
                |
                v
       REACT APPLICATION
          TypeScript
                |
                v
          REST APIs
                |
                v
        SPRING BOOT API
                |
       +--------+--------+
       |                 |
       v                 v
 AUTHENTICATION      AI SERVICES
   JWT / Spring      OpenAI / Whisper
       |                 |
       +--------+--------+
                |
                v
           POSTGRESQL
```

## Repository Structure

```text
ThinkFlow/
│
├── frontend/
│   └── thinkflow-frontend/
│       ├── src/
│       ├── public/
│       └── package.json
│
├── backend/
│   └── thinkflow-backend/
│       ├── src/
│       │   └── main/
│       │       ├── java/
│       │       └── resources/
│       └── pom.xml
│
├── .gitignore
├── .env.example
├── LICENSE
└── README.md
```

## Local Development

### Requirements

- Java 21+
- Node.js and npm
- PostgreSQL 16+
- Maven
- OpenAI API credentials

### Clone

```bash
git clone https://github.com/Harshan2301/ThinkFlow.git
cd ThinkFlow
```

### Backend

```bash
cd backend/thinkflow-backend
mvn spring-boot:run
```

### Frontend

```bash
cd frontend/thinkflow-frontend
npm install
npm run dev
```

Configure the database connection and required API credentials through environment variables before launching the application.

## Engineering Focus

ThinkFlow is being developed with an emphasis on:

- Separation of frontend and backend responsibilities.
- Secure authentication and authorization.
- RESTful API design.
- Relational data persistence.
- Integration of external AI services.
- Maintainable and extensible application architecture.

## Development Roadmap

- [x] Full-stack application foundation
- [x] User registration and login
- [x] JWT authentication
- [x] Protected application routes
- [x] PostgreSQL integration
- [ ] Complete AI-powered voice processing
- [ ] Intelligent summarization workflows
- [ ] Automated task extraction
- [ ] Advanced productivity management
- [ ] Enhanced AI-driven experiences

## About

ThinkFlow is an independent software project exploring the intersection of full-stack engineering, voice interfaces, and Generative AI.

**Developed by Harshan Kumar**

[GitHub](https://github.com/Harshan2301)

---

<div align="center">

**THINKFLOW**

*Capture naturally. Think clearly. Execute intelligently.*

</div>
