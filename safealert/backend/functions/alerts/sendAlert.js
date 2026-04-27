'use strict';

const { PublishCommand } = require('@aws-sdk/client-sns');
const { snsClient } = require('/opt/nodejs/index');

const SNS_TOPIC_ARN = process.env.SNS_TOPIC_ARN;

/**
 * Triggered by DynamoDB Streams on INSERT events.
 * Sends SNS notification for HIGH/CRITICAL incidents.
 */
exports.handler = async (event) => {
  const results = [];

  for (const record of event.Records) {
    if (record.eventName !== 'INSERT') continue;

    const newImage = record.dynamodb?.NewImage;
    if (!newImage) continue;

    // Unmarshal DynamoDB record
    const incident = {
      id: newImage.id?.S,
      title: newImage.title?.S,
      severity: newImage.severity?.S,
      type: newImage.type?.S,
      location: newImage.location?.S,
      description: newImage.description?.S,
      createdAt: newImage.createdAt?.S,
      reportedBy: JSON.parse(newImage.reportedBy?.S || '{}'),
    };

    // Only alert on HIGH or CRITICAL
    if (!['HIGH', 'CRITICAL'].includes(incident.severity)) continue;

    try {
      const alertMessage = formatAlertMessage(incident);

      await snsClient.send(new PublishCommand({
        TopicArn: SNS_TOPIC_ARN,
        Subject: `🚨 [SafeAlert] ${incident.severity} Incident Reported`,
        Message: alertMessage,
        MessageStructure: 'string',
        MessageAttributes: {
          severity: { DataType: 'String', StringValue: incident.severity },
          type: { DataType: 'String', StringValue: incident.type },
        },
      }));

      console.log(`Alert sent for incident ${incident.id} (${incident.severity})`);
      results.push({ incidentId: incident.id, status: 'SENT' });
    } catch (err) {
      console.error(`Failed to send alert for incident ${incident.id}:`, err);
      results.push({ incidentId: incident.id, status: 'FAILED', error: err.message });
    }
  }

  return { processed: results.length, results };
};

function formatAlertMessage(incident) {
  return `
SAFEALERT — INCIDENT NOTIFICATION
====================================
Severity : ${incident.severity}
Type     : ${incident.type}
Location : ${incident.location}
Time     : ${incident.createdAt}
Reporter : ${incident.reportedBy?.name || 'Unknown'} (${incident.reportedBy?.email || ''})

DESCRIPTION:
${incident.description}

View full details in the SafeAlert dashboard.
Incident ID: ${incident.id}
  `.trim();
}
