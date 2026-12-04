import { sql } from "@/lib/db";

const FAILS_TO_OPEN = 3;

export async function processIncidents(monitorIds: string[]) {
    if (monitorIds.length === 0) return { opened: 0, resolved: 0 };

    return sql.begin(async (tx) => {
        // open: last 3 checks all failed and no incident is open yet
        const opened = await tx`
      WITH ranked AS (
        SELECT monitor_id, is_up,
               row_number() OVER (PARTITION BY monitor_id ORDER BY checked_at DESC) AS rn
        FROM checks
        WHERE monitor_id IN ${tx(monitorIds)}
          AND checked_at > now() - interval '1 hour'
      ),
      to_open AS (
        SELECT monitor_id
        FROM ranked
        WHERE rn <= ${FAILS_TO_OPEN}
        GROUP BY monitor_id
        HAVING count(*) = ${FAILS_TO_OPEN} AND bool_and(NOT is_up)
      ),
      new_incidents AS (
        INSERT INTO incidents (monitor_id)
        SELECT monitor_id FROM to_open
        ON CONFLICT DO NOTHING
        RETURNING id, monitor_id
      )
      INSERT INTO alerts (incident_id, monitor_id, kind)
      SELECT id, monitor_id, 'down' FROM new_incidents
    `;

        // resolve: open incident and the latest check is up
        const resolved = await tx`
      WITH latest AS (
        SELECT DISTINCT ON (monitor_id) monitor_id, is_up
        FROM checks
        WHERE monitor_id IN ${tx(monitorIds)}
          AND checked_at > now() - interval '1 hour'
        ORDER BY monitor_id, checked_at DESC
      ),
      closed AS (
        UPDATE incidents i
        SET resolved_at = now()
        FROM latest l
        WHERE i.monitor_id = l.monitor_id
          AND i.resolved_at IS NULL
          AND l.is_up
        RETURNING i.id, i.monitor_id
      )
      INSERT INTO alerts (incident_id, monitor_id, kind)
      SELECT id, monitor_id, 'up' FROM closed
    `;

        return { opened: opened.count, resolved: resolved.count };
    });
}