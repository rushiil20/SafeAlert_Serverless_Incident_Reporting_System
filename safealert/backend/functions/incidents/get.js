'use strict';

const { QueryCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, ok, notFound, serverError } = require('/opt/nodejs/index');

const TABLE = process.env.INCIDENTS_TABLE;

/**
 * GET /incidents/{id}
 */
exports.handler = async (event) => {
  try {
    const { id } = event.pathParameters;

    const result = await docClient.send(new QueryCommand({
      TableName: TABLE,
      KeyConditionExpression: 'id = :id',
      ExpressionAttributeValues: { ':id': id },
      Limit: 1,
    }));

    if (!result.Items || result.Items.length === 0) {
      return notFound('Incident');
    }

    return ok({ incident: result.Items[0] });
  } catch (err) {
    return serverError(err);
  }
};
