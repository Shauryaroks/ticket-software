#!/bin/bash
# Seed script for ticket-software database
# Creates users, developers, software, and sample tickets
# Run after `docker compose up -d` and wait for MySQL to be ready

set -e

DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-3306}"
DB_USER="${DB_USER:-root}"
DB_PASSWORD="${DB_PASSWORD:-rootpassword}"
DB_NAME="${DB_NAME:-ticket_db}"

echo "Waiting for MySQL to be ready..."
until mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" -p"$DB_PASSWORD" -e "SELECT 1" > /dev/null 2>&1; do
    sleep 1
done
echo "MySQL is ready!"

mysql -h "$DB_HOST" -P "$DB_PORT" -u "$DB_USER" -p"$DB_PASSWORD" "$DB_NAME" <<EOF
-- Create admin user
INSERT INTO users (username, email, password_hash, full_name, role, department, phone)
VALUES 
    ('admin', 'admin@ticketflow.com', '\$2b\$12\$LQv3c1yGrB0N3F7WbWg0ZOLq3cLQv3c1yGrB0N3F7WbWg0ZOL', 'System Administrator', 'admin', 'IT', '1234567890')
ON DUPLICATE KEY UPDATE username=username;

-- Create 5 employees
INSERT INTO users (username, email, password_hash, full_name, role, department, phone)
VALUES 
    ('employee1', 'employee1@ticketflow.com', '\$2b\$12\$LQv3c1yGrB0N3F7WbWg0ZOLq3cLQv3c1yGrB0N3F7WbWg0ZOL', 'Alice Employee', 'employee', 'IT', '1234567891'),
    ('employee2', 'employee2@ticketflow.com', '\$2b\$12\$LQv3c1yGrB0N3F7WbWg0ZOLq3cLQv3c1yGrB0N3F7WbWg0ZOL', 'Bob Employee', 'employee', 'HR', '1234567892'),
    ('employee3', 'employee3@ticketflow.com', '\$2b\$12\$LQv3c1yGrB0N3F7WbWg0ZOLq3cLQv3c1yGrB0N3F7WbWg0ZOL', 'Charlie Employee', 'employee', 'Finance', '1234567893'),
    ('employee4', 'employee4@ticketflow.com', '\$2b\$12\$LQv3c1yGrB0N3F7WbWg0ZOLq3cLQv3c1yGrB0N3F7WbWg0ZOL', 'Diana Employee', 'employee', 'Marketing', '1234567894'),
    ('employee5', 'employee5@ticketflow.com', '\$2b\$12\$LQv3c1yGrB0N3F7WbWg0ZOLq3cLQv3c1yGrB0N3F7WbWg0ZOL', 'Eve Employee', 'employee', 'Sales', '1234567895')
ON DUPLICATE KEY UPDATE username=username;

-- Get user IDs for developers
SET @dev1_user_id = (SELECT id FROM users WHERE username = 'dev1' LIMIT 1);
SET @dev2_user_id = (SELECT id FROM users WHERE username = 'dev2' LIMIT 1);

-- Create developer profiles (use IDs from above or insert if not exist)
INSERT INTO users (username, email, password_hash, full_name, role, department, phone)
SELECT 'dev1', 'dev1@ticketflow.com', '\$2b\$12\$LQv3c1yGrB0N3F7WbWg0ZOLq3cLQv3c1yGrB0N3F7WbWg0ZOL', 'Jane Developer', 'developer', 'IT', '1234567896'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'dev1');

INSERT INTO users (username, email, password_hash, full_name, role, department, phone)
SELECT 'dev2', 'dev2@ticketflow.com', '\$2b\$12\$LQv3c1yGrB0N3F7WbWg0ZOLq3cLQv3c1yGrB0N3F7WbWg0ZOL', 'John Developer', 'developer', 'IT', '1234567897'
WHERE NOT EXISTS (SELECT 1 FROM users WHERE username = 'dev2');

