# GitHub Actions Secrets Setup

## Required Secrets for CI/CD

### Docker Hub (for CI to push images)
Go to: **Settings → Secrets and variables → Actions**

| Secret Name | Description | Example |
|-------------|-------------|---------|
| `DOCKER_USERNAME` | Docker Hub username | `myusername` |
| `DOCKER_PASSWORD` | Docker Hub password or access token | `xxxxxxxxxxxx` |

### Server Deployment (for CD)

| Secret Name | Description | Example |
|-------------|-------------|---------|
| `SERVER_HOST` | Your server IP or domain | `192.168.1.100` or `api.example.com` |
| `SERVER_USER` | SSH username | `root` or `deploy` |
| `SERVER_SSH_KEY` | Private SSH key (without passphrase) | `-----BEGIN RSA PRIVATE KEY-----\n...` |
| `SERVER_PORT` | SSH port (optional, default 22) | `22` |

## How to Generate SSH Key for Deployment

```bash
# On your local machine
ssh-keygen -t ed25519 -C "github-actions" -f deploy-key

# Add the PUBLIC key to your server's ~/.ssh/authorized_keys
cat deploy-key.pub >> ~/.ssh/authorized_keys

# Copy the PRIVATE key content to GitHub Secrets as SERVER_SSH_KEY
cat deploy-key
```

## Setting Up Repository

1. Go to your GitHub repository
2. Navigate to **Settings → Secrets and variables → Actions**
3. Click **New repository secret** and add each secret above

## Workflow Triggers

### CI Pipeline (Automatic)
- **Push to `main` or `develop`** → Runs tests, linting, builds Docker images
- **Pull request to `main` or `develop`** → Runs tests and linting

### CD Pipeline (Automatic + Manual)
- **Push to `main`** → Automatically deploys to server
- **Workflow dispatch** → Manual deployment with optional tag

## Server Setup

On your server, create the deployment directory:

```bash
mkdir -p /opt/ticket-software
cd /opt/ticket-software

# Clone your repository or create docker-compose.yml
git clone https://github.com/yourusername/ticket-software.git .

# Or create docker-compose.yml pointing to your Docker Hub images
```

### Recommended docker-compose.yml for production:

```yaml
services:
  db:
    image: mysql:8
    restart: always
    environment:
      MYSQL_ROOT_PASSWORD: ${DB_ROOT_PASSWORD}
      MYSQL_DATABASE: ticket_software
      MYSQL_USER: ${DB_USER}
      MYSQL_PASSWORD: ${DB_PASSWORD}
    volumes:
      - db_data:/var/lib/mysql

  fastapi:
    image: yourusername/ticket-software-fastapi:latest
    restart: always
    environment:
      DB_HOST: db
      DB_PORT: 3306
      DB_USER: ${DB_USER}
      DB_PASSWORD: ${DB_PASSWORD}
      DB_NAME: ticket_software
      SECRET_KEY: ${SECRET_KEY}
    depends_on:
      - db

  client:
    image: yourusername/ticket-software-client:latest
    restart: always
    depends_on:
      - fastapi

  caddy:
    image: yourusername/ticket-software-caddy:latest
    restart: always
    ports:
      - "80:80"
      - "443:443"
    depends_on:
      - fastapi
      - client

volumes:
  db_data:
```