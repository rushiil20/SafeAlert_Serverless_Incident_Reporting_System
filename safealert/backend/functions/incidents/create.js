'use strict';

const { PutCommand } = require('@aws-sdk/lib-dynamodb');
const { PublishCommand } = require('@aws-sdk/client-sns');
const { v4: uuidv4 } = require('uuid');
const {
  docClient, snsClient,
  created, badRequest, serverError,
  validateIncident, extractUser,
} = require('/opt/nodejs/index');

const TABLE = process.env.INCIDENTS_TABLE;
const SNS_TOPIC_ARN = process.env.SNS_TOPIC_ARN;

/**
 * POST /incidents
 * Body: { title, description, severity, type, location, reporterContact?, attachmentKeys? }
 */
exports.handler = async (event) => {
  try {
    const body = JSON.parse(event.body || '{}');
    const user = extractUser(event);

    // Validate input
    const errors = validateIncident(body);
    if (errors.length > 0) {
      return badRequest(`Validation failed: ${errors.join('; ')}`);
    }

    const now = new Date().toISOString();
    const incident = {
      id: uuidv4(),
      createdAt: now,
      updatedAt: now,
      title: body.title.trim(),
      description: body.description.trim(),
      severity: body.severity.toUpperCase(),
      type: body.type.toUpperCase(),
      location: body.location.trim(),
      status: 'OPEN',
      reportedBy: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      reporterContact: body.reporterContact || null,
      attachmentKeys: body.attachmentKeys || [],
      injuriesReported: body.injuriesReported || false,
      affectedPersonnel: body.affectedPersonnel || 0,
      immediateActions: body.immediateActions || '',
      tags: body.tags || [],
      comments: [],
    };

    // Persist to DynamoDB
    await docClient.send(new PutCommand({
      TableName: TABLE,
      Item: incident,
      ConditionExpression: 'attribute_not_exists(id)', // prevent accidental overwrite
    }));

    // Send SNS alert for HIGH/CRITICAL incidents
    if (['HIGH', 'CRITICAL'].includes(incident.severity)) {
      await snsClient.send(new PublishCommand({
        TopicArn: SNS_TOPIC_ARN,
        Subject: `[SafeAlert] ${incident.severity} Incident: ${incident.title}`,
        Message: JSON.stringify({
          incidentId: incident.id,
          title: incident.title,
          severity: incident.severity,
          type: incident.type,
          location: incident.location,
          reportedBy: incident.reportedBy.name,
          timestamp: incident.createdAt,
          message: `A ${incident.severity} severity incident has been reported at ${incident.location}.\n\n${incident.description}`,
        }, null, 2),
        MessageAttributes: {
          severity: {
            DataType: 'String',
            StringValue: incident.severity,
          },
          incidentType: {
            DataType: 'String',
            StringValue: incident.type,
          },
        },
      }));
    }

    return created({ incident });
  } catch (err) {
    if (err.name === 'ConditionalCheckFailedException') {
      return badRequest('Duplicate incident ID, please retry');
    }
    return serverError(err);
  }
};
