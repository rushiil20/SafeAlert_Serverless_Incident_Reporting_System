'use strict';

const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient } = require('@aws-sdk/lib-dynamodb');
const { SNSClient } = require('@aws-sdk/client-sns');
const { S3Client } = require('@aws-sdk/client-s3');

// ── AWS Clients (reused across warm Lambda invocations) ──────────────────────

const dynamoClient = new DynamoDBClient({ region: process.env.AWS_REGION || 'us-east-1' });
const docClient = DynamoDBDocumentClient.from(dynamoClient, {
  marshallOptions: { removeUndefinedValues: true },
});

const snsClient = new SNSClient({ region: process.env.AWS_REGION || 'us-east-1' });
const s3Client = new S3Client({ region: process.env.AWS_REGION || 'us-east-1' });

// ── HTTP Response Helpers ────────────────────────────────────────────────────

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
  'Content-Type': 'application/json',
};

const response = (statusCode, body) => ({
  statusCode,
  headers: CORS_HEADERS,
  body: JSON.stringify(body),
});

const ok = (data) => response(200, { success: true, data });
const created = (data) => response(201, { success: true, data });
const badRequest = (message) => response(400, { success: false, error: message });
const unauthorized = () => response(401, { success: false, error: 'Unauthorized' });
const notFound = (resource = 'Resource') => response(404, { success: false, error: `${resource} not found` });
const serverError = (err) => {
  console.error('Internal error:', err);
  return response(500, { success: false, error: 'Internal server error' });
};

// ── Input Validation ─────────────────────────────────────────────────────────

const SEVERITY_LEVELS = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const INCIDENT_TYPES = ['FIRE', 'CHEMICAL_SPILL', 'EQUIPMENT_FAILURE', 'INJURY', 'NEAR_MISS', 'SECURITY', 'ENVIRONMENTAL', 'OTHER'];
const STATUS_VALUES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];

const validateIncident = (body) => {
  const errors = [];
  if (!body.title || body.title.trim().length < 3) errors.push('title must be at least 3 characters');
  if (!body.description || body.description.trim().length < 10) errors.push('description must be at least 10 characters');
  if (!SEVERITY_LEVELS.includes(body.severity)) errors.push(`severity must be one of: ${SEVERITY_LEVELS.join(', ')}`);
  if (!INCIDENT_TYPES.includes(body.type)) errors.push(`type must be one of: ${INCIDENT_TYPES.join(', ')}`);
  if (!body.location || body.location.trim().length < 2) errors.push('location is required');
  return errors;
};

// ── User extraction from Cognito JWT ─────────────────────────────────────────

const extractUser = (event) => {
  const claims = event?.requestContext?.authorizer?.claims || {};
  return {
    id: claims.sub || 'unknown',
    email: claims.email || 'unknown',
    name: claims.name || claims['cognito:username'] || 'Unknown User',
    groups: claims['cognito:groups'] || [],
  };
};

module.exports = {
  docClient,
  snsClient,
  s3Client,
  ok,
  created,
  badRequest,
  unauthorized,
  notFound,
  serverError,
  validateIncident,
  extractUser,
  SEVERITY_LEVELS,
  INCIDENT_TYPES,
  STATUS_VALUES,
};
