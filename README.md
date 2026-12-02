<h1 align="center">An issue tracking app built with React and Node</h1>

<h3 align="center">
  <a href="https://wisetickets.co.uk/demo-login">[FOR RECRUITERS] Demo Login</a> |
  <a href="https://wisetickets.co.uk/">Visit the live app</a> |
  <a href="https://github.com/UnidentifiableUsername1001/ticketing-app-backend">View API</a>
</h3>

# WiseTickets API

This is a multi-tenant Node.js and Express REST API application backed by MongoDB (Mongoose) for managing companies, departments, users, tickets, comments, email notifications, and S3 file attachments.

The application entry point is `app.js`, which connects to MongoDB, configures CORS, and mounts all API route modules.

Multi-tenant data isolation is enforced automatically via `mongoPlugins/plugins.js` (`auditPlugin`) and `context/tenantStorage.js`, scoping database queries and writes to the authenticated user's `companyId`.

Authentication and role-based access control (RBAC) are handled in `middleware/auth.js` and `middleware/rbac.js` using JWT Bearer tokens.

Email notifications are managed by `services/email-notifications/notificationController.js` and `services/email-notifications/metaConfiguration.js`.

`Dockerfile` provides a containerised Node 24 setup for running the server.

```mermaid
flowchart TD
    Client(["Client Browser"]) -->|HTTPS| Caddy["Caddy Reverse Proxy<br/>TLS Termination & Routing"]
    Caddy -->|"/api/*"| Auth["JWT Auth Middleware<br/>Verifies session & attaches req.user<br/><br/>Tenant Context Middleware<br/>AsyncLocalStorage.run(companyId)"]

    subgraph Express ["Express API Container"]
        direction TB
        Auth --> Controller["Controllers & Services<br/>Role checks & business logic"]
        Controller --> Plugin["Mongoose Tenant Plugin<br/>Auto-injects companyId on queries & writes"]
        Controller -.->|"Fire-and-forget"| Notify["Notification Orchestrator<br/>Strategy Pattern"]
    end

    Plugin -->|"Scoped Query"| Atlas[("MongoDB Atlas")]
    Controller -.->|"EC2 IAM Role"| S3["AWS S3<br/>Presigned URLs"]
    Notify -.->|"SMTP"| Resend["Resend<br/>Email Delivery"]
```
### Step-by-Step Flow

1. **Ingress (Caddy):** Terminates TLS for `wisetickets.co.uk` and forwards `/api/*` requests to the Express container.
2. **Authentication (JWT Middleware):** Validates the incoming token, rejects unauthenticated requests early with `401`, and attaches the user payload (`id`, `role`, `departmentId`, `companyId`) to `req.user`.
3. **Tenant Context (`AsyncLocalStorage`):** Wraps the remainder of the request inside an `AsyncLocalStorage` store bound to `req.user.companyId`, making tenant context available anywhere downstream without threading `req` into models or services.
4. **Controllers & Services:** Enforce role/department permissions, validate payloads, and coordinate operations such as ticket assignment or S3 presigned URL generation.
5. **Query Isolation (Mongoose Plugins):** Pre-query and pre-save hooks read `companyId` from `AsyncLocalStorage` and inject it automatically—preventing accidental cross-tenant reads or writes. Operations that bypass the plugin (such as faceted aggregations) must opt out explicitly via `{ skipTenant: true }` and scope by `companyId` manually.
6. **Non-Blocking Notifications:** On ticket mutations and comments, controllers invoke `ticketNotify` without `await`ing it, returning the HTTP response immediately while strategy-based SMTP delivery runs inside its own error boundary.

## Contributing

I will not be accepting PR's on this repository. Feel free to fork and maintain your own version.

# API Endpoints

## Install

    npm install

Copy `.env.example` to `.env` and populate the required environment variables (MongoDB connection string, `JWT_SECRET`, `AWS_REGION`, `AWS_S3_BUCKET_NAME`, SMTP settings, and optional demo credentials).

## Run the app

    node app.js

The server defaults to port `3000` (or `process.env.PORT`) and automatically finds the next available port via `portfinder`.

## Run with Docker

    docker build -t ticketing-app-backend .
    docker run -p 3000:3000 --env-file .env ticketing-app-backend

# REST API

The REST API for the ticketing backend is described below.

Protected endpoints require an `Authorization: Bearer <token>` header obtained from `/api/auth/login` or `/api/auth/demo-login`.

