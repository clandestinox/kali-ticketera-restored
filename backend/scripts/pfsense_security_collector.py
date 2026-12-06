#!/usr/bin/env python3
import json
import os
import signal
import sys
import time
from datetime import datetime, timezone, timedelta

import psycopg2
import psycopg2.extras
import requests


DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://unifix_user:unifix_password@db:5432/unifix_db")
FEED_URL = os.getenv("PFSENSE_TOP5_FEED_URL", "http://172.40.10.14:8090/pfsense/top5-feed")
POLL_SECONDS = int(os.getenv("PFSENSE_TOP5_POLL_SECONDS", "5"))
RETENTION_HOURS = int(os.getenv("PFSENSE_TOP5_RETENTION_HOURS", "48"))

DDL = """
CREATE TABLE IF NOT EXISTS pfsense_security_samples (
    id BIGSERIAL PRIMARY KEY,
    collected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    snapshot_key TEXT NOT NULL,
    scope TEXT NOT NULL,
    top_rank INTEGER NOT NULL,
    firewall TEXT NOT NULL,
    firewall_ip TEXT NOT NULL,
    protocol TEXT,
    direction TEXT,
    src TEXT,
    dest TEXT,
    state TEXT,
    age TEXT,
    exp TEXT,
    pkts TEXT,
    pkts_value BIGINT,
    bytes TEXT,
    bytes_value BIGINT,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_pfsense_security_samples_collected_at
    ON pfsense_security_samples (collected_at DESC);
CREATE INDEX IF NOT EXISTS idx_pfsense_security_samples_snapshot
    ON pfsense_security_samples (snapshot_key, scope, top_rank);
CREATE INDEX IF NOT EXISTS idx_pfsense_security_samples_scope_time
    ON pfsense_security_samples (scope, collected_at DESC);
"""

_STOP = False


def handle_signal(signum, frame):
    global _STOP
    _STOP = True


def log(message):
    print(f"[pfsense-security-collector] {message}", flush=True)


def connect_db():
    return psycopg2.connect(DATABASE_URL)


def ensure_schema(conn):
    with conn.cursor() as cur:
        for statement in [s.strip() for s in DDL.strip().split(";") if s.strip()]:
            cur.execute(statement)
    conn.commit()


def fetch_feed():
    response = requests.get(FEED_URL, params={"top_n": 5}, timeout=60)
    response.raise_for_status()
    payload = response.json()
    return payload.get("data", payload)


def flatten_rows(payload):
    generated_at = payload.get("generated_at") or datetime.now(timezone.utc).isoformat()
    collected_at = datetime.now(timezone.utc)
    rows = []

    global_rows = payload.get("top5") or payload.get("grafana_table") or []
    for idx, row in enumerate(global_rows, start=1):
        rows.append(
            {
                "collected_at": collected_at,
                "snapshot_key": generated_at,
                "scope": "global",
                "top_rank": idx,
                "firewall": row.get("firewall") or "unknown",
                "firewall_ip": row.get("firewall_ip") or "",
                "protocol": row.get("protocol"),
                "direction": row.get("direction"),
                "src": row.get("src"),
                "dest": row.get("dest"),
                "state": row.get("state"),
                "age": row.get("age"),
                "exp": row.get("exp"),
                "pkts": row.get("pkts"),
                "pkts_value": row.get("pkts_value"),
                "bytes": row.get("bytes"),
                "bytes_value": row.get("bytes_value"),
                "payload": row,
            }
        )

    for firewall_entry in payload.get("per_firewall") or []:
        firewall_name = firewall_entry.get("firewall") or firewall_entry.get("host") or "unknown"
        firewall_ip = firewall_entry.get("host") or firewall_entry.get("firewall_ip") or ""
        for idx, row in enumerate(firewall_entry.get("rows") or [], start=1):
            rows.append(
                {
                    "collected_at": collected_at,
                    "snapshot_key": generated_at,
                    "scope": "firewall",
                    "top_rank": idx,
                    "firewall": firewall_name,
                    "firewall_ip": firewall_ip,
                    "protocol": row.get("protocol"),
                    "direction": row.get("direction"),
                    "src": row.get("src"),
                    "dest": row.get("dest"),
                    "state": row.get("state"),
                    "age": row.get("age"),
                    "exp": row.get("exp"),
                    "pkts": row.get("pkts"),
                    "pkts_value": row.get("pkts_value"),
                    "bytes": row.get("bytes"),
                    "bytes_value": row.get("bytes_value"),
                    "payload": row,
                }
            )

    return generated_at, rows


def insert_rows(conn, rows):
    if not rows:
        return
    cutoff = datetime.now(timezone.utc) - timedelta(hours=RETENTION_HOURS)
    with conn.cursor() as cur:
        psycopg2.extras.execute_values(
            cur,
            """
            INSERT INTO pfsense_security_samples (
                collected_at, snapshot_key, scope, top_rank, firewall, firewall_ip,
                protocol, direction, src, dest, state, age, exp, pkts, pkts_value,
                bytes, bytes_value, payload
            ) VALUES %s
            """,
            [
                (
                    row["collected_at"],
                    row["snapshot_key"],
                    row["scope"],
                    row["top_rank"],
                    row["firewall"],
                    row["firewall_ip"],
                    row["protocol"],
                    row["direction"],
                    row["src"],
                    row["dest"],
                    row["state"],
                    row["age"],
                    row["exp"],
                    row["pkts"],
                    row["pkts_value"],
                    row["bytes"],
                    row["bytes_value"],
                    psycopg2.extras.Json(row["payload"]),
                )
                for row in rows
            ],
        )
        cur.execute("DELETE FROM pfsense_security_samples WHERE collected_at < %s", (cutoff,))
    conn.commit()


def run_once(conn):
    payload = fetch_feed()
    snapshot_key, rows = flatten_rows(payload)
    insert_rows(conn, rows)
    global_count = sum(1 for row in rows if row["scope"] == "global")
    firewall_count = sum(1 for row in rows if row["scope"] == "firewall")
    log(f"stored snapshot {snapshot_key} | global={global_count} firewall_rows={firewall_count}")


def main():
    signal.signal(signal.SIGTERM, handle_signal)
    signal.signal(signal.SIGINT, handle_signal)

    while not _STOP:
        try:
            conn = connect_db()
            conn.autocommit = False
            ensure_schema(conn)
            run_once(conn)
            conn.close()
        except Exception as exc:
            log(f"error: {exc}")
        for _ in range(POLL_SECONDS * 10):
            if _STOP:
                break
            time.sleep(0.1)


if __name__ == "__main__":
    main()
