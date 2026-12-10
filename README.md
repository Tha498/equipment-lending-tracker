# Equipment Lending Tracker

A full-stack web application to replace office equipment tracking spreadsheets. Built with **React (JavaScript + Vite)**, **Node.js (Express)**, and **MySQL 8.0**.

---

## Tech Stack & Design Choices

- **Frontend — React (JavaScript) + Vite**: Component-based UI with clean separation between API client (`src/api/client.js`), shared UI primitives (`Alert`, `ConfirmModal`, `Pagination`, `StatusBadge`), and feature modules (`equipment/`, `loans/`). Plain CSS (`App.css`) avoids unnecessary UI framework overhead while providing responsive layout, overdue row highlighting, and accessible modals.
- **Backend — Node.js + Express**: Layered architecture (`routes -> controllers -> services -> db`) keeps HTTP handling separate from business rules and makes the service layer unit-testable with an injectable database pool.
- **Database — MySQL 8.0 (`mysql2/promise`)**: Uses InnoDB transactions, `SELECT ... FOR UPDATE` row-level locking for concurrency safety, foreign key constraints (`ON DELETE RESTRICT`), `CHECK` constraints, and parameterized `?` queries everywhere to prevent SQL injection.

---

## Project Structure

```text
Equipment Lending Tracker/
├── database/
│   ├── schema.sql              # Database, tables, PK/FK, CHECK constraints, indexes
│   ├── seed.sql                # 8 sample equipment records & 3 sample loans
│   └── init.sql                # Combined schema + seed script
├── backend/
│   ├── src/
│   │   ├── config/db.js        # MySQL pool & transaction helper
│   │   ├── controllers/        # Express request/response handlers
│   │   ├── middleware/         # 404 & centralized error handler
│   │   ├── routes/             # /api/equipment & /api/loans routers
│   │   ├── services/           # Business rules & SQL queries
│   │   ├── utils/              # AppError & validation helpers
│   │   └── app.js              # Express app configuration
│   ├── tests/                  # Unit tests (node:test)
│   ├── .env.example
│   ├── Dockerfile
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── api/client.js       # Fetch client & ApiError wrapper
│   │   ├── components/         # common/, equipment/, loans/
│   │   ├── utils/dateUtils.js  # Local date helpers
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── main.jsx
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   └── vite.config.js
└── docker-compose.yml
```

---

## Local Setup Instructions

### Prerequisites
- **Node.js** v18+ (tested with v25.5.0)
- **MySQL Server** 8.0+

### 1. Database Setup (MySQL)

Run the schema and seed scripts in MySQL (or run `database/init.sql` directly):

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

This creates the `equipment_lending_tracker` database with the `equipment` and `loans` tables, 8 sample equipment items, and 3 sample loan records (1 active, 1 overdue, 1 returned).

### 2. Backend Setup

```bash
cd backend
npm install
```

Configure `backend/.env` (copy from `backend/.env.example` if needed) and set your MySQL password:

```env
PORT=5000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=equipment_lending_tracker
CORS_ORIGIN=http://localhost:5173
```

Start the API server:

```bash
npm run dev
# or for production:
npm start
```

Verify the API is running: `http://localhost:5000/api/health`

### 3. Frontend Setup

Open a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests to `http://localhost:5000`.

---

## Docker Compose Setup (Bonus)

If you have Docker & Docker Compose installed, you can start MySQL, the Node.js backend, and the React frontend together:

```bash
docker compose up --build
```

- Frontend: `http://localhost:8080`
- Backend API: `http://localhost:5000`
- MySQL: `localhost:3306` (automatically initialized with `database/init.sql`)

---

## Running Unit Tests (Bonus)

The backend includes unit tests covering input validation, all 6 business rules, HTTP error status codes, and concurrent borrowing of the last available unit:

```bash
cd backend
npm test
```

---

## API Reference

| Method | Endpoint | Purpose | Success Codes |
| ------ | -------- | ------- | ------------- |
| `GET` | `/api/equipment` | List equipment with `available_quantity`; supports `?search=`, `?category=`, `?page=`, `?limit=`, `?all=true` | `200` |
| `POST` | `/api/equipment` | Add equipment (`name`, `category`, `total_quantity`) | `201` |
| `PUT` | `/api/equipment/:id` | Edit equipment; rejects reducing `total_quantity` below active loaned quantity | `200` |
| `DELETE` | `/api/equipment/:id` | Delete equipment; rejects items with any loan history | `200` |
| `GET` | `/api/loans` | List loans; supports `?status=active\|returned\|overdue\|all`, `?search=`, `?page=`, `?limit=` | `200` |
| `POST` | `/api/loans` | Borrow equipment (`equipment_id`, `borrower_name`, `quantity`, `due_date`) | `201` |
| `PATCH` | `/api/loans/:id/return` | Mark a loan as returned (`returned_at = CURRENT_TIMESTAMP`) | `200` |
| `GET` | `/api/health` | Check API and MySQL connectivity | `200` |

Error status codes returned consistently as `{ "error": "..." }`:
- `400 Bad Request` — Invalid input, missing required fields, quantity `< 1`, invalid/past `due_date`, or invalid query filter.
- `404 Not Found` — Nonexistent equipment ID, loan ID, or API route.
- `409 Conflict` — Loan exceeds available quantity, returning an already-returned loan, deleting equipment with loan history, or reducing `total_quantity` below currently loaned quantity.

---

## Business Rules & Concurrency Handling

1. **Available quantity**: Calculated dynamically as `total_quantity - SUM(unreturned loan quantities)`.
2. **Borrow limit**: `POST /api/loans` verifies `quantity <= available_quantity` inside an InnoDB transaction.
3. **Positive quantity & valid due date**: Quantity must be an integer `>= 1` and `due_date` (`YYYY-MM-DD`) cannot be earlier than today's date.
4. **Single return**: `PATCH /api/loans/:id/return` locks the loan row (`FOR UPDATE`) and rejects already-returned loans with `409`.
5. **Preserve loan history**: `DELETE /api/equipment/:id` rejects deletion with `409` if any loan rows reference the equipment (also enforced by `FOREIGN KEY ... ON DELETE RESTRICT`).
6. **Protect active loans on edit**: `PUT /api/equipment/:id` locks the equipment row (`FOR UPDATE`) and rejects `total_quantity < currently loaned quantity` with `409`.
7. **Concurrency safety (Bonus)**: `POST /api/loans` executes inside a database transaction and locks the target equipment row with `SELECT ... FOR UPDATE`, serializing concurrent requests so two employees cannot both borrow the last remaining unit.

---

## Assumptions

- **No authentication**: As specified in the assignment, no login/auth is included.
- **Due dates are calendar dates (`DATE`)**: `due_date` is stored as `YYYY-MM-DD`. A loan due today is valid on creation and becomes `overdue` once `due_date < CURDATE()` while `returned_at IS NULL`.
- **Active vs. Overdue loans**: Filtering by `status=active` returns all unreturned loans (`returned_at IS NULL`, including overdue ones); filtering by `status=overdue` narrows to unreturned loans past their due date (`returned_at IS NULL AND due_date < CURDATE()`).
- **Zero initial stock allowed**: Creating equipment with `total_quantity = 0` is permitted (shows `0 available` and disables borrowing until stock is increased).
- **AI Assistance Disclosure**: AI coding assistance was used to scaffold the project structure, React components, and documentation.
