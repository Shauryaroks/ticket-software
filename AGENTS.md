<!-- GSD:project-start source:PROJECT.md -->
## Project

**Project: Ticket Software**

A full-stack bug tracking application built for a DBMS course project (UCS310 at Thapar Institute). The system allows employees to report software bugs, developers to manage tickets, and admins to oversee the entire workflow.

**Core Value:** A web-based ticket management system with proper database schema, stored procedures, triggers, views, and SLA compliance tracking.
<!-- GSD:project-end -->

<!-- GSD:stack-start source:codebase/STACK.md -->
## Technology Stack

## Languages
- Python 3.11 - Backend API server
- TypeScript - Frontend client
- SQL - Database schema and queries
## Runtime
- Docker - Containerized deployment
- Node.js 20 - Frontend runtime (via Next.js)
- Python 3.11 - Backend runtime
- npm (Node.js) - Client dependencies
- uv - Python package manager (fast Python package installer)
- pip - Fallback Python installation
## Frameworks
- FastAPI 0.115.0 - Python web framework for building REST APIs
- Uvicorn 0.32.0 - ASGI server for running FastAPI
- Next.js 16.2.4 - React framework with App Router
- React 19.2.4 - UI library
- Tailwind CSS 4 - Utility-first CSS framework
## Key Dependencies
- `fastapi==0.115.0` - Web framework
- `uvicorn[standard]==0.32.0` - ASGI server
- `mysql-connector-python==9.1.0` - MySQL database connector
- `python-jose[cryptography]==3.3.0` - JWT token handling
- `passlib[bcrypt]==1.7.4` - Password hashing
- `pydantic==2.9.2` - Data validation
- `pydantic[email]==2.9.2` - Email validation
- `python-multipart==0.0.12` - Form data parsing
- `next==16.2.4` - React framework
- `react==19.2.4` - UI library
- `react-dom==19.2.4` - React DOM renderer
- `@tailwindcss/postcss` - Tailwind CSS integration
- `typescript` - TypeScript compiler
- `eslint` - Linting
- `eslint-config-next` - Next.js ESLint config
## Database
- MySQL 8 - Relational database
- mysql-connector-python 9.1.0
- Stored procedures for ticket operations
- Triggers for audit logging
- Views for reporting (ticket_summary, developer_workload, software_ticket_stats)
## Infrastructure
- Docker Compose - Multi-container orchestration
- Caddy 2 (Alpine) - Reverse proxy and load balancer
## CI/CD
- GitHub Actions
- GitHub Actions CD workflow
## Development Tools
- ruff - Linter (installed in CI)
- mypy - Type checker
- ESLint - Linter
- TypeScript - Type checking
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

## Naming Patterns
### Files
- `page.tsx` - Next.js page components
- `layout.tsx` - Next.js layout components
- camelCase: `globals.css`, `next.config.ts`
- snake_case: `main.py`, `models.py`, `database.py`, `auth.py`
- Route modules: `auth.py`, `users.py`, `tickets.py`, `software.py`, `developers.py`
### Functions and Variables
- camelCase: `fetchUser`, `handleLogin`, `handleLogout`, `fetchTickets`, `getStatusColor`
- Example from `client/app/page.tsx`:
- snake_case: `get_password_hash`, `verify_password`, `create_access_token`, `execute_query`
- Example from `server/app/auth.py`:
### Types
- PascalCase interfaces: `User`, `Ticket`, `Software`
- Example from `client/app/page.tsx`:
- PascalCase Pydantic models: `UserCreate`, `UserResponse`, `TicketCreate`
- Enum values lowercase: `UserRole.employee`, `TicketStatus.open`
- Example from `server/app/models.py`:
## Code Style
### Formatting
- Single quotes for strings
- No semicolons in modern Next.js
- Tailwind CSS classes for styling
- Example from `client/app/page.tsx`:
- Standard PEP 8 formatting
- f-strings for string interpolation
- Example from `server/app/routes/tickets.py`:
### Type Checking
- Pydantic v2 for data validation
- `BaseModel` for request/response schemas
- Example from `server/app/models.py`:
### Linting
- No explicit Python linter configured (ruff cache exists - may have used ruff)
- Standard: `ruff check .` if installed
## Import Organization
### TypeScript
- `@/*` maps to `./` (project root)
- Example from `client/tsconfig.json`:
### Python
## Error Handling
### TypeScript
### Python
## Logging
### TypeScript
### Python
## Comments
### When to Comment
- Route purpose and parameters (in route handlers)
- SQL query purposes for complex queries
- Enum descriptions
### JSDoc/TSDoc
- Not extensively used in current codebase
- Pydantic models self-document via field types
## Function Design
### Size Guidelines
- Single component per file
- Sub-components defined in same file for related UI
- Route handlers in separate module per resource
- Example: `tickets.py` handles all `/api/tickets` routes
### Parameters
### Return Values
- Explicit interfaces for all return types
- Pydantic response_model specified on each route
## Module Design
### Exports
- Default exports for page components
- Router-based with FastAPI
### Barrel Files
- `server/app/routes/__init__.py` is empty placeholder
- Modules imported directly: `from .routes import auth, users, software`
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