## Register a new Company and Admin User

### Request

`POST /api/company/new-company`

    curl -i -H 'Accept: application/json' -H 'Content-Type: application/json' -X POST \
      -d '{"companyData":{"companyName":{"value":"Acme Corp"},"numberOfEmployees":{"value":50},"companyAddress":{"value":"123 Main St"}},"userData":{"firstName":{"value":"Jane"},"lastName":{"value":"Doe"},"email":{"value":"jane@acme.com"},"password":{"value":"Secret1!"},"jobTitle":{"value":"CTO"}}}' \
      http://localhost:3000/api/company/new-company

### Response

    HTTP/1.1 201 Created
    Content-Type: text/html; charset=utf-8

    Company and First User Registered!

## Register an already existing Company

### Request

`POST /api/company/new-company`

    curl -i -H 'Accept: application/json' -H 'Content-Type: application/json' -X POST \
      -d '{"companyData":{"companyName":{"value":"Acme Corp"},"numberOfEmployees":{"value":50},"companyAddress":{"value":"123 Main St"}},"userData":{"firstName":{"value":"Jane"},"lastName":{"value":"Doe"},"email":{"value":"jane@acme.com"},"password":{"value":"Secret1!"}}}' \
      http://localhost:3000/api/company/new-company

### Response

    HTTP/1.1 409 Conflict
    Content-Type: text/html; charset=utf-8

    Company Already Registered

## Login

### Request

`POST /api/auth/login`

    curl -i -H 'Accept: application/json' -H 'Content-Type: application/json' -X POST \
      -d '{"email":"jane@acme.com","password":"Secret1!"}' \
      http://localhost:3000/api/auth/login

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"authToken":"<jwt_token>","firstName":"Jane","lastName":"Doe","email":"jane@acme.com","message":"User logged in!"}

## Login when password reset is required

### Request

`POST /api/auth/login`

    curl -i -H 'Accept: application/json' -H 'Content-Type: application/json' -X POST \
      -d '{"email":"newuser@acme.com","password":"Temp1!","voluntaryReset":true}' \
      http://localhost:3000/api/auth/login

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"message":"Password reset required","authToken":"<temp_reset_jwt_token>"}

## Demo Login

### Request

`POST /api/auth/demo-login`

    curl -i -H 'Accept: application/json' -H 'Content-Type: application/json' -X POST \
      -d '{"email":"demo@acme.com","password":"Demo1!","environment":"adminEnvironment"}' \
      http://localhost:3000/api/auth/demo-login

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"authToken":"<jwt_token>","message":"User logged in!"}

## Reset Password

Requires a `password_reset_only` Bearer token returned by `/api/auth/login`.

### Request

`PUT /api/auth/password-reset`

    curl -i -H 'Accept: application/json' -H 'Content-Type: application/json' -H 'Authorization: Bearer <temp_reset_jwt_token>' -X PUT \
      -d '{"email":"newuser@acme.com","oldPassword":"Temp1!","newPassword":"NewSecret1!"}' \
      http://localhost:3000/api/auth/password-reset

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"authToken":"<jwt_token>","message":"User logged in!"}

## Get list of Departments

### Request

`GET /api/department/`

    curl -i -H 'Accept: application/json' -H 'Authorization: Bearer <jwt_token>' \
      http://localhost:3000/api/department/

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"departments":[]}

## Create a new Department

Requires `Admin` role.

### Request

`POST /api/department/new-department`

    curl -i -H 'Accept: application/json' -H 'Content-Type: application/json' -H 'Authorization: Bearer <jwt_token>' -X POST \
      -d '{"name":"IT Support","ticketTypes":[{"typeName":"Hardware","fields":[{"name":"Asset Tag","expectedType":"String","dataSource":"","required":true}]}],"config":{"assignmentStrategy":"Load Balance"}}' \
      http://localhost:3000/api/department/new-department

### Response

    HTTP/1.1 201 Created
    Content-Type: application/json; charset=utf-8

    {"message":"Department IT Support added to system","department":{"_id":"65f1a2b3c4d5e6f7a8b9c0d1","companyId":"65f1a2b3c4d5e6f7a8b9c000","name":"IT Support","ticketTypes":[{"typeName":"Hardware","fields":[{"name":"Asset Tag","expectedType":"String","dataSource":"","required":true}]}],"config":{"assignmentStrategy":"Load Balance"}}}

## Get a specific Department

### Request

