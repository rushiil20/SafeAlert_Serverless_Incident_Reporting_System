'use strict';

const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand,
  ScanCommand,
  UpdateCommand,
  DeleteCommand,
} = require('@aws-sdk/lib-dynamodb');
const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');
const { v4: uuidv4 } = require('uuid');

const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const sns = new SNSClient({});

const TABLE = process.env.INCIDENTS_TABLE;
const TOPIC_ARN = process.env.SNS_TOPIC_ARN;

// ── Helpers ───────────────────────────────────────────────

function response(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Authorization,Content-Type',
    },
    body: JSON.stringify(body),
  };
}

function parseBody(event) {
  if (typeof event.body === 'string') return JSON.parse(event.body);
  return event.body || {};
}

async function notifyCritical(incident) {
  if (!TOPIC_ARN || incident.severity !== 'critical') return;
  await sns.send(
    new PublishCommand({
      TopicArn: TOPIC_ARN,
      Subject: `[CRITICAL] SafeAlert: ${incident.title}`,
      Message: [
        `A critical incident has been reported.`,
        ``,
        `Title:    ${incident.title}`,
        `Location: ${incident.location || 'Unknown'}`,
        `Category: ${incident.category || 'N/A'}`,
        `Injuries: ${incident.injuriesReported ? 'YES' : 'No'}`,
        ``,
        `Description:`,
        incident.description || '(none)',
        ``,
        `View in SafeAlert dashboard for details.`,
      ].join('\n'),
      MessageAttributes: {
        severity: { DataType: 'String', StringValue: 'critical' },
      },
    })
  );
}

// ── Route handlers ────────────────────────────────────────

async function listIncidents(event) {
  const { severity, status, limit } = event.queryStringParameters || {};

  let filterExpr = [];
  let exprNames = {};
  let exprValues = {};

  if (severity) {
    filterExpr.push('#sev = :sev');
    exprNames['#sev'] = 'severity';
    exprValues[':sev'] = severity;
  }
  if (status) {
    filterExpr.push('#st = :st');
    exprNames['#st'] = 'status';
    exprValues[':st'] = status;
  }

  const params = {
    TableName: TABLE,
    ...(filterExpr.length && {
      FilterExpression: filterExpr.join(' AND '),
      ExpressionAttributeNames: exprNames,
      ExpressionAttributeValues: exprValues,
    }),
    ...(limit && { Limit: parseInt(limit, 10) }),
  };

  const { Items } = await dynamo.send(new ScanCommand(params));
  const sorted = (Items || []).sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
  return response(200, sorted);
}

async function getIncident(event) {
  const { id } = event.pathParameters;
  const { Item } = await dynamo.send(
    new GetCommand({ TableName: TABLE, Key: { id } })
  );
  if (!Item) return response(404, { message: 'Incident not found' });
  return response(200, Item);
}

async function createIncident(event) {
  const body = parseBody(event);

  if (!body.title || !body.severity) {
    return response(400, { message: 'title and severity are required' });
  }

  // Extract reporter from Cognito JWT claims
  const claims = event.requestContext?.authorizer?.claims || {};
  const reportedBy = claims.email || claims['cognito:username'] || 'unknown';

  const incident = {
    id: uuidv4(),
    title: body.title,
    description: body.description || '',
    severity: body.severity,
    status: body.status || 'open',
    category: body.category || 'other',
    location: body.location || '',
    injuriesReported: !!body.injuriesReported,
    immediateActionTaken: body.immediateActionTaken || '',
    reportedBy,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    attachments: [],
  };

  await dynamo.send(new PutCommand({ TableName: TABLE, Item: incident }));
  await notifyCritical(incident);

  return response(201, incident);
}

async function updateIncident(event) {
  const { id } = event.pathParameters;
  const body = parseBody(event);

  const allowedFields = ['status', 'resolutionNotes', 'severity', 'description', 'location'];
  const updates = [];
  const exprNames = {};
  const exprValues = { ':updatedAt': new Date().toISOString() };

  for (const field of allowedFields) {
    if (body[field] !== undefined) {
      updates.push(`#${field} = :${field}`);
      exprNames[`#${field}`] = field;
      exprValues[`:${field}`] = body[field];
    }
  }

  if (updates.length === 0) return response(400, { message: 'No valid fields to update' });

  updates.push('#updatedAt = :updatedAt');
  exprNames['#updatedAt'] = 'updatedAt';

  const { Attributes } = await dynamo.send(
    new UpdateCommand({
      TableName: TABLE,
      Key: { id },
      UpdateExpression: `SET ${updates.join(', ')}`,
      ExpressionAttributeNames: exprNames,
      ExpressionAttributeValues: exprValues,
      ReturnValues: 'ALL_NEW',
    })
  );

  return response(200, Attributes);
}

async function deleteIncident(event) {
  const { id } = event.pathParameters;
  await dynamo.send(new DeleteCommand({ TableName: TABLE, Key: { id } }));
  return response(204, {});
}

// ── Main handler ──────────────────────────────────────────

exports.handler = async (event) => {
  try {
    const method = event.httpMethod;
    const hasId = !!event.pathParameters?.id;

    if (method === 'GET' && !hasId) return listIncidents(event);
    if (method === 'GET' && hasId) return getIncident(event);
    if (method === 'POST') return createIncident(event);
    if (method === 'PUT' && hasId) return updateIncident(event);
    if (method === 'DELETE' && hasId) return deleteIncident(event);

    return response(405, { message: 'Method not allowed' });
  } catch (err) {
    console.error('Handler error:', err);
    return response(500, { message: 'Internal server error', detail: err.message });
  }
};
