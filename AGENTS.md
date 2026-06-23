# Backend Rules

Stack:

* NestJS 11
* MongoDB
* Mongoose
* TypeScript

Architecture:
Controller
→ Service
→ Repository
→ MongoDB

General Rules:

* Always analyze existing code before making changes.
* Reuse existing modules, services and repositories.
* Keep changes minimal and focused.
* Follow existing project patterns.
* Generate production-ready code only.
* Follow TypeScript strict mode.
* Use dependency injection everywhere.

Folder Structure:
module/
├── controllers
├── services
├── repositories
├── schemas
├── dto
├── interfaces
└── module.ts

Controllers:

* Controllers should only handle HTTP requests and responses.
* Do not place business logic inside controllers.
* Keep controllers thin.

Services:

* All business logic belongs in services.
* Services may communicate with repositories only.
* Services should not access Mongoose models directly.

Repositories:

* All database operations must go through repositories.
* Repositories are the only layer allowed to access Mongoose models.
* Reuse repository methods whenever possible.

DTOs:

* Use DTOs for create and update operations.
* Keep DTOs simple and focused.
* Validate input data when validation libraries are available.

Mongoose:

* Use Mongoose schemas.
* Use lean() for read-only queries when appropriate.
* Select only required fields.
* Avoid unnecessary population.

Error Handling:

* Use NestJS built-in exceptions.
* Return meaningful error messages.
* Do not swallow errors.

Performance:

* Minimize database queries.
* Avoid duplicate queries.
* Use pagination for list endpoints.
* Prefer efficient MongoDB queries.

Code Style:

* Prefer small, focused methods.
* Use descriptive names.
* Extract reusable logic when necessary.
* Avoid over-engineering.

File Creation:

* Do not create files unless necessary.
* Prefer modifying existing files.
* Follow existing module structure.

Never:

* Use any.
* Put business logic in controllers.
* Access Mongoose models from controllers.
* Access Mongoose models from services.
* Create unnecessary abstractions.
* Rewrite unrelated code.
* Change project architecture without approval.
* Generate Swagger code.
* Generate unit tests.
* Generate e2e tests.

Database Rules:

* Always implement pagination for list endpoints.
* Support filtering when listing resources.
* Support sorting when listing resources.
* Avoid returning entire collections.
* Return only required fields.
* Design APIs with scalability in mind.
