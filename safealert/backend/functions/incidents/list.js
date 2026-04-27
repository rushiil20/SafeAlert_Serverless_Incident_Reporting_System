'use strict';

const { ScanCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, ok, serverError } = require('/opt/nodejs/index');

const TABLE = process.env.INCIDENTS_TABLE;

/**
 * GET /incidents
 * Query params: status, severity, limit, lastKey (pagination)
 */
exports.handler = async (event) => {
  try {
    const { status, severity, limit = '50', lastKey } = event.queryStringParameters || {};

    let result;

    if (status) {
      // Query GSI by status
      result = await docClient.send(new QueryCommand({
        TableName: TABLE,
        IndexName: 'status-index',
        KeyConditionExpression: '#s = :status',
        ExpressionAttributeNames: { '#s': 'status' },
        ExpressionAttributeValues: { ':status': status.toUpperCase() },
        ScanIndexForward: false,
        Limit: parseInt(limit),
        ExclusiveStartKey: lastKey ? JSON.parse(Buffer.from(lastKey, 'base64').toString()) : undefined,
      }));
    } else if (severity) {
      // Query GSI by severity
      result = await docClient.send(new QueryCommand({
        TableName: TABLE,
        IndexName: 'severity-index',
        KeyConditionExpression: 'severity = :severity',
        ExpressionAttributeValues: { ':severity': severity.toUpperCase() },
        ScanIndexForward: false,
        Limit: parseInt(limit),
        ExclusiveStartKey: lastKey ? JSON.parse(Buffer.from(lastKey, 'base64').toString()) : undefined,
      }));
    } else {
      // Full scan (sorted client-side for simplicity in dev)
      result = await docClient.send(new ScanCommand({
        TableName: TABLE,
        Limit: parseInt(limit),
        ExclusiveStartKey: lastKey ? JSON.parse(Buffer.from(lastKey, 'base64').toString()) : undefined,
      }));
    }

    // Sort by createdAt descending
    const items = (result.Items || []).sort((a, b) =>
      new Date(b.createdAt) - new Date(a.createdAt)
    );

    return ok({
      incidents: items,
      count: items.length,
      nextKey: result.LastEvaluatedKey
        ? Buffer.from(JSON.stringify(result.LastEvaluatedKey)).toString('base64')
        : null,
    });
  } catch (err) {
    return serverError(err);
  }
};
