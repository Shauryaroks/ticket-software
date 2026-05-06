import logging
import mysql.connector
from mysql.connector import pooling
from contextlib import contextmanager
from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type, before_sleep_log
from .config import DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME

logger = logging.getLogger(__name__)


@retry(
    wait=wait_exponential(multiplier=1, min=2, max=30),
    stop=stop_after_attempt(15),
    retry=retry_if_exception_type(mysql.connector.Error),
    before_sleep=before_sleep_log(logger, logging.WARNING),
    reraise=True,
)
def init_db():
    temp_pool = pooling.MySQLConnectionPool(
        pool_name="init_pool",
        pool_size=1,
        pool_reset_session=True,
        host=DB_HOST,
        port=DB_PORT,
        user=DB_USER,
        password=DB_PASSWORD,
    )
    conn = temp_pool.get_connection()
    cursor = conn.cursor()
    cursor.execute(f"CREATE DATABASE IF NOT EXISTS {DB_NAME}")
    cursor.execute(f"USE {DB_NAME}")

    # Users table (employees who report tickets)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(100) UNIQUE NOT NULL,
            email VARCHAR(255) UNIQUE NOT NULL,
            password_hash VARCHAR(255) NOT NULL,
            full_name VARCHAR(200),
            role ENUM('employee', 'developer', 'admin') DEFAULT 'employee',
            department VARCHAR(100),
            phone VARCHAR(20),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Software table (the software/products being tracked)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS software (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(200) NOT NULL,
            version VARCHAR(50),
            description TEXT,
            platform VARCHAR(100),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    # Developers table (extends users with developer-specific fields)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS developers (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT UNIQUE NOT NULL,
            skill_set TEXT,
            experience_years INT DEFAULT 0,
            status ENUM('available', 'busy', 'on_leave') DEFAULT 'available',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    """)

    # Tickets table
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS tickets (
            id INT AUTO_INCREMENT PRIMARY KEY,
            title VARCHAR(200) NOT NULL,
            description TEXT,
            status ENUM('open', 'in_progress', 'resolved', 'closed', 'rejected') DEFAULT 'open',
            priority ENUM('low', 'medium', 'high', 'critical') DEFAULT 'medium',
            software_id INT NOT NULL,
            reported_by INT NOT NULL,
            assigned_to INT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            resolved_at TIMESTAMP NULL,
            FOREIGN KEY (software_id) REFERENCES software(id) ON DELETE CASCADE,
            FOREIGN KEY (reported_by) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (assigned_to) REFERENCES developers(id) ON DELETE SET NULL
        )
    """)

    # Ticket History table (for tracking changes)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS ticket_history (
            id INT AUTO_INCREMENT PRIMARY KEY,
            ticket_id INT NOT NULL,
            changed_by INT NOT NULL,
            change_type VARCHAR(50) NOT NULL,
            old_value TEXT,
            new_value TEXT,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE,
            FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE CASCADE
        )
    """)

    # Views for reporting
    cursor.execute("""
        CREATE OR REPLACE VIEW ticket_summary AS
        SELECT 
            t.id,
            t.title,
            t.status,
            t.priority,
            t.created_at,
            t.updated_at,
            s.name AS software_name,
            u.full_name AS reported_by_name,
            d.user_id AS developer_id,
            CASE 
                WHEN t.status = 'closed' THEN TIMESTAMPDIFF(HOUR, t.created_at, t.resolved_at)
                ELSE TIMESTAMPDIFF(HOUR, t.created_at, NOW())
            END AS resolution_time_hours
        FROM tickets t
        JOIN software s ON t.software_id = s.id
        JOIN users u ON t.reported_by = u.id
        LEFT JOIN developers d ON t.assigned_to = d.id
    """)

    cursor.execute("""
        CREATE OR REPLACE VIEW developer_workload AS
        SELECT 
            d.id,
            u.full_name,
            u.email,
            d.status,
            COUNT(t.id) AS assigned_tickets,
            SUM(CASE WHEN t.status = 'in_progress' THEN 1 ELSE 0 END) AS in_progress_tickets,
            SUM(CASE WHEN t.status = 'resolved' THEN 1 ELSE 0 END) AS resolved_tickets
        FROM developers d
        JOIN users u ON d.user_id = u.id
        LEFT JOIN tickets t ON d.id = t.assigned_to
        GROUP BY d.id, u.full_name, u.email, d.status
    """)

    cursor.execute("""
        CREATE OR REPLACE VIEW software_ticket_stats AS
        SELECT 
            s.id,
            s.name,
            s.version,
            COUNT(t.id) AS total_tickets,
            SUM(CASE WHEN t.status = 'open' THEN 1 ELSE 0 END) AS open_tickets,
            SUM(CASE WHEN t.status = 'in_progress' THEN 1 ELSE 0 END) AS in_progress_tickets,
            SUM(CASE WHEN t.status = 'resolved' THEN 1 ELSE 0 END) AS resolved_tickets,
            SUM(CASE WHEN t.status = 'closed' THEN 1 ELSE 0 END) AS closed_tickets
        FROM software s
        LEFT JOIN tickets t ON s.id = t.software_id
        GROUP BY s.id, s.name, s.version
    """)

    # Stored Procedure: Create new ticket
    cursor.execute("""
        CREATE PROCEDURE IF NOT EXISTS create_ticket(
            IN p_title VARCHAR(200),
            IN p_description TEXT,
            IN p_priority VARCHAR(20),
            IN p_software_id INT,
            IN p_reported_by INT,
            IN p_assigned_to INT
        )
        BEGIN
            INSERT INTO tickets (title, description, priority, software_id, reported_by, assigned_to, status)
            VALUES (p_title, p_description, p_priority, p_software_id, p_reported_by, p_assigned_to, 'open');
            
            INSERT INTO ticket_history (ticket_id, changed_by, change_type, new_value)
            VALUES (LAST_INSERT_ID(), p_reported_by, 'created', 'open');
        END
    """)

    # Stored Procedure: Assign ticket to developer
    cursor.execute("""
        CREATE PROCEDURE IF NOT EXISTS assign_ticket(
            IN p_ticket_id INT,
            IN p_developer_id INT,
            IN p_changed_by INT
        )
        BEGIN
            DECLARE old_dev INT;
            SELECT assigned_to INTO old_dev FROM tickets WHERE id = p_ticket_id;
            
            UPDATE tickets SET assigned_to = p_developer_id, status = 'in_progress' WHERE id = p_ticket_id;
            
            INSERT INTO ticket_history (ticket_id, changed_by, change_type, old_value, new_value)
            VALUES (p_ticket_id, p_changed_by, 'assigned', 
                    IFNULL(CONCAT('developer:', old_dev), 'unassigned'), 
                    CONCAT('developer:', p_developer_id));
        END
    """)

    # Stored Procedure: Update ticket status
    cursor.execute("""
        CREATE PROCEDURE IF NOT EXISTS update_ticket_status(
            IN p_ticket_id INT,
            IN p_new_status VARCHAR(20),
            IN p_changed_by INT
        )
        BEGIN
            DECLARE old_status VARCHAR(20);
            SELECT status INTO old_status FROM tickets WHERE id = p_ticket_id;
            
            IF p_new_status = 'resolved' THEN
                UPDATE tickets SET status = p_new_status, resolved_at = NOW() WHERE id = p_ticket_id;
            ELSE
                UPDATE tickets SET status = p_new_status WHERE id = p_ticket_id;
            END IF;
            
            INSERT INTO ticket_history (ticket_id, changed_by, change_type, old_value, new_value)
            VALUES (p_ticket_id, p_changed_by, 'status_changed', old_status, p_new_status);
        END
    """)

    # Stored Procedure: Get ticket with history
    cursor.execute("""
        CREATE PROCEDURE IF NOT EXISTS get_ticket_details(IN p_ticket_id INT)
        BEGIN
            SELECT 
                t.*,
                s.name AS software_name,
                u1.full_name AS reported_by_name,
                u2.full_name AS assigned_to_name,
                d.skill_set
            FROM tickets t
            JOIN software s ON t.software_id = s.id
            JOIN users u1 ON t.reported_by = u1.id
            LEFT JOIN developers d ON t.assigned_to = d.id
            LEFT JOIN users u2 ON d.user_id = u2.id
            WHERE t.id = p_ticket_id;
            
            SELECT * FROM ticket_history WHERE ticket_id = p_ticket_id ORDER BY timestamp DESC;
        END
    """)

    # Stored Procedure: Calculate SLA compliance
    cursor.execute("""
        CREATE FUNCTION IF NOT EXISTS get_sla_compliance(p_ticket_id INT)
        RETURNS VARCHAR(20)
        DETERMINISTIC
        BEGIN
            DECLARE created_ts TIMESTAMP;
            DECLARE resolved_ts TIMESTAMP;
            DECLARE hours_diff INT;
            DECLARE priority_val VARCHAR(20);
            DECLARE sla_hours INT;
            
            SELECT created_at, resolved_at, priority INTO created_ts, resolved_ts, priority_val 
            FROM tickets WHERE id = p_ticket_id;
            
            SET sla_hours = CASE priority_val
                WHEN 'critical' THEN 4
                WHEN 'high' THEN 24
                WHEN 'medium' THEN 72
                ELSE 168
            END;
            
            IF resolved_ts IS NULL THEN
                SET hours_diff = TIMESTAMPDIFF(HOUR, created_ts, NOW());
            ELSE
                SET hours_diff = TIMESTAMPDIFF(HOUR, created_ts, resolved_ts);
            END IF;
            
            IF hours_diff <= sla_hours THEN
                RETURN 'compliant';
            ELSE
                RETURN 'breached';
            END IF;
        END
    """)

    # Trigger: Log ticket updates
    cursor.execute("""
        CREATE TRIGGER IF NOT EXISTS after_ticket_update
        AFTER UPDATE ON tickets
        FOR EACH ROW
        BEGIN
            IF OLD.status != NEW.status THEN
                INSERT INTO ticket_history (ticket_id, changed_by, change_type, old_value, new_value)
                VALUES (NEW.id, NEW.reported_by, 'status_auto', OLD.status, NEW.status);
            END IF;
        END
    """)

    # Trigger: Log ticket deletion
    cursor.execute("""
        CREATE TRIGGER IF NOT EXISTS before_ticket_delete
        BEFORE DELETE ON tickets
        FOR EACH ROW
        BEGIN
            INSERT INTO ticket_history (ticket_id, changed_by, change_type, old_value, new_value)
            VALUES (OLD.id, OLD.reported_by, 'deleted', OLD.status, 'deleted');
        END
    """)

    conn.commit()
    cursor.close()
    conn.close()


_connection_pool = None


def _get_pool():
    """Lazy pool initialization. The pool isn't constructed until first use,
    so module-import (e.g., during pytest collection) doesn't open a DB connection.
    Pool config is captured here once.

    Rationale: mysql-connector-python==9.1.0's MySQLConnectionPool constructor
    is EAGER — it calls add_connection() → connect() at __init__ time. Plan
    11-01's deviation discovered this; Plan 11-02 lazifies the pool so the
    D-26 phase exit gate (`pytest --collect-only` works without a live DB)
    is achievable.

    autocommit=True (FIX-08 / D-29 / PITFALLS D3) prevents transaction state
    leak across requests via the pool. The existing conn.commit() calls in
    execute_insert / execute_update become no-ops but stay (defensive).
    """
    global _connection_pool
    if _connection_pool is None:
        _connection_pool = pooling.MySQLConnectionPool(
            pool_name="app_pool",
            pool_size=10,
            pool_reset_session=True,
            autocommit=True,
            host=DB_HOST,
            port=DB_PORT,
            user=DB_USER,
            password=DB_PASSWORD,
            database=DB_NAME,
        )
    return _connection_pool


@contextmanager
def get_connection():
    conn = _get_pool().get_connection()
    try:
        yield conn
    finally:
        conn.close()


def execute_query_one(query, params=None):
    """SELECT helper: returns the first row as a dict, or None if no rows."""
    with get_connection() as conn:
        cursor = conn.cursor(dictionary=True)
        cursor.execute(query, params or ())
        return cursor.fetchone()


def execute_query_all(query, params=None):
    """SELECT helper: returns all rows as a list of dicts (empty list if no rows)."""
    with get_connection() as conn:
        cursor = conn.cursor(dictionary=True)
        cursor.execute(query, params or ())
        return cursor.fetchall() or []


def execute_insert(query, params=None):
    """INSERT helper: commits and returns cursor.lastrowid (the new row's id)."""
    with get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(query, params or ())
        conn.commit()
        return cursor.lastrowid


def execute_update(query, params=None):
    """UPDATE/DELETE helper: commits and returns cursor.rowcount."""
    with get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute(query, params or ())
        conn.commit()
        return cursor.rowcount


def execute_many(query, params_list, commit=False):
    with get_connection() as conn:
        cursor = conn.cursor()
        cursor.executemany(query, params_list)
        if commit:
            conn.commit()
        return cursor.rowcount


def call_procedure(procedure_name, params=None):
    """Call a stored procedure and return the first result set as a list of dicts.

    All result sets are drained from the cursor via cursor.stored_results()
    before close — required by mysql-connector-python so multi-result-set SPs
    (e.g. get_ticket_details emits ticket-row + history-list) don't leave
    unread results that leak across requests through the pool. See PITFALLS
    Class D / D3, CONTEXT D-30. Caller audit: zero external callers as of
    Phase 11; the single-set return preserves the documented contract for
    any future caller.
    """
    with get_connection() as conn:
        cursor = conn.cursor(dictionary=True)
        if params:
            placeholders = ",".join(["%s"] * len(params))
            cursor.execute(f"CALL {procedure_name}({placeholders})", params)
        else:
            cursor.execute(f"CALL {procedure_name}()")

        # Drain ALL result sets (mysql-connector-python iterator pattern, D-30)
        all_results = []
        for result in cursor.stored_results():
            all_results.append(result.fetchall())

        cursor.close()

        # Return the first result set (current single-set caller semantics).
        # Multi-set SPs are still drained above; future callers wanting other
        # sets can extend this API or read from a module-level last attr.
        return all_results[0] if all_results else []
