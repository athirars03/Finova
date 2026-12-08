# Finova

**Track Smarter. Spend Better.**

Personal, Business & Shop Expense Manager. One app for your everyday spending, business costs, and shop finances.

**Stack:** HTML, CSS, JavaScript (frontend) · Node.js + Express (backend) · SQLite (built into Node 22+) · JWT + bcrypt (login)

## Screenshots

###  Login
![Login Screen](screenshots/login.png)


### Dashboard  
![Finova Dashboard](screenshots/dashboard.png)


### Add Transaction 
![Add Transaction](screenshots/transaction-adding.png)

### Dark Mode
![Finova Dark Mode](screenshots/darkmode.png)

### Light Mode
![Finova Light Mode](screenshots/lightmode.png)
![Finova Light Mode Analytics](screenshots/lightmode2.png)





## Run it
1. Install Node.js (LTS)
2. Open this folder in VS Code, then open the terminal
3. `npm install`
4. `npm start`
5. Visit http://localhost:3000 and create an account

## Features
- Register and login (passwords hashed, JWT sessions)
- Personal / Business / Shop workspaces with separate categories
- Add, edit, delete transactions; search and filters
- Dashboard cards, monthly budget alert, category and 6-month charts
- Dark mode and CSV export
- Each user sees only their own data

## API
| Method | Route | Purpose |
|---|---|---|
| POST | /api/register, /api/login | Auth |
| GET | /api/data | All user data |
| POST/PUT/DELETE | /api/tx, /api/tx/:id | Transactions |
| PUT | /api/budget | Monthly budget |

## Folder
- `server.js` – API and database
- `public/index.html` – the web app
- `finova.db` – created automatically on first run (do not commit)

Set a real `JWT_SECRET` environment variable before deploying.

