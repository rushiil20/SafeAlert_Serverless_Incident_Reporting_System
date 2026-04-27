# SafeAlert — Serverless Incident Reporting System

A production-grade industrial incident reporting and tracking platform built with React.js, AWS Lambda, DynamoDB, SNS, and S3.

## Architecture Overview

```
Frontend (React + Cognito Auth)
        │
        ▼
API Gateway (REST)
        │
   ┌────┴────┐
   ▼         ▼
Lambda    Lambda          ← Node.js serverless functions
(CRUD)   (Alerts)
   │         │
   ▼         ▼
DynamoDB   SNS/SES        ← Storage + Notifications
   │
   ▼
  S3                      ← File attachments
```

## Tech Stack

| Layer        | Technology                        |
|--------------|-----------------------------------|
| Frontend     | React 18, React Router, Axios     |
| Auth         | AWS Cognito                       |
| Backend      | Node.js 18 via AWS Lambda         |
| Database     | AWS DynamoDB                      |
| File Storage | AWS S3                            |
| Alerts       | AWS SNS                           |
| IaC          | AWS SAM (template.yaml)           |
| CI/CD        | GitHub Actions                    |

## Project Structure

```
safealert/
├── frontend/               # React dashboard
│   └── src/
│       ├── components/     # Reusable UI components
│       ├── pages/          # Route-level pages
│       ├── hooks/          # Custom React hooks
│       └── utils/          # API clients, helpers
├── backend/
│   ├── functions/          # Lambda function handlers
│   │   ├── incidents/      # CRUD for incidents
│   │   ├── alerts/         # SNS alert dispatch
│   │   └── users/          # User management
│   └── layers/common/      # Shared utilities (DB, S3)
├── infrastructure/
│   └── template.yaml       # AWS SAM template
└── .github/workflows/      # CI/CD pipelines
```

## Getting Started

### Prerequisites
- Node.js 18+
- AWS CLI configured (`aws configure`)
- AWS SAM CLI (`brew install aws-sam-cli`)

### 1. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env        # fill in your Cognito values
npm start
```

### 2. Deploy Backend (SAM)
```bash
cd infrastructure
sam build
sam deploy --guided         # follow prompts on first deploy
```

### 3. CI/CD
Push to main → GitHub Actions builds and deploys automatically.
Set these secrets in your GitHub repo:
- AWS_ACCESS_KEY_ID
- AWS_SECRET_ACCESS_KEY
- AWS_REGION

## Key Features
- Secure auth via AWS Cognito (JWT)
- Real-time incident dashboard with filtering and search
- File attachments stored in S3 (pre-signed URLs)
- Instant SNS email/SMS alerts on critical incidents
- Auto-scaling Lambda — 30% lower ops cost vs EC2
- One-command SAM deploy + GitHub Actions CI/CD