`GET /api/department/:id`

    curl -i -H 'Accept: application/json' -H 'Authorization: Bearer <jwt_token>' \
      http://localhost:3000/api/department/65f1a2b3c4d5e6f7a8b9c0d1

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"department":{"_id":"65f1a2b3c4d5e6f7a8b9c0d1","companyId":"65f1a2b3c4d5e6f7a8b9c000","name":"IT Support","ticketTypes":[{"typeName":"Hardware","fields":[{"name":"Asset Tag","expectedType":"String","dataSource":"","required":true}]}],"config":{"assignmentStrategy":"Load Balance"}}}

## Get a non-existent Department

### Request

`GET /api/department/:id`

    curl -i -H 'Accept: application/json' -H 'Authorization: Bearer <jwt_token>' \
      http://localhost:3000/api/department/65f1a2b3c4d5e6f7a8b9c999

### Response

    HTTP/1.1 404 Not Found
    Content-Type: application/json; charset=utf-8

    {"message":"Department not found"}

## Edit a Department

Requires `Admin` or `Manager` role.

### Request

`PUT /api/department/edit-department/:deptId`

    curl -i -H 'Accept: application/json' -H 'Content-Type: application/json' -H 'Authorization: Bearer <jwt_token>' -X PUT \
      -d '{"name":"IT & Infrastructure","config":{"assignmentStrategy":"Manual"}}' \
      http://localhost:3000/api/department/edit-department/65f1a2b3c4d5e6f7a8b9c0d1

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"message":"Department Updated","department":{"_id":"65f1a2b3c4d5e6f7a8b9c0d1","companyId":"65f1a2b3c4d5e6f7a8b9c000","name":"IT & Infrastructure","ticketTypes":[{"typeName":"Hardware","fields":[{"name":"Asset Tag","expectedType":"String","dataSource":"","required":true}]}],"config":{"assignmentStrategy":"Manual"}}}

## Get list of Users

### Request

`GET /api/users/`

    curl -i -H 'Accept: application/json' -H 'Authorization: Bearer <jwt_token>' \
      http://localhost:3000/api/users/

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"userArray":[{"_id":"65f1a2b3c4d5e6f7a8b9c0a1","firstName":"Jane","lastName":"Doe","email":"jane@acme.com","role":"Admin","departmentId":null}]}

## Create a new User

Requires `Admin` role.

### Request

`POST /api/users/new-user`

    curl -i -H 'Accept: application/json' -H 'Content-Type: application/json' -H 'Authorization: Bearer <jwt_token>' -X POST \
      -d '{"jobTitle":"Support Engineer","firstName":"John","lastName":"Smith","email":"john@acme.com","password":"UserPass1!","departmentId":"65f1a2b3c4d5e6f7a8b9c0d1","role":"User"}' \
      http://localhost:3000/api/users/new-user

### Response

    HTTP/1.1 201 Created
    Content-Type: application/json; charset=utf-8

    {"message":"New user successfully created."}

## Get a specific User

### Request

`GET /api/users/:id`

    curl -i -H 'Accept: application/json' -H 'Authorization: Bearer <jwt_token>' \
      http://localhost:3000/api/users/65f1a2b3c4d5e6f7a8b9c0a2

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"message":"User found!","user":{"_id":"65f1a2b3c4d5e6f7a8b9c0a2","jobTitle":"Support Engineer","firstName":"John","lastName":"Smith","email":"john@acme.com","role":"User","departmentId":"65f1a2b3c4d5e6f7a8b9c0d1"}}

## Update a User

Requires `Admin` or `Manager` role.

### Request

`PUT /api/users/update-user/:userId`

    curl -i -H 'Accept: application/json' -H 'Content-Type: application/json' -H 'Authorization: Bearer <jwt_token>' -X PUT \
      -d '{"jobTitle":"Senior Support Engineer","role":"Manager"}' \
      http://localhost:3000/api/users/update-user/65f1a2b3c4d5e6f7a8b9c0a2

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"message":"User updated successfully","user":{"_id":"65f1a2b3c4d5e6f7a8b9c0a2","jobTitle":"Senior Support Engineer","firstName":"John","lastName":"Smith","email":"john@acme.com","role":"Manager","departmentId":"65f1a2b3c4d5e6f7a8b9c0d1"}}

## Delete a User

Requires `Admin` or `Manager` role.

### Request

