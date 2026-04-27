'use strict';

const { ScanCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, ok, serverError } = require('/opt/nodejs/index');

const TABLE = process.env.INCIDENTS_TABLE;

/**
 * GET /incidents/stats
 * Returns aggregated counts for the dashboard.
 */
exports.handler = async (event) => {
  try {
    // Full scan to aggregate — acceptable at moderate scale; use DynamoDB streams + counters for high volume
    const result = await docClient.send(new ScanCommand({ TableName: TABLE }));
    const incidents = result.Items || [];

    const now = Date.now();
    const last24h = new Date(now - 24 * 60 * 60 * 1000).toISOString();
    const last7d = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();
    const last30d = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString();

    const byStatus = { OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0 };
    const bySeverity = { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
    const byType = {};

    let recent24h = 0, recent7d = 0, recent30d = 0;

    for (const inc of incidents) {
      byStatus[inc.status] = (byStatus[inc.status] || 0) + 1;
      bySeverity[inc.severity] = (bySeverity[inc.severity] || 0) + 1;
      byType[inc.type] = (byType[inc.type] || 0) + 1;

      if (inc.createdAt >= last24h) recent24h++;
      if (inc.createdAt >= last7d) recent7d++;
      if (inc.createdAt >= last30d) recent30d++;
    }

    // Daily trend — last 14 days
    const dailyTrend = [];
    for (let i = 13; i >= 0; i--) {
      const date = new Date(now - i * 24 * 60 * 60 * 1000);
      const dateStr = date.toISOString().split('T')[0];
      const count = incidents.filter(inc => inc.createdAt.startsWith(dateStr)).length;
      dailyTrend.push({ date: dateStr, count });
    }

    return ok({
      total: incidents.length,
      byStatus,
      bySeverity,
      byType,
      trends: { last24h: recent24h, last7d: recent7d, last30d: recent30d },
      dailyTrend,
      avgResolutionHours: computeAvgResolution(incidents),
    });
  } catch (err) {
    return serverError(err);
  }
};

function computeAvgResolution(incidents) {
  const resolved = incidents.filter(i => i.status === 'RESOLVED' && i.resolvedAt);
  if (!resolved.length) return null;
  const totalMs = resolved.reduce((sum, i) => {
    return sum + (new Date(i.resolvedAt) - new Date(i.createdAt));
  }, 0);
  return Math.round((totalMs / resolved.length) / (1000 * 60 * 60) * 10) / 10; // hours, 1 decimal
}