## Pattern Overview
- Three-container stack (FastAPI backend, Next.js frontend, MySQL database)
- Reverse proxy (Caddy) handles incoming HTTP traffic and routes to appropriate services
- Stateless JWT authentication for API security
- Connection pooling for database access
## Service Architecture
```
```
## Backend Layers
### 1. API Layer (`server/app/main.py`)
- Purpose: FastAPI application entry point
- Location: `server/app/main.py`
- Responsibilities:
### 2. Route Handlers (`server/app/routes/`)
- Purpose: HTTP endpoint implementations
- Contains: `auth.py`, `users.py`, `software.py`, `developers.py`, `tickets.py`
- Pattern: Each route file defines a router with CRUD operations
### 3. Authentication (`server/app/auth.py`)
- Purpose: JWT-based auth implementation
- Functions:
### 4. Data Models (`server/app/models.py`)
- Purpose: Pydantic request/response schemas
- Contains: UserCreate, TicketCreate, DeveloperResponse, etc.
### 5. Database Layer (`server/app/database.py`)
- Purpose: MySQL connection management
- Key components:
- Initialized tables: users, software, developers, tickets, ticket_history
### 6. Configuration (`server/app/config.py`)
- Purpose: Environment-based configuration
- Loads from: DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, SECRET_KEY
## Frontend Architecture
### Client Application (`client/app/page.tsx`)
- Purpose: Single-page React application
- Framework: Next.js 14+
- Key features:
### Data Flow
```
```
## Database Schema
### Core Tables
| Table | Purpose | Key Fields |
|-------|---------|-----------|
| `users` | Employee accounts | username, email, password_hash, role, department |
| `software` | Tracked products | name, version, description, platform |
| `developers` | Developer profiles | user_id (FK), skill_set, experience_years, status |
| `tickets` | Issue tickets | title, status, priority, software_id, reported_by, assigned_to |
| `ticket_history` | Audit log | ticket_id, changed_by, change_type, old_value, new_value |
### Views (Reporting)
- `ticket_summary` - Ticket overview with resolution time
- `developer_workload` - Developer ticket counts by status
- `software_ticket_stats` - Software ticket statistics
### Stored Procedures
- `create_ticket()` - Ticket creation with history
- `assign_ticket()` - Developer assignment
- `update_ticket_status()` - Status transitions
- `get_ticket_details()` - Ticket with history retrieval
### Functions
- `get_sla_compliance()` - SLA calculation (4h critical, 24h high, 72h medium, 168h low)
### Triggers
- `after_ticket_update` - Auto-log status changes
- `before_ticket_delete` - Log deletions
## API Endpoints Summary
| Prefix | Resource | Auth | Methods |
|--------|----------|------|---------|
| `/api/auth` | Authentication | No | POST register, POST login |
| `/api/users` | User accounts | JWT | GET list, GET me, POST, GET, PUT, DELETE |
| `/api/software` | Software catalog | JWT | GET list, POST (admin), GET, PUT, DELETE |
| `/api/developers` | Developer profiles | JWT | GET list, POST (admin), GET, PUT, DELETE |
| `/api/tickets` | Issue tickets | JWT | GET list, POST, GET, PUT, DELETE |
| `/api/tickets summary` | Report view | JWT | GET summary |
| `/api/tickets/:id/history` | Audit trail | JWT | GET history |
| `/api/tickets/:id/assign` | Assignment | JWT | POST assign |
| `/api/tickets/:id/status` | Status update | JWT | POST status |
| `/api/developers/workload` | Workload view | JWT (admin) | GET workload |
| `/api/stats` | Statistics | No | GET |
## Role-Based Access Control
| Role | Permissions |
|------|-------------|
| `employee` | View tickets, create tickets, view software |
| `developer` | Same as employee + update tickets, create software |
| `admin` | Full CRUD on all resources, view workload, delete anything |
## Service Communication
### Client → API
- Client (Next.js) calls FastAPI at `http://fastapi/api/*`
- Caddy routes external port 80 to internal services:
### API → Database
- FastAPI connects to MySQL via connection pool
- Queries execute through `database.execute_query()`
- No ORM - raw SQL queries
### Docker Compose Networking
- All services on `app-network` bridge
- Service names as hostnames: `db`, `fastapi`, `client`, `caddy`
- db:healthy check ensures MySQL ready before FastAPI starts
## Error Handling
- 400: Validation errors (duplicate username/email)
- 401: Invalid credentials (WWW-Authenticate header)
- 403: Role-based access denied
- 404: Resource not found
- 500: Database errors (caught and re-raised)
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->
## Project Skills

No project skills found. Add skills to any of: `.claude/skills/`, `.agents/skills/`, `.cursor/skills/`, or `.github/skills/` with a `SKILL.md` index file.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