`DELETE /api/users/delete/:userId`

    curl -i -H 'Accept: application/json' -H 'Authorization: Bearer <jwt_token>' -X DELETE \
      http://localhost:3000/api/users/delete/65f1a2b3c4d5e6f7a8b9c0a2

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"message":"User deleted!"}

## Create a new Ticket

### Request

`POST /api/ticket/create`

    curl -i -H 'Accept: application/json' -H 'Content-Type: application/json' -H 'Authorization: Bearer <jwt_token>' -X POST \
      -d '{"title":"Laptop won'\''t boot","description":{"bodyText":"Power light blinks twice.","mentions":[],"attachments":[]},"ticketType":"Hardware","departmentId":"65f1a2b3c4d5e6f7a8b9c0d1","customAttributes":[{"key":"Asset Tag","value":"LT-1042"}]}' \
      http://localhost:3000/api/ticket/create

### Response

    HTTP/1.1 201 Created
    Content-Type: application/json; charset=utf-8

    {"message":"Ticket #1 created!","id":"65f1a2b3c4d5e6f7a8b9c0e1"}

## Get list of Tickets

Returns non-closed tickets (scoped to the user's department unless the user is an `Admin` or `?search=true` is passed).

### Request

`GET /api/ticket/`

    curl -i -H 'Accept: application/json' -H 'Authorization: Bearer <jwt_token>' \
      http://localhost:3000/api/ticket/

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"message":"Tickets loaded","ticketArray":[{"_id":"65f1a2b3c4d5e6f7a8b9c0e1","ticketNumber":1,"title":"Laptop won't boot","ticketType":"Hardware","status":"Open","departmentId":{"_id":"65f1a2b3c4d5e6f7a8b9c0d1","name":"IT & Infrastructure"}}]}

## Get Ticket Counts for Views

### Request

`GET /api/ticket/counts`

    curl -i -H 'Accept: application/json' -H 'Authorization: Bearer <jwt_token>' \
      http://localhost:3000/api/ticket/counts

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"message":"Ticket counts calculated","ticketCounts":[{"team":[{"ticketCount":1}],"assigned":[{"ticketCount":1}],"raisedByUser":[{"ticketCount":1}],"closed":[]}]}

## Search Tickets

Supports query parameters: `_id`, `ticketNumber`, `status`, `departmentId`, `ticketType`, `assignedTo`, `createdBy`, `page`, and `limit`.

### Request

`GET /api/ticket/search`

    curl -i -H 'Accept: application/json' -H 'Authorization: Bearer <jwt_token>' \
      'http://localhost:3000/api/ticket/search?status=Open&page=1&limit=10'

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"message":"Search complete","results":[{"_id":"65f1a2b3c4d5e6f7a8b9c0e1","ticketNumber":1,"title":"Laptop won't boot","status":"Open"}],"totalPages":1,"currentPage":"1"}

## Get Tickets Requested by Current User

### Request

`GET /api/ticket/user-requested`

    curl -i -H 'Accept: application/json' -H 'Authorization: Bearer <jwt_token>' \
      http://localhost:3000/api/ticket/user-requested

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"message":"Tickets loaded","ticketArray":[{"_id":"65f1a2b3c4d5e6f7a8b9c0e1","ticketNumber":1,"title":"Laptop won't boot","status":"Open"}]}

## Get S3 Presigned Upload URL

### Request

`GET /api/ticket/presigned-url`

    curl -i -H 'Accept: application/json' -H 'Authorization: Bearer <jwt_token>' \
      'http://localhost:3000/api/ticket/presigned-url?fileName=error.png&fileType=image/png'

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"uploadUrl":"https://<bucket>.s3.<region>.amazonaws.com/attachments/1700000000000-error.png?...","fileUrl":"https://<bucket>.s3.<region>.amazonaws.com/attachments/1700000000000-error.png","fileName":"error.png","fileType":"image/png"}

## Get a specific Ticket

### Request

`GET /api/ticket/:id`

    curl -i -H 'Accept: application/json' -H 'Authorization: Bearer <jwt_token>' \
      http://localhost:3000/api/ticket/65f1a2b3c4d5e6f7a8b9c0e1

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"_id":"65f1a2b3c4d5e6f7a8b9c0e1","ticketNumber":1,"title":"Laptop won't boot","description":{"bodyText":"Power light blinks twice.","mentions":[],"attachments":[]},"ticketType":"Hardware","status":"Open","followers":[]}

## Get a non-existent Ticket

### Request

