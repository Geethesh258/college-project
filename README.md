# Job Automation System

A simple Node.js web application built with Express and MySQL using MVC architecture.

## Project Structure

```
/
├── routes/              # Express routes
├── controllers/         # Route controllers
├── models/             # Database models
├── views/              # EJS templates
├── public/             # Static files
├── config/             # Configuration files
├── app.js              # Main application file
├── package.json        # Dependencies
└── .env               # Environment variables
```

## Installation

1. Install dependencies:
```bash
npm install
```

2. Create a `.env` file based on `.env.example`:
```bash
cp .env.example .env
```

3. Update `.env` with your MySQL credentials:
```
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=job_automation
PORT=3000
```

4. Create MySQL database:
```sql
CREATE DATABASE job_automation;

USE job_automation;

CREATE TABLE jobs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  status VARCHAR(50) DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

## Running the Application

Development mode (with auto-reload):
```bash
npm run dev
```

Production mode:
```bash
npm start
```

Visit `http://localhost:3000` in your browser.

## Features

- Express.js web framework
- MySQL database connection pooling
- EJS templating engine
- MVC architecture pattern
- Error handling middleware
- RESTful routing

## Job Sources

The app currently aggregates jobs from these sources:

- Greenhouse public job boards
- Remotive API
- RemoteOK API
- Arbeitnow API
- Indeed and Lever adapters are kept as legacy/demo sources

You can enable or disable feeds from the Aggregation page without changing code.

## Best Next Additions

- Source manager with enable/disable toggles
- Saved searches with alerts
- Deduplication across sources
- Freshness timestamps per job
- Source health status in the UI

## Dependencies

- **express** - Web framework
- **mysql2** - MySQL client
- **ejs** - Templating engine
- **nodemon** (dev) - Auto-restart on file changes

## License

ISC
