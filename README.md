# Vantage Convent School Fee System

A fresh MERN application for quarterly academic and transport fee management.

## Run locally

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:4000
- Health check: http://localhost:4000/api/health

The local MongoDB and initial administrator settings are in `Backend/.env`, which is ignored by Git. Use the Admin portal to create employee accounts and configure the fee structure before recording payments.

## Access rules

- Employees can create students and permanently record payments.
- Admins can do everything employees can, plus edit students, manage employee access, update fee rules, and inspect the audit trail.
- Authentication uses an HTTP-only, same-site cookie with an eight-hour expiry.
