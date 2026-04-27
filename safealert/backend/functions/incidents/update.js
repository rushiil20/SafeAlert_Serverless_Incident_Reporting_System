'use strict';

const { UpdateCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, ok, notFound, badRequest, serverError, STATUS_VALUES } = require('/opt/nodejs/index');

const TABLE = process.env.INCIDENTS_TABLE;

/**
 * PUT /incidents/{id}
 * Partial update — only provided fields are changed.
 */
exports.handler = async (event) => {
  try {
    const { id } = event.pathParameters;
    const body = JSON.parse(event.body || '{}');

    // Verify incident exists
    const existing = await docClient.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'id = :id',
      ExpressionAttributeValues: { ':id': id },
      Limit: 1,
    }));

    if (!existing.Items || existing.Items.length === 0) {
      return notFound('Incident');
    }

    const item = existing.Items[0];

    // Validate status if provided
    if (body.status && !STATUS_VALUES.includes(body.status.toUpperCase())) {
      return badRequest(`status must be one of: ${STATUS_VALUES.join(', ')}`);
    }

    // Build dynamic update expression
    const updates = [];
    const names = {};
    const values = { ':updatedAt': new Date().toISOString() };

    const allowedFields = ['title', 'description', 'severity', 'type', 'location',
      'status', 'immediateActions', 'tags', 'injuriesReported', 'affectedPersonnel',
      'reporterContact', 'attachmentKeys'];

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        const placeholder = `#${field}`;
        names[placeholder] = field;
        values[`:${field}`] = typeof body[field] === 'string'
          ? body[field].toUpperCase === undefined ? body[field] : body[field]
          : body[field];
        updates.push(`${placeholder} = :${field}`);
      }
    }

    if (updates.length === 0) {
      return badRequest('No valid fields provided for update');
    }

    updates.push('updatedAt = :updatedAt');

    const result = await docClient.send(new UpdateCommand({
      TableName: TABLE,
      Key: { id: item.id, createdAt: item.createdAt },
      UpdateExpression: `SET ${updates.join(', ')}`,
      ExpressionAttributeNames: Object.keys(names).length ? names : undefined,
      ExpressionAttributeValues: values,
      ReturnValues: 'ALL_NEW',
    }));

    return ok({ incident: result.Attributes });
  } catch (err) {
    return serverError(err);
  }
};
