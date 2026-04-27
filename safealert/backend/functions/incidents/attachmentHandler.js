'use strict';

/**
 * SafeAlert – Attachments Lambda
 * Generates S3 pre-signed PUT URLs for incident file uploads.
 * Also appends the file reference to the DynamoDB incident record.
 */

const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, UpdateCommand } = require('@aws-sdk/lib-dynamodb');
const { v4: uuidv4 } = require('uuid');

const s3 = new S3Client({});
const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const BUCKET = process.env.S3_BUCKET;
const TABLE  = process.env.INCIDENTS_TABLE;
const EXPIRY = 300; // 5 minutes

function response(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
    body: JSON.stringify(body),
  };
}

exports.handler = async (event) => {
  try {
    const { id: incidentId } = event.pathParameters || {};
    const { fileName, fileType } = JSON.parse(event.body || '{}');

    if (!incidentId || !fileName || !fileType) {
      return response(400, { message: 'incidentId, fileName and fileType are required' });
    }

    const fileKey = `incidents/${incidentId}/${uuidv4()}-${fileName}`;

    // Generate pre-signed upload URL (valid 5 min)
    const command = new PutObjectCommand({
      Bucket: BUCKET,
      Key: fileKey,
      ContentType: fileType,
    });
    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: EXPIRY });

    // Record attachment metadata in DynamoDB
    await dynamo.send(
      new UpdateCommand({
        TableName: TABLE,
        Key: { id: incidentId },
        UpdateExpression:
          'SET attachments = list_append(if_not_exists(attachments, :empty), :att)',
        ExpressionAttributeValues: {
          ':att': [{ fileKey, fileName, fileType, uploadedAt: new Date().toISOString() }],
          ':empty': [],
        },
      })
    );

    return response(200, { uploadUrl, fileKey });
  } catch (err) {
    console.error('Attachment error:', err);
    return response(500, { message: err.message });
  }
};
