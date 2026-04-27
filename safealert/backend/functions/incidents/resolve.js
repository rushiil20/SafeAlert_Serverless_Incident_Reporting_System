'use strict';

const { UpdateCommand, QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { PublishCommand } = require('@aws-sdk/client-sns');
const { docClient, snsClient, ok, notFound, badRequest, serverError, extractUser } = require('/opt/nodejs/index');

const TABLE = process.env.INCIDENTS_TABLE;
const SNS_TOPIC_ARN = process.env.SNS_TOPIC_ARN;

/**
 * POST /incidents/{id}/resolve
 * Body: { resolutionNotes }
 */
exports.handler = async (event) => {
  try {
    const { id } = event.pathParameters;
    const body = JSON.parse(event.body || '{}');
    const user = extractUser(event);

    if (!body.resolutionNotes || body.resolutionNotes.trim().length < 5) {
      return badRequest('resolutionNotes must be at least 5 characters');
    }

    const existing = await docClient.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'id = :id',
      ExpressionAttributeValues: { ':id': id },
      Limit: 1,
    }));

    if (!existing.Items || existing.Items.length === 0) return notFound('Incident');
    const item = existing.Items[0];

    if (item.status === 'RESOLVED' || item.status === 'CLOSED') {
      return badRequest(`Incident is already ${item.status}`);
    }

    const now = new Date().toISOString();

    const result = await docClient.send(new UpdateCommand({
      TableName: TABLE,
      Key: { id: item.id, createdAt: item.createdAt },
      UpdateExpression: 'SET #status = :status, updatedAt = :now, resolvedAt = :now, resolvedBy = :resolvedBy, resolutionNotes = :notes',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: {
        ':status': 'RESOLVED',
        ':now': now,
        ':resolvedBy': { id: user.id, name: user.name, email: user.email },
        ':notes': body.resolutionNotes.trim(),
      },
      ReturnValues: 'ALL_NEW',
    }));

    // Notify subscribers that the incident is resolved
    await snsClient.send(new PublishCommand({
      TopicArn: SNS_TOPIC_ARN,
      Subject: `[SafeAlert] RESOLVED: ${item.title}`,
      Message: JSON.stringify({
        incidentId: id,
        title: item.title,
        severity: item.severity,
        resolvedBy: user.name,
        resolutionNotes: body.resolutionNotes,
        resolvedAt: now,
      }, null, 2),
    }));

    return ok({ incident: result.Attributes });
  } catch (err) {
    return serverError(err);
  }
};
