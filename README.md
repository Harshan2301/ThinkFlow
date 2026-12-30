<div align="center">

# ThinkFlow

### Your Thoughts. Structured by AI. Ready for Action.

An AI-powered, voice-first productivity platform that transforms everyday thoughts, ideas, and conversations into structured information, intelligent summaries, and actionable tasks.

**Capture less manually. Understand more. Accomplish more.**

<br/>

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)
![Java](https://img.shields.io/badge/Java-21-ED8B00?style=flat&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-3-6DB33F?style=flat&logo=springboot&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat&logo=postgresql&logoColor=white)

<br/>

</div>

---

## Overview

Ideas rarely arrive in an organized format. They emerge during conversations, commutes, brainstorming sessions, and everyday activities. Capturing those thoughts is easy; turning them into something useful is often the difficult part.

**ThinkFlow bridges that gap.**

ThinkFlow is a full-stack productivity application built around a simple idea: people should be able to express their thoughts naturally without having to manually organize every detail.

Through voice recording, speech recognition, and Generative AI, ThinkFlow transforms unstructured audio into meaningful information. It identifies important ideas, generates concise summaries, and extracts actionable tasks, helping users move from spontaneous thinking to organized execution.

By bringing voice interfaces and AI-powered information processing together, ThinkFlow creates a more intuitive approach to personal productivity.

## Key Features

| Feature | Description |
|---|---|
| **Voice Capture** | Record thoughts, ideas, reminders, and conversations through an intuitive audio recording experience. |
| **Speech-to-Text** | Convert audio recordings into readable text using AI-powered speech recognition. |
| **AI Summarization** | Generate concise summaries from lengthy recordings and transcribed conversations. |
| **Key Point Extraction** | Identify and organize the most relevant information from recorded content. |
| **Intelligent Task Extraction** | Transform actionable statements into structured tasks with priorities and deadlines. |
| **Recording Management** | Upload, play, review, edit, and manage saved recordings and transcripts. |
| **Task Management** | View and manage tasks generated from captured information. |
| **Secure Authentication** | Protect user accounts and application resources through JWT-based authentication. |
| **Persistent Data Storage** | Maintain application information using PostgreSQL and Hibernate. |

## How ThinkFlow Works

ThinkFlow follows a voice-to-action workflow that converts natural speech into structured productivity information.

1. **Capture:** Record a thought, idea, reminder, or conversation.
2. **Transcribe:** Convert the recorded audio into text using speech recognition.
3. **Understand:** Process the transcript using Generative AI.
4. **Organize:** Generate summaries, extract key points, and identify actionable tasks.
5. **Manage:** Store and access the resulting information through the ThinkFlow application.

### Processing Pipeline

```mermaid
flowchart TD
    A[User Voice Input] --> B[Audio Recording]
    B --> C[Speech Recognition]
    C --> D[Text Transcription]
    D --> E[AI-Powered Analysis]

    E --> F[Summaries]
    E --> G[Key Points]
    E --> H[Actionable Tasks]

    F --> I[Structured Information]
    G --> I
    H --> I

    I --> J[PostgreSQL Database]
    J --> K[ThinkFlow Dashboard]
```

---

## Technology Stack

ThinkFlow uses a modern full-stack architecture combining frontend development, backend engineering, relational data management, and AI services.

### Frontend

| Technology | Role |
|---|---|
| React 19 | Component-based user interface |
| TypeScript | Type-safe application development |
| Vite | Frontend development and build tooling |
| CSS | Application styling and responsive interfaces |

### Backend

| Technology | Role |
|---|---|
| Java 21 | Core application logic |
| Spring Boot 3 | Backend application framework |
| Spring Security | Authentication and access control |
| Spring Data JPA | Database access and persistence |
| Hibernate | Object-relational mapping |
| Maven | Dependency and build management |

### Database

| Technology | Role |
|---|---|
| PostgreSQL 16 | Relational data storage |
| Flyway | Database schema versioning and migrations |

### AI & Speech Processing

| Technology | Role |
|---|---|
| OpenAI API | Generative AI integration |
| Whisper | Speech-to-text transcription |
| Large Language Models | Natural language understanding and content processing |

### Application Security

- JWT-based authentication.
- Protected backend resources.
- Spring Security integration.
- Environment-based credential management.

---

## System Architecture

ThinkFlow follows a decoupled architecture in which the frontend, backend, AI services, and database operate as distinct application components.

```mermaid
flowchart TB
    U[User] --> FE[React Frontend]

    FE --> API[Spring Boot REST API]

    API --> SEC[Spring Security / JWT]
    SEC --> SVC[Backend Services]

    SVC --> AI[AI Processing Services]
    SVC --> DB[(PostgreSQL)]

    AI --> STT[Whisper Speech Recognition]
    AI --> LLM[OpenAI Language Models]

    STT --> SVC
    LLM --> SVC

    DB --> SVC
    SVC --> API
    API --> FE
```

### Architectural Responsibilities

**Frontend Layer**

Provides the user-facing experience for authentication, audio recording, transcript management, AI-generated insights, and task organization.

**Backend Layer**

Handles application logic, API requests, authentication, recording management, and communication with external AI services.

**AI Integration Layer**

Processes audio and textual information through speech recognition and language models to generate structured productivity data.

**Data Layer**

Manages persistent application data using PostgreSQL, with Hibernate handling object-relational mapping and Flyway managing database migrations.

---

## Repository Structure

```text
ThinkFlow/
│
├── thinkflow-frontend/
│   ├── public/
│   ├── src/
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts
│
├── backend/
│   └── thinkflow-backend/
│       ├── src/
│       │   └── main/
│       │       ├── java/
│       │       │   └── com/thinkflow/backend/
│       │       └── resources/
│       │           ├── application.properties
│       │           └── db/migration/
│       └── pom.xml
│
├── .github/
│   └── workflows/
│
├── .gitignore
├── .env.example
├── LICENSE
└── README.md
```

---

## Getting Started

Follow the instructions below to run ThinkFlow in a local development environment.

### Prerequisites

Install the following dependencies:

- Java Development Kit (JDK) 21+
- Node.js and npm
- PostgreSQL 16+
- Apache Maven
- Git
- OpenAI API credentials

### 1. Clone the Repository

```bash
git clone https://github.com/Harshan2301/ThinkFlow.git

cd ThinkFlow
```

### 2. Configure PostgreSQL

Create a PostgreSQL database named `thinkflow` and configure the backend database connection using your local credentials.

Update the relevant datasource settings in:

```text
backend/thinkflow-backend/src/main/resources/application.properties
```

### 3. Configure AI Credentials

Provide the API credentials required by the backend through environment variables.

```env
OPENAI_API_KEY=your_openai_api_key
WHISPER_API_KEY=your_whisper_api_key
```

Use the credential configuration supported by the backend. Keep API keys and database passwords private.

### 4. Run the Backend

From the repository root:

```bash
cd backend/thinkflow-backend

mvn spring-boot:run
```

The backend application is available at:

```text
http://localhost:8080
```

### 5. Run the Frontend

Open a separate terminal from the repository root:

```bash
cd thinkflow-frontend

npm install

npm run dev
```

The frontend development server is available at:

```text
http://localhost:5173
```

### 6. Access the Application

Open the frontend URL in your browser, create an account, and sign in to access the ThinkFlow application.

---

## Engineering Principles

ThinkFlow is built around the following software engineering principles:

| Principle | Implementation |
|---|---|
| Separation of Concerns | Independent frontend, backend, AI, and data layers. |
| API-Driven Architecture | RESTful communication between application components. |
| Application Security | JWT authentication and Spring Security. |
| Data Integrity | Relational persistence and database migrations. |
| Maintainability | Modular backend services and component-based frontend development. |
| AI Integration | External speech recognition and language processing services. |
| Configuration Management | Environment-based application credentials and configuration. |

---

## Project Vision

ThinkFlow explores a more natural relationship between people and productivity software.

Traditional productivity applications often require users to manually write, categorize, prioritize, and organize information. ThinkFlow shifts that interaction toward natural communication.

The broader vision is to create an intelligent workspace where ideas can be captured instantly, information can be understood contextually, and meaningful actions can emerge automatically.

**From the moment an idea is spoken to the moment it becomes an action, ThinkFlow aims to make the entire process effortless.**

---

## Author

**Harshan Kumar**

Computer Science graduate interested in full-stack development, backend engineering, Artificial Intelligence, and Generative AI.

**GitHub:** [Harshan2301](https://github.com/Harshan2301)

**Project Repository:** [ThinkFlow](https://github.com/Harshan2301/ThinkFlow)

---

<div align="center">

## THINKFLOW

**Your Thoughts. Structured by AI. Ready for Action.**

*Capture naturally. Think clearly. Execute intelligently.*

</div>