`GET /api/ticket/:id`

    curl -i -H 'Accept: application/json' -H 'Authorization: Bearer <jwt_token>' \
      http://localhost:3000/api/ticket/65f1a2b3c4d5e6f7a8b9c999

### Response

    HTTP/1.1 404 Not Found
    Content-Type: application/json; charset=utf-8

    {"message":"Ticket with ID 65f1a2b3c4d5e6f7a8b9c999 not found"}

## Update Ticket Metadata

Valid `status` values are `"Open"`, `"In progress"`, and `"Closed"`.

### Request

`PUT /api/ticket/:id/update`

    curl -i -H 'Accept: application/json' -H 'Content-Type: application/json' -H 'Authorization: Bearer <jwt_token>' -X PUT \
      -d '{"status":"In progress","assignedTo":"65f1a2b3c4d5e6f7a8b9c0a1","followers":["65f1a2b3c4d5e6f7a8b9c0a1"]}' \
      http://localhost:3000/api/ticket/65f1a2b3c4d5e6f7a8b9c0e1/update

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"ticket":{"_id":"65f1a2b3c4d5e6f7a8b9c0e1","ticketNumber":1,"status":"In progress","assignedTo":"65f1a2b3c4d5e6f7a8b9c0a1","followers":["65f1a2b3c4d5e6f7a8b9c0a1"]},"message":"Ticket #65f1a2b3c4d5e6f7a8b9c0e1 updated!"}

## Follow a Ticket

### Request

`GET /api/ticket/:id/follow`

    curl -i -H 'Accept: application/json' -H 'Content-Type: application/json' -H 'Authorization: Bearer <jwt_token>' -X GET \
      -d '{"follower":["65f1a2b3c4d5e6f7a8b9c0a1"]}' \
      http://localhost:3000/api/ticket/65f1a2b3c4d5e6f7a8b9c0e1/follow

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"ticket":{"_id":"65f1a2b3c4d5e6f7a8b9c0e1","followers":["65f1a2b3c4d5e6f7a8b9c0a1"]},"message":"Ticket #65f1a2b3c4d5e6f7a8b9c0e1 updated!"}

## Add a Comment to a Ticket

### Request

`POST /api/ticket/:id/add-comment`

    curl -i -H 'Accept: application/json' -H 'Content-Type: application/json' -H 'Authorization: Bearer <jwt_token>' -X POST \
      -d '{"bodyText":"Investigating power supply issue.","uploadedFiles":[],"mentions":["65f1a2b3c4d5e6f7a8b9c0a1"]}' \
      http://localhost:3000/api/ticket/65f1a2b3c4d5e6f7a8b9c0e1/add-comment

### Response

    HTTP/1.1 201 Created
    Content-Type: application/json; charset=utf-8

    {"message":"Comment added","comment":{"_id":"65f1a2b3c4d5e6f7a8b9c0f1","ticketId":"65f1a2b3c4d5e6f7a8b9c0e1","postedBy":"65f1a2b3c4d5e6f7a8b9c0a1","bodyText":"Investigating power supply issue.","mentions":["65f1a2b3c4d5e6f7a8b9c0a1"],"attachments":[]}}

## Get Comments for a Ticket

### Request

`GET /api/ticket/:id/get-comments`

    curl -i -H 'Accept: application/json' -H 'Authorization: Bearer <jwt_token>' \
      'http://localhost:3000/api/ticket/65f1a2b3c4d5e6f7a8b9c0e1/get-comments?page=1&limit=10'

### Response

    HTTP/1.1 200 OK
    Content-Type: application/json; charset=utf-8

    {"message":"Search complete","results":[{"_id":"65f1a2b3c4d5e6f7a8b9c0f1","ticketId":"65f1a2b3c4d5e6f7a8b9c0e1","postedBy":{"_id":"65f1a2b3c4d5e6f7a8b9c0a1","firstName":"Jane","lastName":"Doe"},"bodyText":"Investigating power supply issue.","mentions":["65f1a2b3c4d5e6f7a8b9c0a1"],"attachments":[]}],"totalPages":1,"currentPage":"1"}

## License

[MIT](https://opensource.org/licenses/MIT)

<hr>

<h3 align="center">
  <a href="https://wisetickets.co.uk/demo-login">[FOR RECRUITERS] Demo login</a> |
  <a href="https://wisetickets.co.uk/">Visit the live app</a> |
  <a href="https://github.com/UnidentifiableUsername1001/ticketing-app-frontend">View Client</a>
</h3>