'use strict';
// ── delete.js ────────────────────────────────────────────────────────────────
const { DeleteCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, ok, notFound, serverError } = require('/opt/nodejs/index');
const TABLE = process.env.INCIDENTS_TABLE;

exports.handler = async (event) => {
  try {
    const { id } = event.pathParameters;

    const existing = await docClient.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'id = :id',
      ExpressionAttributeValues: { ':id': id },
      Limit: 1,
    }));

    if (!existing.Items || existing.Items.length === 0) return notFound('Incident');
    const item = existing.Items[0];

    await docClient.send(new DeleteCommand({
      TableName: TABLE,
      Key: { id: item.id, createdAt: item.createdAt },
    }));

    return ok({ message: 'Incident deleted', id });
  } catch (err) {
    return serverError(err);
  }
};
