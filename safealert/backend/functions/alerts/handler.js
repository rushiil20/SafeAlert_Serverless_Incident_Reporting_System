'use strict';

/**
 * SafeAlert – Alerts Lambda
 * Triggered by DynamoDB Streams when a new incident is written.
 * Publishes to SNS for email/SMS notification.
 */

const { SNSClient, PublishCommand } = require('@aws-sdk/client-sns');

const sns = new SNSClient({});
const TOPIC_ARN = process.env.SNS_TOPIC_ARN;

const SEVERITY_LABELS = {
  critical: '🔴 CRITICAL',
  warning:  '🟡 WARNING',
  low:      '🟢 LOW',
};

function buildMessage(incident) {
  const label = SEVERITY_LABELS[incident.severity] || incident.severity.toUpperCase();
  return {
    subject: `[SafeAlert] ${label} – ${incident.title}`,
    body: [
      `SafeAlert Incident Notification`,
      `================================`,
      ``,
      `Severity : ${label}`,
      `Status   : ${incident.status}`,
      `Title    : ${incident.title}`,
      `Location : ${incident.location || 'Not specified'}`,
      `Category : ${(incident.category || '').replace(/_/g, ' ')}`,
      `Injuries : ${incident.injuriesReported ? 'YES – Medical response may be required' : 'None reported'}`,
      `Reported : ${incident.createdAt}`,
      `Reporter : ${incident.reportedBy || 'Unknown'}`,
      ``,
      `Description:`,
      incident.description || '(No description provided)',
      ``,
      `Immediate action taken:`,
      incident.immediateActionTaken || '(None recorded)',
      ``,
      `--`,
      `SafeAlert Industrial Incident Reporting System`,
      `Log in to your dashboard to manage this incident.`,
    ].join('\n'),
  };
}

exports.handler = async (event) => {
  const promises = [];

  for (const record of event.Records) {
    // Only act on INSERT events (new incidents)
    if (record.eventName !== 'INSERT') continue;

    const newImage = record.dynamodb?.NewImage;
    if (!newImage) continue;

    // Unmarshal DynamoDB record
    const incident = Object.fromEntries(
      Object.entries(newImage).map(([k, v]) => [k, v.S || v.N || v.BOOL || v.L || v.M])
    );

    // Only alert for critical and warning severities
    if (!['critical', 'warning'].includes(incident.severity)) continue;

    const { subject, body } = buildMessage(incident);

    promises.push(
      sns.send(
        new PublishCommand({
          TopicArn: TOPIC_ARN,
          Subject: subject,
          Message: body,
          MessageAttributes: {
            severity:   { DataType: 'String', StringValue: incident.severity },
            incidentId: { DataType: 'String', StringValue: incident.id },
          },
        })
      )
    );
  }

  const results = await Promise.allSettled(promises);
  const failures = results.filter((r) => r.status === 'rejected');

  if (failures.length) {
    console.error('Some SNS publishes failed:', failures.map((f) => f.reason));
  }

  console.log(`Processed ${event.Records.length} records, sent ${promises.length} alerts`);
  return { processed: event.Records.length, alerted: promises.length };
};
