'use strict';

const { PutObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { v4: uuidv4 } = require('uuid');
const { s3Client, ok, badRequest, serverError, extractUser } = require('/opt/nodejs/index');

const BUCKET = process.env.ATTACHMENTS_BUCKET;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf', 'video/mp4'];
const MAX_SIZE = 50 * 1024 * 1024; // 50 MB

/**
 * POST /upload-url
 * Body: { fileName, contentType, incidentId? }
 * Returns a pre-signed S3 PUT URL valid for 5 minutes.
 */
exports.handler = async (event) => {
  try {
    const body = JSON.parse(event.body || '{}');
    const user = extractUser(event);

    if (!body.fileName) return badRequest('fileName is required');
    if (!body.contentType) return badRequest('contentType is required');
    if (!ALLOWED_TYPES.includes(body.contentType)) {
      return badRequest(`contentType must be one of: ${ALLOWED_TYPES.join(', ')}`);
    }

    const ext = body.fileName.split('.').pop();
    const key = `incidents/${body.incidentId || 'draft'}/${uuidv4()}.${ext}`;

    const command = new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      ContentType: body.contentType,
      Metadata: {
        uploadedBy: user.id,
        originalName: body.fileName,
      },
    });

    const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 }); // 5 min

    return ok({
      uploadUrl,
      key,
      expiresIn: 300,
      publicUrl: `https://${BUCKET}.s3.amazonaws.com/${key}`,
    });
  } catch (err) {
    return serverError(err);
  }
};
