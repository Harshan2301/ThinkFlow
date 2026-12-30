<div align="center">

# ThinkFlow

### From Thoughts to Action. Powered by Intelligence.

**An intelligent, voice-first productivity platform that turns everyday conversations into organized knowledge and actionable outcomes.**

ThinkFlow combines voice technology, Generative AI, and modern full-stack engineering to simplify how people capture ideas, process information, and manage their daily priorities.

<br/>

`React` · `TypeScript` · `Java 21` · `Spring Boot` · `PostgreSQL` · `Generative AI`

<br/>

</div>

---

## The Idea Behind ThinkFlow

Great ideas don't always happen at convenient moments.

They emerge during commutes, conversations, brainstorming sessions, and everyday activities. Remembering, organizing, and converting these thoughts into meaningful actions can become a challenge.

ThinkFlow introduces a more natural approach to productivity.

Instead of manually documenting every thought, users can simply speak. The platform combines speech recognition and intelligent language processing to transform unstructured voice input into meaningful, structured information.

From capturing spontaneous ideas to identifying important tasks and extracting key insights, ThinkFlow brings the entire thought-to-action process into one experience.

**Think less about organizing. Focus more on executing.**

---

## What ThinkFlow Offers

### Voice-First Capture
A simple recording experience for capturing spontaneous thoughts, conversations, reminders, and ideas without interrupting your workflow.

### Intelligent Speech Recognition
Converts recorded audio into readable text, making spoken information searchable, accessible, and easier to process.

### AI-Powered Understanding
Uses Generative AI to interpret unstructured information and identify its underlying meaning.

### Contextual Summarization
Transforms lengthy recordings and conversations into concise summaries that preserve the most important information.

### Automatic Task Identification
Recognizes actionable statements and converts them into structured tasks with relevant priorities and deadlines.

### Centralized Recording Management
Provides a unified environment for accessing recordings, reviewing transcripts, and managing extracted information.

### Secure User Experience
Implements authentication and protected application resources to support secure access to personal productivity data.

---

## Technology Architecture

ThinkFlow is built around a modular full-stack architecture that separates presentation, business logic, AI processing, and data persistence.

### Frontend Engineering

| Technology | Purpose |
|---|---|
| React 19 | Interactive user interfaces |
| TypeScript | Type-safe application development |
| Vite | Modern frontend tooling |
| Tailwind CSS | UI styling |
| REST API | Frontend-backend communication |

### Backend Engineering

| Technology | Purpose |
|---|---|
| Java 21 | Core application development |
| Spring Boot 3 | Backend application framework |
| Spring Security | Authentication and authorization |
| Spring Data JPA | Database interaction |
| Hibernate | Object-relational mapping |
| Maven | Dependency and build management |

### Data Infrastructure

| Technology | Purpose |
|---|---|
| PostgreSQL 16 | Relational database |
| Flyway | Database schema versioning |
| Hibernate ORM | Data persistence |

### Artificial Intelligence

| Technology | Purpose |
|---|---|
| Groq API | AI inference integration |
| Whisper | Speech-to-text processing |
| Large Language Models | Natural language understanding |
| Generative AI | Summarization and information extraction |

---

## How It Works

ThinkFlow connects voice capture, intelligent processing, and task organization through a unified workflow.

```text
             USER INPUT
                  |
                  v
           VOICE CAPTURE
                  |
                  v
          AUDIO PROCESSING
                  |
                  v
        SPEECH RECOGNITION
                  |
                  v
          TEXT TRANSCRIPTION
                  |
                  v
          GENERATIVE AI
                  |
          +-------+-------+
          |       |       |
          v       v       v
       SUMMARY  INSIGHTS  TASKS
          |       |       |
          +-------+-------+
                  |
                  v
        STRUCTURED INFORMATION
                  |
                  v
          POSTGRESQL DATABASE
                  |
                  v
        THINKFLOW APPLICATION
```

### Application Architecture

```text
                 CLIENT
                   |
                   v
            REACT FRONTEND
           TypeScript / Vite
                   |
                   v
              REST APIs
                   |
                   v
            SPRING BOOT
                   |
          +--------+--------+
          |                 |
          v                 v
     SECURITY LAYER     AI SERVICES
     JWT Authentication  Groq / Whisper
          |                 |
          +--------+--------+
                   |
                   v
              DATA LAYER
               Hibernate
                   |
                   v
              POSTGRESQL
```

---

## Project Structure

```text
ThinkFlow/
│
├── thinkflow-frontend/
│   ├── public/
│   ├── src/
│   ├── package.json
│   └── vite.config.ts
│
├── backend/
│   └── thinkflow-backend/
│       ├── src/
│       │   └── main/
│       │       ├── java/
│       │       │   └── com/thinkflow/
│       │       └── resources/
│       │           └── db/migration/
│       └── pom.xml
│
├── .github/
├── .gitignore
├── .env.example
├── LICENSE
└── README.md
```

---

## Running Locally

### Prerequisites

- Java 21 or later
- Node.js and npm
- PostgreSQL 16 or later
- Maven
- Groq API credentials

### Clone the Repository

```bash
git clone https://github.com/Harshan2301/ThinkFlow.git

cd ThinkFlow
```

### Backend Setup

Configure the PostgreSQL database and required environment variables.

Then execute:

```bash
cd backend/thinkflow-backend

mvn spring-boot:run
```

Backend URL:

```text
http://localhost:8080
```

### Frontend Setup

Open another terminal from the repository root:

```bash
cd thinkflow-frontend

npm install

npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

### Environment Configuration

Configure the necessary application credentials through environment variables.

Example configuration:

```env
DB_URL=jdbc:postgresql://localhost:5432/thinkflow
DB_USERNAME=thinkflow
DB_PASSWORD=your_database_password

GROQ_API_KEY=your_groq_api_key
```

Keep all credentials private. Never commit actual API keys, database passwords, or authentication secrets to the repository.

---

## Engineering Principles

ThinkFlow brings together several important software engineering concepts:

**Modular Architecture**

Separating frontend, backend, AI services, and data responsibilities for maintainability and scalability.

**Security by Design**

Using JWT authentication, Spring Security, and protected application resources.

**API-Driven Development**

Building independent application layers that communicate through structured REST APIs.

**Reliable Data Management**

Using PostgreSQL, Hibernate, and Flyway to manage relational data and database evolution.

**AI-Driven Automation**

Applying speech recognition and language models to reduce manual information processing.

**User-Centric Design**

Prioritizing an intuitive voice-first experience that minimizes friction between capturing information and taking action.

---

## The Vision

ThinkFlow goes beyond traditional note-taking and task management.

It explores a different way of interacting with productivity software: communicating naturally and allowing intelligent systems to handle the organization.

The goal is to bring together thoughts, conversations, ideas, reminders, and responsibilities in a single intelligent workspace.

A place where information doesn't simply get recorded — it becomes useful.

---

## Developer

**Harshan Kumar**

Computer Science graduate focused on full-stack development, backend engineering, Artificial Intelligence, and Generative AI.

ThinkFlow represents an exploration of building practical AI-powered applications through modern software engineering.

- **GitHub:** [Harshan2301](https://github.com/Harshan2301)
- **Project:** [ThinkFlow Repository](https://github.com/Harshan2301/ThinkFlow)

---

<div align="center">

# THINKFLOW

### Capture Naturally. Think Clearly. Execute Intelligently.

*Your thoughts deserve more than a place to be stored.*

</div>