-- Create developer records (link to user_id)
INSERT INTO developers (user_id, skill_set, experience_years, status)
SELECT id, 'JavaScript, Python, React', 3, 'available'
FROM users WHERE username = 'dev1'
ON DUPLICATE KEY UPDATE skill_set=skill_set;

INSERT INTO developers (user_id, skill_set, experience_years, status)
SELECT id, 'TypeScript, Node.js, SQL', 5, 'available'
FROM users WHERE username = 'dev2'
ON DUPLICATE KEY UPDATE skill_set=skill_set;

-- Create software/products
INSERT INTO software (name, version, description, platform)
VALUES 
    ('TicketFlow Web', '1.0.0', 'Main web application', 'Web'),
    ('TicketFlow Mobile', '1.0.0', 'Mobile companion app', 'iOS'),
    ('API Service', '2.0.0', 'Backend API service', 'Backend'),
    ('Database Schema', '1.0.0', 'MySQL schema and procedures', 'Database')
ON DUPLICATE KEY UPDATE name=name;

-- Get user and software IDs for tickets
SET @emp1_id = (SELECT id FROM users WHERE username = 'employee1');
SET @emp2_id = (SELECT id FROM users WHERE username = 'employee2');
SET @admin_id = (SELECT id FROM users WHERE username = 'admin');
SET @dev1_id = (SELECT id FROM users WHERE username = 'dev1');
SET @dev2_id = (SELECT id FROM users WHERE username = 'dev2');
SET @sw1_id = (SELECT id FROM software WHERE name = 'TicketFlow Web');
SET @sw2_id = (SELECT id FROM software WHERE name = 'TicketFlow Mobile');
SET @sw3_id = (SELECT id FROM software WHERE name = 'API Service');

-- Get developer IDs (not user IDs)
SET @dev1_dev_id = (SELECT id FROM developers WHERE user_id = @dev1_id);
SET @dev2_dev_id = (SELECT id FROM developers WHERE user_id = @dev2_id);

-- Create sample tickets
INSERT INTO tickets (title, description, status, priority, software_id, reported_by, assigned_to)
VALUES 
    ('Login button not responsive on mobile', 'The login button does not respond to taps on mobile devices', 'open', 'high', @sw2_id, @emp1_id, NULL),
    ('API returns 500 on /stats endpoint', 'Getting internal server error when calling /api/stats', 'in_progress', 'critical', @sw3_id, @emp2_id, @dev1_dev_id),
    ('Add dark mode toggle', 'Users should be able to switch between light and dark themes', 'resolved', 'medium', @sw1_id, @emp1_id, @dev2_dev_id),
    ('Slow database queries', 'Dashboard takes 10+ seconds to load', 'open', 'high', @sw1_id, @emp2_id, NULL),
    ('API documentation missing', 'OpenAPI docs are outdated', 'closed', 'low', @sw3_id, @admin_id, @dev1_dev_id),
    ('Mobile app crashes on startup', 'App crashes immediately after launching', 'open', 'critical', @sw2_id, @emp1_id, NULL),
    ('Email notifications not sent', 'Users are not receiving email notifications', 'in_progress', 'high', @sw1_id, @emp2_id, @dev2_dev_id),
    ('Export tickets to CSV', 'Add feature to export tickets as CSV file', 'open', 'low', @sw1_id, @admin_id, NULL)
ON DUPLICATE KEY UPDATE title=title;

EOF

echo "Seed data created successfully!"

echo ""
echo "=== LOGIN CREDENTIALS ==="
echo ""
echo "Admin:"
echo "  Username: admin"
echo "  Password: password"
echo ""
echo "Employees:"
echo "  Username: employee1 | Password: password"
echo "  Username: employee2 | Password: password"
echo "  Username: employee3 | Password: password"
echo "  Username: employee4 | Password: password"
echo "  Username: employee5 | Password: password"
echo ""
echo "Developers:"
echo "  Username: dev1 | Password: password"
echo "  Username: dev2 | Password: password"
echo ""
echo "All users have password: password"