#!/usr/bin/env python3
"""
Database seed script for ticket-software.
Creates users, developers, software, and sample tickets.
Run: python scripts/seed_db.py
"""

import sys
import os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'server'))

from app.database import execute_insert, execute_query_one, execute_query_all
from app.auth import get_password_hash


def hash_password(password: str) -> str:
    """Generate bcrypt hash for a password."""
    return get_password_hash(password)


def seed_database():
    """Seed the database with initial data."""
    password_hash = hash_password("password")
    
    print("Seeding database...")
    
    # Create admin user
    try:
        admin_id = execute_insert(
            """INSERT INTO users (username, email, password_hash, full_name, role, department, phone)
               VALUES ('admin', 'admin@ticketflow.com', %s, 'System Administrator', 'admin', 'IT', '1234567890')""",
            (password_hash,)
        )
        print(f"Created admin user (id={admin_id})")
    except Exception as e:
        if "Duplicate" in str(e):
            print("Admin user already exists")
            admin = execute_query_one("SELECT id FROM users WHERE username = 'admin'")
            admin_id = admin['id']
        else:
            raise
    
    # Create 5 employees
    employees = [
        ('employee1', 'employee1@ticketflow.com', 'Alice Employee', 'IT'),
        ('employee2', 'employee2@ticketflow.com', 'Bob Employee', 'HR'),
        ('employee3', 'employee3@ticketflow.com', 'Charlie Employee', 'Finance'),
        ('employee4', 'employee4@ticketflow.com', 'Diana Employee', 'Marketing'),
        ('employee5', 'employee5@ticketflow.com', 'Eve Employee', 'Sales'),
    ]
    
    for username, email, full_name, dept in employees:
        try:
            user_id = execute_insert(
                """INSERT INTO users (username, email, password_hash, full_name, role, department, phone)
                   VALUES (%s, %s, %s, %s, 'employee', %s, %s)""",
                (username, email, password_hash, full_name, dept, '123456789' + username[-1])
            )
            print(f"Created employee {username} (id={user_id})")
        except Exception as e:
            if "Duplicate" in str(e):
                print(f"Employee {username} already exists")
            else:
                raise
    
    # Create 2 developers
    developers = [
        ('dev1', 'dev1@ticketflow.com', 'Jane Developer', 'JavaScript, Python, React', 3),
        ('dev2', 'dev2@ticketflow.com', 'John Developer', 'TypeScript, Node.js, SQL', 5),
    ]
    
    for username, email, full_name, skills, exp in developers:
        try:
            user_id = execute_insert(
                """INSERT INTO users (username, email, password_hash, full_name, role, department, phone)
                   VALUES (%s, %s, %s, %s, 'developer', 'IT', %s)""",
                (username, email, password_hash, full_name, '123456789' + username[-1])
            )
            print(f"Created developer {username} (id={user_id})")
            
            # Create developer profile
            dev_id = execute_insert(
                """INSERT INTO developers (user_id, skill_set, experience_years, status)
                   VALUES (%s, %s, %s, 'available')""",
                (user_id, skills, exp)
            )
            print(f"Created developer profile for {username} (dev_id={dev_id})")
        except Exception as e:
            if "Duplicate" in str(e):
                print(f"Developer {username} already exists")
                # Get existing developer ID
                dev = execute_query_one(
                    """SELECT d.id FROM developers d 
                       JOIN users u ON d.user_id = u.id 
                       WHERE u.username = %s""",
                    (username,)
                )
                if dev:
                    print(f"  - Existing dev_id: {dev['id']}")
            else:
                raise
    
    # Create software/products
    software_list = [
        ('TicketFlow Web', '1.0.0', 'Main web application', 'Web'),
        ('TicketFlow Mobile', '1.0.0', 'Mobile companion app', 'iOS'),
        ('API Service', '2.0.0', 'Backend API service', 'Backend'),
        ('Database Schema', '1.0.0', 'MySQL schema and procedures', 'Database'),
    ]
    
    for name, version, desc, platform in software_list:
        try:
            sw_id = execute_insert(
                """INSERT INTO software (name, version, description, platform)
                   VALUES (%s, %s, %s, %s)""",
                (name, version, desc, platform)
            )
            print(f"Created software {name} (id={sw_id})")
        except Exception as e:
            if "Duplicate" in str(e):
                print(f"Software {name} already exists")
            else:
                raise
    
    # Get IDs for tickets
    emp1 = execute_query_one("SELECT id FROM users WHERE username = 'employee1'")
    emp2 = execute_query_one("SELECT id FROM users WHERE username = 'employee2'")
    admin = execute_query_one("SELECT id FROM users WHERE username = 'admin'")
    dev1 = execute_query_one("SELECT id FROM users WHERE username = 'dev1'")
    dev2 = execute_query_one("SELECT id FROM users WHERE username = 'dev2'")
    dev1_dev = execute_query_one("SELECT id FROM developers WHERE user_id = %s", (dev1['id'],))
    dev2_dev = execute_query_one("SELECT id FROM developers WHERE user_id = %s", (dev2['id'],))
    sw1 = execute_query_one("SELECT id FROM software WHERE name = 'TicketFlow Web'")
    sw2 = execute_query_one("SELECT id FROM software WHERE name = 'TicketFlow Mobile'")
    sw3 = execute_query_one("SELECT id FROM software WHERE name = 'API Service'")
    
    # Create sample tickets
    tickets = [
        ('Login button not responsive on mobile', 'The login button does not respond to taps on mobile devices', 'open', 'high', sw2['id'], emp1['id'], None),
        ('API returns 500 on /stats endpoint', 'Getting internal server error when calling /api/stats', 'in_progress', 'critical', sw3['id'], emp2['id'], dev1_dev['id']),
        ('Add dark mode toggle', 'Users should be able to switch between light and dark themes', 'resolved', 'medium', sw1['id'], emp1['id'], dev2_dev['id']),
        ('Slow database queries', 'Dashboard takes 10+ seconds to load', 'open', 'high', sw1['id'], emp2['id'], None),
        ('API documentation missing', 'OpenAPI docs are outdated', 'closed', 'low', sw3['id'], admin['id'], dev1_dev['id']),
        ('Mobile app crashes on startup', 'App crashes immediately after launching', 'open', 'critical', sw2['id'], emp1['id'], None),
        ('Email notifications not sent', 'Users are not receiving email notifications', 'in_progress', 'high', sw1['id'], emp2['id'], dev2_dev['id']),
        ('Export tickets to CSV', 'Add feature to export tickets as CSV file', 'open', 'low', sw1['id'], admin['id'], None),
    ]
    
    for title, desc, status, priority, sw_id, reported_by, assigned_to in tickets:
        try:
            tid = execute_insert(
                """INSERT INTO tickets (title, description, status, priority, software_id, reported_by, assigned_to)
                   VALUES (%s, %s, %s, %s, %s, %s, %s)""",
                (title, desc, status, priority, sw_id, reported_by, assigned_to)
            )
            print(f"Created ticket #{tid}: {title}")
        except Exception as e:
            if "Duplicate" in str(e):
                print(f"Ticket '{title}' already exists")
            else:
                raise
    
    print("\n===Database seeded successfully!===")
    print_credentials()


def print_credentials():
    """Print login credentials."""
    print("\n" + "=" * 40)
    print("LOGIN CREDENTIALS")
    print("=" * 40)
    print("\nAdmin:")
    print("  Username: admin")
    print("  Password: password")
    print("\nEmployees:")
    for i in range(1, 6):
        print(f"  Username: employee{i} | Password: password")
    print("\nDevelopers:")
    print("  Username: dev1 | Password: password")
    print("  Username: dev2 | Password: password")
    print("\n" + "-" * 40)
    print("All users have password: password")
    print("=" * 40)


if __name__ == "__main__":
    seed_database()